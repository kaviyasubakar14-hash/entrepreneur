import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

export const SUPPORTED_LANGUAGES = {
  en: { code: 'en', name: 'English', nativeName: 'English' },
  ta: { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்' },
  te: { code: 'te', name: 'Telugu', nativeName: 'తెలుగు' },
  kn: { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
  hi: { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
};

export function normalizeLanguageCode(input, fallback = 'en') {
  const map = {
    english: 'en',
    tamil: 'ta',
    telugu: 'te',
    kannada: 'kn',
    hindi: 'hi',
  };
  const v = String(input || '').trim().toLowerCase();
  if (SUPPORTED_LANGUAGES[v]) return v;
  if (map[v]) return map[v];
  return fallback;
}

/**
 * Step 1: Deterministic Unicode script detection (instant, zero API cost).
 * Counts characters belonging to each Indic script and returns the dominant one.
 */
function detectByScript(text) {
  const counts = {
    ta: (text.match(/[\u0B80-\u0BFF]/g) || []).length,
    te: (text.match(/[\u0C00-\u0C7F]/g) || []).length,
    kn: (text.match(/[\u0C80-\u0CFF]/g) || []).length,
    hi: (text.match(/[\u0900-\u097F]/g) || []).length,
  };

  let bestLang = null;
  let bestCount = 0;
  for (const [code, count] of Object.entries(counts)) {
    if (count > bestCount) {
      bestLang = code;
      bestCount = count;
    }
  }

  if (bestLang && bestCount >= 2) {
    return { code: bestLang, method: 'script', isRomanized: false, confidence: 'high' };
  }
  return null;
}

/**
 * Step 2: Fast heuristic hints for common romanized Tanglish / Hinglish / Tenglish / Kanglish words.
 */
const ROMANIZED_HINTS = {
  ta: /\b(enakku|ennaku|panna|pannanum|poren|epdi|eppadi|enna|veetla|thozhil|mudhal|venum|sollunga|irukku|romba|vanakkam|kidaikuma|aagum|mudiyuma|naladhu|theriyuma|vaanga|saapadu|kadai|panam|laabam|selavu|vilai)\b/i,
  hi: /\b(main|mujhe|mera|meri|kya|kaise|karna|chahta|chahti|hoon|hun|hai|hain|shuru|karu|karoon|batao|bataye|chahiye|chhota|vyavasay|vyapar|paise|kitna|kitne|kaam|naam|namaste|dost|bechna|dukaan|munafa|kharcha|yojana)\b/i,
  te: /\b(naku|naaku|nenu|ela|emiti|cheyali|cheyyali|pettu|pettali|kavali|cheppandi|vundi|undi|vyaparam|chinna|entha|dabbu|namaskaram|labham|karchu|ammu|ammakam|modhalu|modalu)\b/i,
  kn: /\b(nanage|naanu|hege|enu|madabeku|maduvudu|madli|beku|heli|ide|vyapara|sanna|eshtu|hana|namaskara|labha|kharchu|maarata|praram|prarambha|shuru mad)\b/i,
};

function detectByHints(text) {
  const scores = {};
  for (const [code, regex] of Object.entries(ROMANIZED_HINTS)) {
    const matches = text.match(new RegExp(regex.source, 'gi')) || [];
    scores[code] = matches.length;
  }
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  if (sorted[0] && sorted[0][1] >= 2) {
    return {
      code: sorted[0][0],
      method: 'romanized_heuristic',
      isRomanized: true,
      confidence: 'high',
    };
  }
  return null;
}

/**
 * Automatic language detection for EVERY incoming message — independent of UI dropdown!
 * Handles English, Tamil, Telugu, Kannada, Hindi, Tanglish, Hinglish, Tenglish, Kanglish,
 * and mixed-language messages.
 */
export async function detectMessageLanguage(message) {
  const text = String(message || '').trim();
  if (!text) {
    return { code: 'unknown', method: 'empty', isRomanized: false, confidence: 'low' };
  }

  // If message has only symbols/numbers/punctuation
  if (!/[a-zA-Z\u0900-\u0BFF\u0C00-\u0CFF]/.test(text)) {
    return { code: 'unknown', method: 'symbols', isRomanized: false, confidence: 'low' };
  }

  // 1. Native Indic script check (instant & exact)
  const scriptHit = detectByScript(text);
  if (scriptHit) return scriptHit;

  // 2. Strong romanized keyword check (instant)
  const hintHit = detectByHints(text);
  if (hintHit) return hintHit;

  // 3. Gemini-powered contextual language detection (handles subtle Tanglish/Hinglish/Tenglish/Kanglish/English/mixed)
  if (ai) {
    try {
      const prompt = [
        `Identify the primary language of the customer message below.`,
        `Valid codes: "en" (English), "ta" (Tamil OR Tanglish — Tamil written in English letters), "te" (Telugu OR Telugu written in English letters), "kn" (Kannada OR Kannada written in English letters), "hi" (Hindi OR Hinglish — Hindi written in English letters), or "unknown" (if genuinely unclear/gibberish).`,
        `Important: Do NOT assume every message written in English letters is English! Look at the words and grammar.`,
        `Examples:`,
        `- "Enakku oru business start pannanum" -> {"code":"ta","isRomanized":true,"confidence":"high"}`,
        `- "Main ek business start karna chahta hoon" -> {"code":"hi","isRomanized":true,"confidence":"high"}`,
        `- "Nenu chinna business start cheyali" -> {"code":"te","isRomanized":true,"confidence":"high"}`,
        `- "Nanage sanna vyapara prarambhisabeku" -> {"code":"kn","isRomanized":true,"confidence":"high"}`,
        `- "How can I start a small business?" -> {"code":"en","isRomanized":false,"confidence":"high"}`,
        `- "asdfghjkl 123" -> {"code":"unknown","isRomanized":false,"confidence":"low"}`,
        `Return ONLY valid JSON: {"code":"...","isRomanized":true|false,"confidence":"high"|"medium"|"low"}`,
        ``,
        `Message: ${JSON.stringify(text.slice(0, 500))}`,
      ].join('\n');

      const resp = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          temperature: 0,
          responseMimeType: 'application/json',
        },
      });

      const raw = (resp?.text || '')
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();
      const parsed = JSON.parse(raw);

      if (parsed?.code && (SUPPORTED_LANGUAGES[parsed.code] || parsed.code === 'unknown')) {
        return {
          code: parsed.code,
          method: 'gemini_classifier',
          isRomanized: Boolean(parsed.isRomanized),
          confidence: parsed.confidence || 'medium',
        };
      }
    } catch (err) {
      console.warn('[languageService] Gemini detection fallback:', err?.message || err);
    }
  }

  // Fallback for normal readable English text when classifier is unavailable
  return { code: 'en', method: 'default_latin', isRomanized: false, confidence: 'medium' };
}

