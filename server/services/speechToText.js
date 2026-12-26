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

async function transcribeWithSarvam({
  audioBuffer,
  mimeType = 'audio/webm',
  filename = 'recording.webm',
  language = 'ta-IN',
  mode = 'transcribe',
  fetchImpl = fetch,
}) {
  const cfg = getSettings();
  if (!cfg.sarvam.configured) {
    const err = new Error('SARVAM_API_KEY is missing. Configure SARVAM_API_KEY in server/.env to enable Saaras STT.');
    err.code = 'MISSING_CREDENTIALS';
    throw err;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

  try {
    const form = new FormData();
    const blob = new Blob([audioBuffer], { type: mimeType || 'audio/webm' });
    form.append('file', blob, filename);
    form.append('model', cfg.sarvam.sttModel);
    form.append('language_code', resolveLanguageCode(language));
    form.append('mode', mode);

    const res = await fetchImpl(`${cfg.sarvam.baseUrl}/speech-to-text`, {
      method: 'POST',
      headers: {
        'api-subscription-key': cfg.sarvam.apiKey,
      },
      body: form,
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Sarvam Saaras STT HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const transcript = String(data?.transcript || '').trim();
    return {
      provider: 'sarvam',
      model: cfg.sarvam.sttModel,
      languageCode: data?.language_code || resolveLanguageCode(language),
      transcript,
      requestId: data?.request_id || null,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutErr = new Error('Sarvam STT request timed out.');
      timeoutErr.code = 'TIMEOUT';
      throw timeoutErr;
    }
    const safeErr = new Error(sanitizeErrorMessage(err));
    safeErr.code = err.code || 'STT_ERROR';
    throw safeErr;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Modular Speech-to-Text entry point.
 * Currently uses Sarvam Saaras v4 (saaras:v4); modular for future self-hosted AI4Bharat IndicWhisper.
 */
export async function transcribeSpeech(options) {
  const cfg = getSettings();
  const provider = options?.provider || cfg.sttProvider || 'sarvam';

  if (provider === 'sarvam') {
    return transcribeWithSarvam(options);
  }

  if (provider === 'ai4bharat') {
    const err = new Error(
      'AI4Bharat IndicWhisper self-hosted STT adapter is reserved for local deployment and is not active yet. Set STT_PROVIDER=sarvam.'
    );
    err.code = 'PROVIDER_NOT_ACTIVE';
    throw err;
  }

  throw new Error(`Unsupported STT provider: ${provider}`);
}
