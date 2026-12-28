import '../config/env.js';
import express from 'express';

const router = express.Router();

const SARVAM_API_KEY = String(process.env.SARVAM_API_KEY || '').trim();
const SARVAM_BASE_URL = String(process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai').replace(/\/+$/, '');
const SARVAM_MODEL = String(process.env.SARVAM_MODEL || 'sarvam-105b-conversations').trim();
const SARVAM_STT_MODEL = String(process.env.SARVAM_STT_MODEL || 'saaras:v4').trim();
const SARVAM_TTS_MODEL = String(process.env.SARVAM_TTS_MODEL || 'bulbul:v4-flash').trim();
const SARVAM_TTS_SPEAKER = String(process.env.SARVAM_TTS_SPEAKER || 'gokul_ta_narration').trim();
const SARVAM_TIMEOUT_MS = Number(process.env.SARVAM_TIMEOUT_MS || 20000);

const LANGUAGE_MAP = {
  en: 'en-IN',
  'en-IN': 'en-IN',
  ta: 'ta-IN',
  'ta-IN': 'ta-IN',
  te: 'te-IN',
  'te-IN': 'te-IN',
  kn: 'kn-IN',
  'kn-IN': 'kn-IN',
  hi: 'hi-IN',
  'hi-IN': 'hi-IN',
};

const ALLOWED_INTENTS = [
  'NAVIGATE',
  'SWITCH_LANGUAGE',
  'GO_BACK',
  'SHOW_CONTEXT',
  'DENY',
  'UNKNOWN',
];

function resolveLanguageCode(lang) {
  return LANGUAGE_MAP[lang] || 'en-IN';
}

function cleanTextForSpeech(text, maxLen = 600) {
  const cleaned = String(text || '')
    .replace(/\*\*/g, '')
    .replace(/[#`*]/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 3)}...` : cleaned;
}

function extractJsonObject(rawText = '') {
  const cleaned = String(rawText || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('Invalid JSON response from Sarvam navigation classifier.');
  }
}

export function getNavigationSarvamStatus() {
  const configured = Boolean(SARVAM_API_KEY);
  return {
    ok: configured,
    provider: 'sarvam',
    chatConfigured: configured,
    sttConfigured: configured,
    ttsConfigured: configured,
    models: {
      chat: SARVAM_MODEL,
      stt: SARVAM_STT_MODEL,
      tts: SARVAM_TTS_MODEL,
    },
  };
}

// GET /api/navigation/status
router.get('/status', (_req, res) => {
  res.json(getNavigationSarvamStatus());
});

// POST /api/navigation/interpret
// Independent Sarvam-powered voice-navigation intent classifier (completely separate from Gemini AI Guidance).
router.post('/interpret', async (req, res) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SARVAM_TIMEOUT_MS);

  try {
    const {
      transcript = '',
      language = 'en',
      role = 'guest',
      businessDomain = '',
      currentPath = '/',
      routesCatalog = [],
    } = req.body || {};

    const cleanTranscript = String(transcript || '').trim();
    if (!cleanTranscript) {
      return res.status(400).json({ error: 'Transcript is required.' });
    }

    if (!SARVAM_API_KEY) {
      return res.status(503).json({
        error: 'Sarvam navigation AI is not configured. Add SARVAM_API_KEY in backend/.env; using client-side NLU.',
        fallbackOnly: true,
        provider: 'sarvam',
      });
    }

    const prompt = [
      "You are the route-intent classifier for Founder's Edge (Udyora) Floating Voice Navigator.",
      'You NEVER converse as a chatbot. You ONLY map a spoken navigation command to an existing route or action.',
      `User role: ${role}. Business domain: ${businessDomain || 'unspecified'}. Current path: ${currentPath}. Active language: ${language}.`,
      `Allowed routes catalog: ${JSON.stringify(routesCatalog)}`,
      'Return ONLY a compact JSON object with keys:',
      '{ "intent": "NAVIGATE|SWITCH_LANGUAGE|GO_BACK|SHOW_CONTEXT|DENY|UNKNOWN", "route": "/exact/path/or/null", "targetLanguage": "en|ta|te|kn|hi|null", "spokenConfirmation": "Short 1-sentence confirmation in active language (or targetLanguage if switching)" }',
      `User voice command: "${cleanTranscript}"`,
    ].join('\n');

    const response = await fetch(`${SARVAM_BASE_URL}/v2/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': SARVAM_API_KEY,
      },
      body: JSON.stringify({
        model: SARVAM_MODEL,
        temperature: 0.1,
        max_tokens: 240,
        messages: [
          {
            role: 'system',
            content: 'Output strictly valid compact JSON matching the navigation schema.',
          },
          { role: 'user', content: prompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new Error(`Sarvam HTTP ${response.status}: ${errBody.slice(0, 160)}`);
    }

    const data = await response.json();
    const rawText = data?.choices?.[0]?.message?.content || '';
    const parsed = extractJsonObject(rawText);

    const intent = ALLOWED_INTENTS.includes(parsed?.intent) ? parsed.intent : 'UNKNOWN';
    return res.json({
      provider: 'sarvam',
      model: SARVAM_MODEL,
      intent,
      route: parsed?.route || null,
      targetLanguage: parsed?.targetLanguage || null,
      spokenConfirmation: String(parsed?.spokenConfirmation || '').slice(0, 220),
    });
  } catch (err) {
    console.error('[navigation/interpret] Sarvam error:', err?.message || err);
    return res.status(502).json({
      error: 'Unable to interpret navigation command via Sarvam AI.',
      provider: 'sarvam',
    });
  } finally {
    clearTimeout(timer);
  }
});

// POST /api/navigation/stt
// Sarvam Saaras v4 Speech-to-Text for the Floating Voice Navigator.
router.post('/stt', async (req, res) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SARVAM_TIMEOUT_MS);

  try {
    if (!SARVAM_API_KEY) {
      return res.status(503).json({
        ok: false,
        provider: 'sarvam',
        code: 'SARVAM_NOT_CONFIGURED',
        error: 'Sarvam Speech-to-Text is not configured. Add SARVAM_API_KEY in backend/.env.',
      });
    }

    const {
      audioBase64 = '',
      mimeType = 'audio/webm',
      filename = 'voice-nav.webm',
      language = 'en',
      mode = 'transcribe',
    } = req.body || {};

    const cleanBase64 = String(audioBase64 || '').replace(/^data:[^;]+;base64,/i, '').trim();
    if (!cleanBase64) {
      return res.status(400).json({ ok: false, error: 'audioBase64 payload is required.' });
    }

    const audioBuffer = Buffer.from(cleanBase64, 'base64');
    if (audioBuffer.length === 0) {
      return res.status(400).json({ ok: false, error: 'Recorded audio payload was empty.' });
    }

    const targetLang = resolveLanguageCode(language);
    const form = new FormData();
    form.append('file', new Blob([audioBuffer], { type: mimeType || 'audio/webm' }), filename);
    form.append('model', SARVAM_STT_MODEL);
    form.append('language_code', targetLang);
    form.append('mode', mode);

    const response = await fetch(`${SARVAM_BASE_URL}/speech-to-text`, {
      method: 'POST',
      headers: {
        'api-subscription-key': SARVAM_API_KEY,
      },
      body: form,
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Sarvam Saaras STT HTTP ${response.status}: ${errText.slice(0, 160)}`);
    }

    const data = await response.json();
    const transcript = String(data?.transcript || '').trim();
    return res.json({
      ok: true,
      provider: 'sarvam',
      model: SARVAM_STT_MODEL,
      languageCode: data?.language_code || targetLang,
      transcript,
      requestId: data?.request_id || null,
    });
  } catch (err) {
    console.error('[navigation/stt] Sarvam error:', err?.message || err);
    return res.status(502).json({
      ok: false,
      provider: 'sarvam',
      error: err?.message || 'Sarvam speech recognition failed.',
    });
  } finally {
    clearTimeout(timer);
  }
});