export const CLARIFY_LANGUAGE_MESSAGE =
  'Which language do you prefer? Please reply in English, தமிழ் (Tamil), తెలుగు (Telugu), ಕನ್ನಡ (Kannada), or हिन्दी (Hindi).';

// Localized notification templates for all 5 supported languages
export const NOTIFICATION_TEMPLATES = {
  welcome: {
    en: {
      title: 'Welcome to Udyora',
      message: 'Your {{role}} account has been created successfully.',
    },
    ta: {
      title: 'Udyora-விற்கு நல்வரவு',
      message: 'உங்கள் {{role}} கணக்கு வெற்றிகரமாக உருவாக்கப்பட்டது.',
    },
    te: {
      title: 'Udyora కు స్వాగతం',
      message: 'మీ {{role}} ఖాతా విజయవంతంగా సృష్టించబడింది.',
    },
    kn: {
      title: 'Udyora ಗೆ ಸ್ವಾಗತ',
      message: 'ನಿಮ್ಮ {{role}} ಖಾತೆ ಯಶಸ್ವಿಯಾಗಿ ರಚಿಸಲಾಗಿದೆ.',
    },
    hi: {
      title: 'Udyora में आपका स्वागत है',
      message: 'आपका {{role}} खाता सफलतापूर्वक बना दिया गया है।',
    },
  },
  mentorRequest: {
    en: {
      title: 'New Mentor Request',
      message: '{{name}} requested mentorship from you.',
    },
    ta: {
      title: 'புதிய வழிகாட்டல் கோரிக்கை',
      message: '{{name}} உங்களிடம் வழிகாட்டல் கோரியுள்ளார்.',
    },
    te: {
      title: 'కొత్త మెంటార్ అభ్యర్థన',
      message: '{{name}} మీ నుండి మార్గదర్శకత్వం కోరారు.',
    },
    kn: {
      title: 'ಹೊಸ ಮಾರ್ಗದರ್ಶನ ವಿನಂತಿ',
      message: '{{name}} ನಿಮ್ಮಿಂದ ಮಾರ್ಗದರ್ಶನವನ್ನು ವಿನಂತಿಸಿದ್ದಾರೆ.',
    },
    hi: {
      title: 'नया मेंटर अनुरोध',
      message: '{{name}} ने आपसे मार्गदर्शन का अनुरोध किया है।',
    },
  },
  distributorRequest: {
    en: {
      title: 'New Distributor Request',
      message: '{{name}} sent you a distribution partnership request.',
    },
    ta: {
      title: 'புதிய விநியோகஸ்தர் கோரிக்கை',
      message: '{{name}} உங்களுக்கு விநியோகக் கூட்டாண்மைக் கோரிக்கையை அனுப்பியுள்ளார்.',
    },
    te: {
      title: 'కొత్త డిస్ట్రిబ్యూటర్ అభ్యర్థన',
      message: '{{name}} మీకు పంపిణీ భాగస్వామ్య అభ్యర్థన పంపారు.',
    },
    kn: {
      title: 'ಹೊಸ ವಿತರಕ ವಿನಂತಿ',
      message: '{{name}} ನಿಮಗೆ ವಿತರಣಾ ಪಾಲುದಾರಿಕೆ ವಿನಂತಿಯನ್ನು ಕಳುಹಿಸಿದ್ದಾರೆ.',
    },
    hi: {
      title: 'नया डिस्ट्रीब्यूटर अनुरोध',
      message: '{{name}} ने आपको डिस्ट्रीब्यूशन साझेदारी का अनुरोध भेजा है।',
    },
  },
  profileUpdated: {
    en: {
      title: 'Profile Updated',
      message: 'Your profile details were updated successfully.',
    },
    ta: {
      title: 'சுயவிவரம் புதுப்பிக்கப்பட்டது',
      message: 'உங்கள் சுயவிவர விவரங்கள் வெற்றிகரமாகப் புதுப்பிக்கப்பட்டன.',
    },
    te: {
      title: 'ప్రొఫైల్ అప్‌డేట్ చేయబడింది',
      message: 'మీ ప్రొఫైల్ వివరాలు విజయవంతంగా అప్‌డేట్ చేయబడ్డాయి.',
    },
    kn: {
      title: 'ಪ್ರೊಫೈಲ್ ನವೀಕರಿಸಲಾಗಿದೆ',
      message: 'ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ವಿವರಗಳನ್ನು ಯಶಸ್ವಿಯಾಗಿ ನವೀಕರಿಸಲಾಗಿದೆ.',
    },
    hi: {
      title: 'प्रोफ़ाइल अपडेट की गई',
      message: 'आपका प्रोफ़ाइल विवरण सफलतापूर्वक अपडेट कर दिया गया है।',
    },
  },
  businessPlanUpdated: {
    en: {
      title: 'Business Plan Saved',
      message: 'Your business plan has been saved successfully.',
    },
    ta: {
      title: 'தொழில் திட்டம் சேமிக்கப்பட்டது',
      message: 'உங்கள் தொழில் திட்டம் வெற்றிகரமாகச் சேமிக்கப்பட்டது.',
    },
    te: {
      title: 'వ్యాపార ప్రణాళిక సేవ్ చేయబడింది',
      message: 'మీ వ్యాపార ప్రణాళిక విజయవంతంగా సేవ్ చేయబడింది.',
    },
    kn: {
      title: 'ವ್ಯಾಪಾರ ಯೋಜನೆ ಉಳಿಸಲಾಗಿದೆ',
      message: 'ನಿಮ್ಮ ವ್ಯಾಪಾರ ಯೋಜನೆಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಉಳಿಸಲಾಗಿದೆ.',
    },
    hi: {
      title: 'व्यवसाय योजना सहेजी गई',
      message: 'आपकी व्यवसाय योजना सफलतापूर्वक सहेजी गई है।',
    },
  },
  aiGuidanceReady: {
    en: {
      title: 'AI Guidance Ready',
      message: 'Lakshmi prepared your business guidance response.',
    },
    ta: {
      title: 'AI வழிகாட்டல் தயார்',
      message: 'லட்சுமி உங்கள் தொழில் வழிகாட்டல் பதிலைத் தயார் செய்துள்ளார்.',
    },
    te: {
      title: 'AI మార్గదర్శకత్వం సిద్ధం',
      message: 'లక్ష్మి మీ వ్యాపార మార్గదర్శక సమాధానాన్ని సిద్ధం చేశారు.',
    },
    kn: {
      title: 'AI ಮಾರ್ಗದರ್ಶನ ಸಿದ್ಧವಾಗಿದೆ',
      message: 'ಲಕ್ಷ್ಮಿ ನಿಮ್ಮ ವ್ಯಾಪಾರ ಮಾರ್ಗದರ್ಶನ ಉತ್ತರವನ್ನು ಸಿದ್ಧಪಡಿಸಿದ್ದಾರೆ.',
    },
    hi: {
      title: 'AI मार्गदर्शन तैयार है',
      message: 'लक्ष्मी ने आपका व्यवसाय मार्गदर्शन उत्तर तैयार कर दिया है।',
    },
  },
};

