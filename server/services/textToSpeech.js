import { getSettings, sanitizeErrorMessage } from '../config/settings.js';

const LANGUAGE_MAP = {
  ta: 'ta-IN',
  'ta-IN': 'ta-IN',
  en: 'en-IN',
  'en-IN': 'en-IN',
  te: 'te-IN',
  'te-IN': 'te-IN',
  kn: 'kn-IN',
  'kn-IN': 'kn-IN',
  hi: 'hi-IN',
  'hi-IN': 'hi-IN',
};

function resolveLanguageCode(lang) {
  return LANGUAGE_MAP[lang] || 'ta-IN';
}

function cleanTextForSpeech(text, maxLen = 2400) {
  const cleaned = String(text || '')
    .replace(/\*\*/g, '')
    .replace(/[#`*]/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 3)}...` : cleaned;
}

async function synthesizeWithSarvam({
  text,
  language = 'ta-IN',
  speaker,
  pace = 0.96,
  fetchImpl = fetch,
}) {
  const cfg = getSettings();
  if (!cfg.sarvam.configured) {
    const err = new Error('SARVAM_API_KEY is missing. Configure SARVAM_API_KEY in server/.env to enable Bulbul TTS.');
    err.code = 'MISSING_CREDENTIALS';
    throw err;
  }

  const normalizedText = cleanTextForSpeech(text);
  if (!normalizedText) {
    throw new Error('Text for speech synthesis cannot be empty.');
  }

  const targetLang = resolveLanguageCode(language);
  const chosenSpeaker =
    speaker ||
    (targetLang === 'en-IN' ? 'simran_en_customer' : cfg.sarvam.ttsSpeaker);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

  try {
    const res = await fetchImpl(`${cfg.sarvam.baseUrl}/text-to-speech`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': cfg.sarvam.apiKey,
      },
      body: JSON.stringify({
        text: normalizedText,
        language_code: targetLang,
        model: cfg.sarvam.ttsModel,
        speaker: chosenSpeaker,
        pace,
        enable_preprocessing: true,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Sarvam Bulbul TTS HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const audioBase64 = Array.isArray(data?.audios) ? data.audios[0] : null;
    if (!audioBase64) {
      throw new Error('Sarvam Bulbul TTS returned no audio data.');
    }

    return {
      provider: 'sarvam',
      model: cfg.sarvam.ttsModel,
      speaker: chosenSpeaker,
      languageCode: targetLang,
      audioBase64,
      mimeType: 'audio/wav',
      requestId: data?.request_id || null,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutErr = new Error('Sarvam TTS request timed out.');
      timeoutErr.code = 'TIMEOUT';
      throw timeoutErr;
    }
    const safeErr = new Error(sanitizeErrorMessage(err));
    safeErr.code = err.code || 'TTS_ERROR';
    throw safeErr;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Modular Text-to-Speech entry point.
 * Currently uses Sarvam Bulbul v4 Flash (bulbul:v4-flash); modular for future self-hosted AI4Bharat IndicTTS.
 */
export async function synthesizeSpeech(options) {
  const cfg = getSettings();
  const provider = options?.provider || cfg.ttsProvider || 'sarvam';

  if (provider === 'sarvam') {
    return synthesizeWithSarvam(options);
  }

  if (provider === 'ai4bharat') {
    const err = new Error(
      'AI4Bharat IndicTTS self-hosted TTS adapter is reserved for local deployment and is not active yet. Set TTS_PROVIDER=sarvam.'
    );
    err.code = 'PROVIDER_NOT_ACTIVE';
    throw err;
  }

  throw new Error(`Unsupported TTS provider: ${provider}`);
}
