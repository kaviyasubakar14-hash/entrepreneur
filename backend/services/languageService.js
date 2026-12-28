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
  ta: /\b(enakku|enaku|ennaku|panna|pannanum|pannanuma|pannalam|poren|epdi|eppadi|yeppadi|enna|veetla|veetula|thozhil|mudhal|mudal|venum|vendum|sollunga|solunga|irukku|iruku|romba|vanakkam|kidaikuma|kedaikuma|aagum|mudiyuma|naladhu|theriyuma|vaanga|saapadu|kadai|panam|kasu|laabam|selavu|vilai)\b/i,
  hi: /\b(main|mai|mujhe|mjhe|mera|meri|kya|kaise|kese|karna|krna|chahta|chahti|hoon|hun|hai|hain|shuru|karu|karoon|kru|batao|btao|bataye|chahiye|chaiye|chhota|vyavasay|vyapar|dhandha|paise|paisa|kitna|kitne|kaam|naam|namaste|dost|bechna|dukaan|dukan|munafa|kharcha|yojana)\b/i,
  te: /\b(naku|naaku|nenu|ela|yela|emiti|enti|cheyali|cheyyali|cheyochu|pettu|pettali|kavali|cheppandi|chepandi|vundi|undi|vyaparam|chinna|entha|dabbu|namaskaram|labham|karchu|ammu|ammakam|modhalu|modalu|konchem)\b/i,
  kn: /\b(nanage|nange|naanu|nanu|hege|enu|yenu|madabeku|madbeku|maduvudu|madli|beku|heli|ide|vyapara|sanna|eshtu|hana|namaskara|labha|kharchu|maarata|praram|prarambha|shuru mad|angadi)\b/i,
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
        `Important: Do NOT assume every message written in English letters is English! Tolerate spelling mistakes, phonetic typos, SMS shorthand (e.g., "enaku", "krna h", "cheyali", "madbeku"), and colloquial regional expressions.`,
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
      message: '{{name}} requested mentorship ({{topic}}).',
    },
    ta: {
      title: 'புதிய வழிகாட்டல் கோரிக்கை',
      message: '{{name}} உங்களிடம் வழிகாட்டல் கோரியுள்ளார் ({{topic}}).',
    },
    te: {
      title: 'కొత్త మెంటార్ అభ్యర్థన',
      message: '{{name}} మీ నుండి మార్గదర్శకత్వం కోరారు ({{topic}}).',
    },
    kn: {
      title: 'ಹೊಸ ಮಾರ್ಗದರ್ಶನ ವಿನಂತಿ',
      message: '{{name}} ನಿಮ್ಮಿಂದ ಮಾರ್ಗದರ್ಶನವನ್ನು ವಿನಂತಿಸಿದ್ದಾರೆ ({{topic}}).',
    },
    hi: {
      title: 'नया मेंटर अनुरोध',
      message: '{{name}} ने आपसे मार्गदर्शन का अनुरोध किया है ({{topic}}).',
    },
  },
  bookingAccepted: {
    en: {
      title: 'Booking Accepted — Payment Required',
      message: '{{mentorName}} accepted {{bookingCode}} ({{mode}}). Complete payment of ₹{{amount}} to confirm.',
    },
    ta: {
      title: 'முன்பதிவு ஏற்கப்பட்டது — கட்டணம் செலுத்தவும்',
      message: '{{mentorName}} {{bookingCode}} ({{mode}}) கோரிக்கையை ஏற்றார். உறுதிசெய்ய ₹{{amount}} செலுத்தவும்.',
    },
    te: {
      title: 'బుకింగ్ ఆమోదించబడింది — చెల్లింపు అవసరం',
      message: '{{mentorName}} {{bookingCode}} ({{mode}}) ఆమోదించారు. నిర్ధారించడానికి ₹{{amount}} చెల్లించండి.',
    },
    kn: {
      title: 'ಬುಕಿಂಗ್ ಸ್ವೀಕರಿಸಲಾಗಿದೆ — ಪಾವತಿ ಅಗತ್ಯವಿದೆ',
      message: '{{mentorName}} {{bookingCode}} ({{mode}}) ಸ್ವೀಕರಿಸಿದ್ದಾರೆ. ದೃಢೀಕರಿಸಲು ₹{{amount}} ಪಾವತಿಸಿ.',
    },
    hi: {
      title: 'बुकिंग स्वीकृत — भुगतान आवश्यक',
      message: '{{mentorName}} ने {{bookingCode}} ({{mode}}) स्वीकार किया है। पुष्टि के लिए ₹{{amount}} का भुगतान करें।',
    },
  },
  bookingRejected: {
    en: {
      title: 'Booking Request Declined',
      message: '{{mentorName}} declined booking {{bookingCode}}. The slot has been released.',
    },
    ta: {
      title: 'முன்பதிவு நிராகரிக்கப்பட்டது',
      message: '{{mentorName}} {{bookingCode}} முன்பதிவை நிராகரித்தார்.',
    },
    te: {
      title: 'బుకింగ్ తిరస్కరించబడింది',
      message: '{{mentorName}} {{bookingCode}} బుకింగ్‌ను తిరస్కరించారు.',
    },
    kn: {
      title: 'ಬುಕಿಂಗ್ ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
      message: '{{mentorName}} {{bookingCode}} ಬುಕಿಂಗ್ ಅನ್ನು ತಿರಸ್ಕರಿಸಿದ್ದಾರೆ.',
    },
    hi: {
      title: 'बुकिंग अस्वीकृत',
      message: '{{mentorName}} ने बुकिंग {{bookingCode}} अस्वीकार कर दी है।',
    },
  },
  meetingUpdated: {
    en: {
      title: 'Meeting Details Updated',
      message: '{{mentorName}} updated the meeting location/link for {{bookingCode}}.',
    },
    ta: {
      title: 'சந்திப்பு விவரங்கள் புதுப்பிக்கப்பட்டன',
      message: '{{mentorName}} {{bookingCode}} சந்திப்பு இணைப்பு/இடத்தைப் புதுப்பித்தார்.',
    },
    te: {
      title: 'సమావేశ వివరాలు అప్‌డేట్ చేయబడ్డాయి',
      message: '{{mentorName}} {{bookingCode}} సమావేశ వివరాలను అప్‌డేట్ చేశారు.',
    },
    kn: {
      title: 'ಸಭೆಯ ವಿವರಗಳನ್ನು ನವೀಕರಿಸಲಾಗಿದೆ',
      message: '{{mentorName}} {{bookingCode}} ಸಭೆಯ ವಿವರಗಳನ್ನು ನವೀಕರಿಸಿದ್ದಾರೆ.',
    },
    hi: {
      title: 'मीटिंग विवरण अपडेट किया गया',
      message: '{{mentorName}} ने {{bookingCode}} के लिए मीटिंग विवरण अपडेट किया है।',
    },
  },
  paymentSuccessFounder: {
    en: {
      title: 'Payment Confirmed — Session Locked',
      message: 'Payment of ₹{{amount}} for {{bookingCode}} succeeded (Txn: {{txnId}}). Booking is Confirmed.',
    },
    ta: {
      title: 'கட்டணம் வெற்றிகரமாக முடிந்தது',
      message: '{{bookingCode}} கட்டணம் ₹{{amount}} (Txn: {{txnId}}) வெற்றிகரமாக முடிந்தது. முன்பதிவு உறுதிசெய்யப்பட்டது.',
    },
    te: {
      title: 'చెల్లింపు నిర్ధారించబడింది',
      message: '{{bookingCode}} కోసం ₹{{amount}} చెల్లింపు (Txn: {{txnId}}) విజయవంతమైంది. బుకింగ్ ఖరారైంది.',
    },
    kn: {
      title: 'ಪಾವತಿ ದೃಢೀಕರಿಸಲ್ಪಟ್ಟಿದೆ',
      message: '{{bookingCode}} ಗಾಗಿ ₹{{amount}} ಪಾವತಿ (Txn: {{txnId}}) ಯಶಸ್ವಿಯಾಗಿದೆ.',
    },
    hi: {
      title: 'भुगतान सफल — सत्र पक्का हुआ',
      message: '{{bookingCode}} के लिए ₹{{amount}} भुगतान सफल (Txn: {{txnId}})। बुकिंग कन्फर्म हो गई है।',
    },
  },
  paymentSuccessMentor: {
    en: {
      title: 'Session Confirmed & Paid',
      message: '{{founderName}} completed payment of ₹{{amount}} for {{bookingCode}} (Txn: {{txnId}}).',
    },
    ta: {
      title: 'அமர்வு உறுதிசெய்யப்பட்டது & கட்டணம் பெறப்பட்டது',
      message: '{{founderName}} {{bookingCode}} க்கு ₹{{amount}} செலுத்தினார் (Txn: {{txnId}}).',
    },
    te: {
      title: 'సెషన్ నిర్ధారించబడింది & చెల్లించబడింది',
      message: '{{founderName}} {{bookingCode}} కోసం ₹{{amount}} చెల్లించారు (Txn: {{txnId}}).',
    },
    kn: {
      title: 'ಸೆಷನ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ ಮತ್ತು ಪಾವತಿಸಲಾಗಿದೆ',
      message: '{{founderName}} {{bookingCode}} ಗಾಗಿ ₹{{amount}} ಪಾವತಿಸಿದ್ದಾರೆ (Txn: {{txnId}}).',
    },
    hi: {
      title: 'सत्र कन्फर्म और भुगतान प्राप्त',
      message: '{{founderName}} ने {{bookingCode}} के लिए ₹{{amount}} का भुगतान पूरा किया (Txn: {{txnId}})।',
    },
  },
  paymentFailed: {
    en: {
      title: 'Payment Failed',
      message: 'Payment attempt for {{bookingCode}} failed ({{reason}}). You can retry anytime.',
    },
    ta: {
      title: 'கட்டணம் தோல்வியடைந்தது',
      message: '{{bookingCode}} கட்டண முயற்சி தோல்வியடைந்தது ({{reason}}). மீண்டும் முயற்சிக்கலாம்.',
    },
    te: {
      title: 'చెల్లింపు విఫలమైంది',
      message: '{{bookingCode}} చెల్లింపు విఫలమైంది ({{reason}}). మళ్ళీ ప్రయత్నించవచ్చు.',
    },
    kn: {
      title: 'ಪಾವತಿ ವಿಫಲವಾಗಿದೆ',
      message: '{{bookingCode}} ಪಾವತಿ ವಿಫಲವಾಗಿದೆ ({{reason}}). ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಬಹುದು.',
    },
    hi: {
      title: 'भुगतान विफल',
      message: '{{bookingCode}} का भुगतान विफल रहा ({{reason}})। आप पुनः प्रयास कर सकते हैं।',
    },
  },
  bookingCancelled: {
    en: {
      title: 'Booking Cancelled',
      message: 'Booking {{bookingCode}} was cancelled by {{actor}}. {{refundNote}}',
    },
    ta: {
      title: 'முன்பதிவு ரத்து செய்யப்பட்டது',
      message: '{{bookingCode}} முன்பதிவை {{actor}} ரத்து செய்தார். {{refundNote}}',
    },
    te: {
      title: 'బుకింగ్ రద్దు చేయబడింది',
      message: '{{bookingCode}} బుకింగ్‌ను {{actor}} రద్దు చేశారు. {{refundNote}}',
    },
    kn: {
      title: 'ಬುಕಿಂಗ್ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
      message: '{{bookingCode}} ಬುಕಿಂಗ್ ಅನ್ನು {{actor}} ರದ್ದುಗೊಳಿಸಿದ್ದಾರೆ. {{refundNote}}',
    },
    hi: {
      title: 'बुकिंग रद्द की गई',
      message: '{{actor}} द्वारा बुकिंग {{bookingCode}} रद्द की गई। {{refundNote}}',
    },
  },
  bookingRefunded: {
    en: {
      title: 'Refund Processed',
      message: 'Refund for {{bookingCode}} (₹{{amount}}, Ref: {{refundId}}) has been processed.',
    },
    ta: {
      title: 'பணம் திருப்பி அனுப்பப்பட்டது',
      message: '{{bookingCode}} கட்டணம் ₹{{amount}} (Ref: {{refundId}}) திருப்பி அனுப்பப்பட்டது.',
    },
    te: {
      title: 'రీఫండ్ ప్రాసెస్ చేయబడింది',
      message: '{{bookingCode}} కోసం ₹{{amount}} రీఫండ్ (Ref: {{refundId}}) పూర్తయింది.',
    },
    kn: {
      title: 'ಮರುಪಾವತಿ ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲಾಗಿದೆ',
      message: '{{bookingCode}} ಮರುಪಾವತಿ ₹{{amount}} (Ref: {{refundId}}) ಪೂರ್ಣಗೊಂಡಿದೆ.',
    },
    hi: {
      title: 'रिफंड प्रोसेस किया गया',
      message: '{{bookingCode}} के लिए ₹{{amount}} का रिफंड (Ref: {{refundId}}) प्रोसेस किया गया है।',
    },
  },
  rescheduleRequested: {
    en: {
      title: 'Reschedule Requested',
      message: '{{actor}} requested moving {{bookingCode}} to {{date}} at {{time}}.',
    },
    ta: {
      title: 'மறு அட்டவணை கோரிக்கை',
      message: '{{actor}} {{bookingCode}} அமர்வை {{date}} {{time}} க்கு மாற்றக் கோரியுள்ளார்.',
    },
    te: {
      title: 'రీషెడ్యూల్ అభ్యర్థన',
      message: '{{actor}} {{bookingCode}} సెషన్‌ను {{date}} {{time}} కి మార్చాలని కోరారు.',
    },
    kn: {
      title: 'ಮರುಹೊಂದಾಣಿಕೆ ವಿನಂತಿ',
      message: '{{actor}} {{bookingCode}} ಅನ್ನು {{date}} {{time}} ಗೆ ಬದಲಾಯಿಸಲು ವಿನಂತಿಸಿದ್ದಾರೆ.',
    },
    hi: {
      title: 'रीशेड्यूल अनुरोध',
      message: '{{actor}} ने {{bookingCode}} को {{date}} {{time}} पर पुनर्निर्धारित करने का अनुरोध किया है।',
    },
  },
  rescheduleUpdated: {
    en: {
      title: 'Reschedule {{outcome}}',
      message: 'Reschedule request for {{bookingCode}} was {{outcome}} ({{date}} {{time}}).',
    },
    ta: {
      title: 'மறு அட்டவணை {{outcome}}',
      message: '{{bookingCode}} மறு அட்டவணை கோரிக்கை {{outcome}} ({{date}} {{time}}).',
    },
    te: {
      title: 'రీషెడ్యూల్ {{outcome}}',
      message: '{{bookingCode}} రీషెడ్యూల్ అభ్యర్థన {{outcome}} ({{date}} {{time}}).',
    },
    kn: {
      title: 'ಮರುಹೊಂದಾಣಿಕೆ {{outcome}}',
      message: '{{bookingCode}} ಮರುಹೊಂದಾಣಿಕೆ ವಿನಂತಿ {{outcome}} ({{date}} {{time}}).',
    },
    hi: {
      title: 'रीशेड्यूल {{outcome}}',
      message: '{{bookingCode}} का रीशेड्यूल अनुरोध {{outcome}} ({{date}} {{time}})।',
    },
  },
  sessionApproaching: {
    en: {
      title: 'Upcoming Session Reminder',
      message: 'Your confirmed mentorship session {{bookingCode}} is scheduled for {{date}} at {{time}}.',
    },
    ta: {
      title: 'வரவிருக்கும் அமர்வு நினைவூட்டல்',
      message: 'உங்கள் {{bookingCode}} வழிகாட்டல் அமர்வு {{date}} {{time}} அன்று நடைபெற உள்ளது.',
    },
    te: {
      title: 'రాబోయే సెషన్ రిమైండర్',
      message: 'మీ నిర్ధారిత సెషన్ {{bookingCode}} {{date}} {{time}} న ఉంది.',
    },
    kn: {
      title: 'ಮುಂಬರುವ ಸೆಷನ್ ಜ್ಞಾಪನೆ',
      message: 'ನಿಮ್ಮ ದೃಢೀಕೃತ ಸೆಷನ್ {{bookingCode}} {{date}} ರಂದು {{time}} ಕ್ಕೆ ನಿಗದಿಯಾಗಿದೆ.',
    },
    hi: {
      title: 'आगामी सत्र अनुस्मारक',
      message: 'आपका कन्फर्म मेंटरशिप सत्र {{bookingCode}} {{date}} को {{time}} बजे निर्धारित है।',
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
  orderSubmitted: {
    en: {
      title: 'New Distributor Order',
      message: '{{distributorName}} placed wholesale order {{orderCode}} (₹{{amount}}). Review and accept from Seller Orders.',
    },
    ta: {
      title: 'புதிய விநியோகஸ்தர் ஆர்டர்',
      message: '{{distributorName}} {{orderCode}} (₹{{amount}}) ஆர்டரை அனுப்பியுள்ளார்.',
    },
    te: {
      title: 'కొత్త డిస్ట్రిబ్యూటర్ ఆర్డర్',
      message: '{{distributorName}} {{orderCode}} (₹{{amount}}) ఆర్డర్ పెట్టారు.',
    },
    kn: {
      title: 'ಹೊಸ ವಿತರಕ ಆರ್ಡರ್',
      message: '{{distributorName}} {{orderCode}} (₹{{amount}}) ಆರ್ಡರ್ ಸಲ್ಲಿಸಿದ್ದಾರೆ.',
    },
    hi: {
      title: 'नया डिस्ट्रीब्यूटर ऑर्डर',
      message: '{{distributorName}} ने {{orderCode}} (₹{{amount}}) का थोक ऑर्डर दिया है।',
    },
  },
  orderAccepted: {
    en: {
      title: 'Order Accepted by Founder',
      message: '{{founderBusiness}} accepted order {{orderCode}} ({{paymentTerms}}).',
    },
    ta: {
      title: 'ஆர்டர் ஏற்கப்பட்டது',
      message: '{{founderBusiness}} உங்கள் ஆர்டர் {{orderCode}} ({{paymentTerms}}) ஐ ஏற்றார்.',
    },
    te: {
      title: 'ఆర్డర్ ఆమోదించబడింది',
      message: '{{founderBusiness}} ఆర్డర్ {{orderCode}} ({{paymentTerms}}) ను ఆమోదించారు.',
    },
    kn: {
      title: 'ಆರ್ಡರ್ ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
      message: '{{founderBusiness}} ಆರ್ಡರ್ {{orderCode}} ({{paymentTerms}}) ಅನ್ನು ಸ್ವೀಕರಿಸಿದ್ದಾರೆ.',
    },
    hi: {
      title: 'ऑर्डर स्वीकार किया गया',
      message: '{{founderBusiness}} ने ऑर्डर {{orderCode}} ({{paymentTerms}}) स्वीकार कर लिया है।',
    },
  },
  orderRejected: {
    en: {
      title: 'Order Rejected',
      message: '{{founderBusiness}} rejected order {{orderCode}}. Reason: {{reason}}',
    },
    ta: {
      title: 'ஆர்டர் நிராகரிக்கப்பட்டது',
      message: '{{founderBusiness}} ஆர்டர் {{orderCode}} ஐ நிராகரித்தார். காரணம்: {{reason}}',
    },
    te: {
      title: 'ఆర్డర్ తిరస్కరించబడింది',
      message: '{{founderBusiness}} ఆర్డర్ {{orderCode}} ని తిరస్కరించారు. కారణం: {{reason}}',
    },
    kn: {
      title: 'ಆರ್ಡರ್ ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
      message: '{{founderBusiness}} ಆರ್ಡರ್ {{orderCode}} ಅನ್ನು ತಿರಸ್ಕರಿಸಿದ್ದಾರೆ. ಕಾರಣ: {{reason}}',
    },
    hi: {
      title: 'ऑर्डर अस्वीकृत',
      message: '{{founderBusiness}} ने ऑर्डर {{orderCode}} अस्वीकार कर दिया। कारण: {{reason}}',
    },
  },
  orderDispatched: {
    en: {
      title: 'Order Dispatched',
      message: 'Order {{orderCode}} has been dispatched via {{carrier}} (Tracking: {{tracking}}).',
    },
    ta: {
      title: 'ஆர்டர் அனுப்பப்பட்டது',
      message: 'ஆர்டர் {{orderCode}} {{carrier}} மூலம் அனுப்பப்பட்டது ({{tracking}}).',
    },
    te: {
      title: 'ఆర్డర్ పంపబడింది',
      message: 'ఆర్డర్ {{orderCode}} {{carrier}} ద్వారా పంపబడింది ({{tracking}}).',
    },
    kn: {
      title: 'ಆರ್ಡರ್ ರವಾನಿಸಲಾಗಿದೆ',
      message: 'ಆರ್ಡರ್ {{orderCode}} {{carrier}} ಮೂಲಕ ರವಾನಿಸಲಾಗಿದೆ ({{tracking}}).',
    },
    hi: {
      title: 'ऑर्डर डिस्पैच किया गया',
      message: 'ऑर्डर {{orderCode}} {{carrier}} से भेजा गया (ट्रैकिंग: {{tracking}})।',
    },
  },
  orderDelivered: {
    en: {
      title: 'Order Delivered',
      message: 'Order {{orderCode}} has been marked Delivered.',
    },
    ta: {
      title: 'ஆர்டர் வழங்கப்பட்டது',
      message: 'ஆர்டர் {{orderCode}} வெற்றிகரமாக வழங்கப்பட்டது.',
    },
    te: {
      title: 'ఆర్డర్ డెలివరీ అయింది',
      message: 'ఆర్డర్ {{orderCode}} డెలివరీ అయినట్లు గుర్తించబడింది.',
    },
    kn: {
      title: 'ಆರ್ಡರ್ ವಿತರಿಸಲಾಗಿದೆ',
      message: 'ಆರ್ಡರ್ {{orderCode}} ವಿತರಿಸಲಾಗಿದೆ.',
    },
    hi: {
      title: 'ऑर्डर डिलीवर हुआ',
      message: 'ऑर्डर {{orderCode}} डिलीवर हो गया है।',
    },
  },
  orderPaid: {
    en: {
      title: 'Order Payment Received (Demo)',
      message: '{{distributorName}} paid ₹{{amount}} for order {{orderCode}} (Txn: {{txnId}}).',
    },
    ta: {
      title: 'ஆர்டர் கட்டணம் பெறப்பட்டது (Demo)',
      message: '{{distributorName}} {{orderCode}} ஆர்டருக்கு ₹{{amount}} செலுத்தினார் ({{txnId}}).',
    },
    te: {
      title: 'ఆర్డర్ చెల్లింపు స్వీకరించబడింది (Demo)',
      message: '{{distributorName}} ఆర్డర్ {{orderCode}} కోసం ₹{{amount}} చెల్లించారు ({{txnId}}).',
    },
    kn: {
      title: 'ಆರ್ಡರ್ ಪಾವತಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ (Demo)',
      message: '{{distributorName}} ಆರ್ಡರ್ {{orderCode}} ಗಾಗಿ ₹{{amount}} ಪಾವತಿಸಿದ್ದಾರೆ ({{txnId}}).',
    },
    hi: {
      title: 'ऑर्डर भुगतान प्राप्त हुआ (Demo)',
      message: '{{distributorName}} ने ऑर्डर {{orderCode}} के लिए ₹{{amount}} का भुगतान किया ({{txnId}})।',
    },
  },
  orderPaidBuyer: {
    en: {
      title: 'Demo Payment Completed',
      message: 'Your demo payment of ₹{{amount}} for order {{orderCode}} succeeded (Txn: {{txnId}}).',
    },
    ta: {
      title: 'டெமோ கட்டணம் முடிந்தது',
      message: '{{orderCode}} ஆர்டருக்கான ₹{{amount}} டெமோ கட்டணம் முடிந்தது ({{txnId}}).',
    },
    te: {
      title: 'డెమో చెల్లింపు పూర్తయింది',
      message: 'ఆర్డర్ {{orderCode}} కోసం ₹{{amount}} డెమో చెల్లింపు విజయవంతమైంది ({{txnId}}).',
    },
    kn: {
      title: 'ಡೆಮೊ ಪಾವತಿ ಪೂರ್ಣಗೊಂಡಿದೆ',
      message: 'ಆರ್ಡರ್ {{orderCode}} ಗಾಗಿ ₹{{amount}} ಡೆಮೊ ಪಾವತಿ ಯಶಸ್ವಿಯಾಗಿದೆ ({{txnId}}).',
    },
    hi: {
      title: 'डेमो भुगतान पूरा हुआ',
      message: 'ऑर्डर {{orderCode}} के लिए ₹{{amount}} का डेमो भुगतान सफल रहा ({{txnId}})।',
    },
  },
  orderPaymentFailed: {
    en: {
      title: 'Order Payment Failed',
      message: 'Payment attempt for {{orderCode}} failed ({{reason}}). You can retry checkout.',
    },
    ta: {
      title: 'ஆர்டர் கட்டணம் தோல்வி',
      message: '{{orderCode}} கட்டணம் தோல்வியடைந்தது ({{reason}}). மீண்டும் முயற்சிக்கவும்.',
    },
    te: {
      title: 'ఆర్డర్ చెల్లింపు విఫలమైంది',
      message: '{{orderCode}} చెల్లింపు విఫలమైంది ({{reason}}). మళ్ళీ ప్రయత్నించండి.',
    },
    kn: {
      title: 'ಆರ್ಡರ್ ಪಾವತಿ ವಿಫಲವಾಗಿದೆ',
      message: '{{orderCode}} ಪಾವತಿ ವಿಫಲವಾಗಿದೆ ({{reason}}). ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    },
    hi: {
      title: 'ऑर्डर भुगतान विफल',
      message: '{{orderCode}} का भुगतान विफल रहा ({{reason}})। कृपया पुनः प्रयास करें।',
    },
  },
  orderRefunded: {
    en: {
      title: 'Order Refund Processed (Demo)',
      message: 'Refund of ₹{{amount}} for order {{orderCode}} (Ref: {{refundId}}) has been processed.',
    },
    ta: {
      title: 'ஆர்டர் பணம் திருப்பப்பட்டது',
      message: '{{orderCode}} ₹{{amount}} திருப்பி அனுப்பப்பட்டது (Ref: {{refundId}}).',
    },
    te: {
      title: 'ఆర్డర్ రీఫండ్ పూర్తయింది',
      message: '{{orderCode}} కోసం ₹{{amount}} రీఫండ్ (Ref: {{refundId}}) పూర్తయింది.',
    },
    kn: {
      title: 'ಆರ್ಡರ್ ಮರುಪಾವತಿ ಪೂರ್ಣಗೊಂಡಿದೆ',
      message: '{{orderCode}} ಗಾಗಿ ₹{{amount}} ಮರುಪಾವತಿ (Ref: {{refundId}}) ಪೂರ್ಣಗೊಂಡಿದೆ.',
    },
    hi: {
      title: 'ऑर्डर रिफंड प्रोसेस हुआ',
      message: '{{orderCode}} के लिए ₹{{amount}} का रिफंड (Ref: {{refundId}}) पूरा हुआ।',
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