function interpolate(str, params = {}) {
  return String(str).replace(/\{\{(\w+)\}\}/g, (_, key) =>
    params[key] !== undefined ? String(params[key]) : ''
  );
}

export function formatLocalizedNotification(templateKey, languageCode = 'en', params = {}) {
  const code = normalizeLanguageCode(languageCode, 'en');
  const group = NOTIFICATION_TEMPLATES[templateKey];
  if (!group) return { title: templateKey, message: '' };
  const entry = group[code] || group.en;
  return {
    title: interpolate(entry.title, params),
    message: interpolate(entry.message, params),
  };
}

/**
 * Inserts a notification into Supabase strictly in the recipient's saved preferred_language
 * (falling back to fallbackLang only if no saved preference exists).
 */
export async function createLocalizedNotification(
  supabaseAdmin,
  { userId, templateKey, params = {}, fallbackLang = 'en' }
) {
  if (!supabaseAdmin || !userId) return null;
  try {
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('preferred_language')
      .eq('id', userId)
      .maybeSingle();

    const targetLang = normalizeLanguageCode(
      profile?.preferred_language || fallbackLang,
      'en'
    );
    const { title, message } = formatLocalizedNotification(templateKey, targetLang, params);

    const { data, error } = await supabaseAdmin
      .from('notifications')
      .insert({
        user_id: userId,
        title,
        message,
        is_read: false,
      })
      .select()
      .single();

    if (error) {
      console.warn('[notification] insert skipped:', error.message);
      return null;
    }
    return data;
  } catch (err) {
    console.warn('[notification] error:', err?.message || err);
    return null;
  }
}