// POST /api/navigation/tts
// Sarvam Bulbul v4 Flash Text-to-Speech for Floating Voice Navigator confirmations.
router.post('/tts', async (req, res) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SARVAM_TIMEOUT_MS);

  try {
    if (!SARVAM_API_KEY) {
      return res.status(503).json({
        ok: false,
        provider: 'sarvam',
        code: 'SARVAM_NOT_CONFIGURED',
        error: 'Sarvam Text-to-Speech is not configured. Add SARVAM_API_KEY in backend/.env.',
      });
    }

    const { text = '', language = 'en', speaker, pace = 1.0 } = req.body || {};
    const normalizedText = cleanTextForSpeech(text);
    if (!normalizedText) {
      return res.status(400).json({ ok: false, error: 'Text is required for TTS.' });
    }

    const targetLang = resolveLanguageCode(language);
    const chosenSpeaker =
      speaker || (targetLang === 'en-IN' ? 'simran_en_customer' : SARVAM_TTS_SPEAKER);

    const response = await fetch(`${SARVAM_BASE_URL}/text-to-speech`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': SARVAM_API_KEY,
      },
      body: JSON.stringify({
        text: normalizedText,
        language_code: targetLang,
        model: SARVAM_TTS_MODEL,
        speaker: chosenSpeaker,
        pace,
        enable_preprocessing: true,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Sarvam Bulbul TTS HTTP ${response.status}: ${errText.slice(0, 160)}`);
    }

    const data = await response.json();
    const audioBase64 = Array.isArray(data?.audios) ? data.audios[0] : null;
    if (!audioBase64) {
      throw new Error('Sarvam Bulbul TTS returned empty audio.');
    }

    return res.json({
      ok: true,
      provider: 'sarvam',
      model: SARVAM_TTS_MODEL,
      speaker: chosenSpeaker,
      languageCode: targetLang,
      audioBase64,
      mimeType: 'audio/wav',
      requestId: data?.request_id || null,
    });
  } catch (err) {
    console.error('[navigation/tts] Sarvam error:', err?.message || err);
    return res.status(502).json({
      ok: false,
      provider: 'sarvam',
      error: err?.message || 'Sarvam speech synthesis failed.',
    });
  } finally {
    clearTimeout(timer);
  }
});

export default router;
