import { getSettings, sanitizeErrorMessage } from '../config/settings.js';
import { extractJsonObject } from './qwenService.js';

/**
 * Calls Sarvam AI Chat Completions v2 API (sarvam-105b-conversations / sarvam-105b).
 * Docs: POST https://api.sarvam.ai/v2/chat/completions with header `api-subscription-key`.
 */
export async function callSarvamChat({
  messages,
  expectJson = false,
  preferReasoning = false,
  temperature = 0.4,
  maxTokens = 1600,
  timeoutMs,
  fetchImpl = fetch,
}) {
  const cfg = getSettings();
  if (!cfg.sarvam.configured) {
    const err = new Error('SARVAM_API_KEY is not configured in server environment variables.');
    err.code = 'MISSING_CREDENTIALS';
    throw err;
  }

  const model = preferReasoning ? cfg.sarvam.reasoningModel : cfg.sarvam.chatModel;
  const effectiveTimeout = timeoutMs || cfg.timeoutMs;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeout);

  try {
    const body = {
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    };

    const endpoint = `${cfg.sarvam.baseUrl}/v2/chat/completions`;
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': cfg.sarvam.apiKey,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Sarvam Chat API HTTP ${res.status}: ${errBody.slice(0, 200)}`);
    }

    const data = await res.json();
    const rawText = data?.choices?.[0]?.message?.content;
    if (!rawText) {
      throw new Error('Sarvam Chat API returned an empty completion.');
    }

    return {
      provider: 'sarvam',
      model,
      rawText,
      json: expectJson ? extractJsonObject(rawText) : null,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutErr = new Error(`Sarvam Chat request timed out after ${effectiveTimeout}ms.`);
      timeoutErr.code = 'TIMEOUT';
      throw timeoutErr;
    }
    const safeErr = new Error(sanitizeErrorMessage(err));
    safeErr.code = err.code || 'PROVIDER_ERROR';
    throw safeErr;
  } finally {
    clearTimeout(timer);
  }
}
