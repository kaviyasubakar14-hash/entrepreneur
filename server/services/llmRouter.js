import { getSettings, sanitizeErrorMessage } from '../config/settings.js';
import { callQwenChat, extractJsonObject } from './qwenService.js';
import { callSarvamChat } from './sarvamLlmService.js';

export function detectMessageLanguage(text = '', fallbackLanguage = 'en') {
  const raw = String(text || '').trim();
  if (!raw) return fallbackLanguage;

  if (/[\u0B80-\u0BFF]/.test(raw)) return 'ta';
  if (/[\u0C00-\u0C7F]/.test(raw)) return 'te';
  if (/[\u0C80-\u0CFF]/.test(raw)) return 'kn';
  if (/[\u0900-\u097F]/.test(raw)) return 'hi';

  if (containsTamilOrTanglish(raw)) return 'ta';
  if (containsKanglish(raw)) return 'kn';
  if (containsTenglish(raw)) return 'te';

  if (/[a-zA-Z]{2,}/.test(raw)) return 'en';

  return fallbackLanguage || 'en';
}

function containsKanglish(text = '') {
  const lower = String(text).toLowerCase();
  const markers = [
    'nanage',
    'nanuke',
    'madbeku',
    'madabeku',
    'yoshne',
    'yochane',
    'banthithe',
    'bandide',
    'hege',
    'beku',
    'vyapara',
    'kelasa',
    'hudike',
    'marata',
    'sarkari',
    'yojane',
  ];
  return markers.some((w) => lower.includes(w));
}

function containsTenglish(text = '') {
  const lower = String(text).toLowerCase();
  const markers = [
    'naku',
    'naaku',
    'cheyali',
    'pettali',
    'kavali',
    'ela ',
    'vyaparam',
    'pettubadi',
    'runam',
    'pathakam',
    'cheppandi',
  ];
  return markers.some((w) => lower.includes(w));
}

function containsTamilOrTanglish(text = '') {
  if (/[\u0B80-\u0BFF]/.test(text)) return true;
  const lower = String(text).toLowerCase();
  const tanglishMarkers = [
    'enaku',
    'enakku',
    'epdi',
    'eppadi',
    'enna',
    'pannalam',
    'panlanu',
    'pannanum',
    'panrathu',
    'iruka',
    'irukku',
    'iruken',
    'venum',
    'vendum',
    'kidaikuma',
    'mudiyuma',
    'thozhil',
    'kadai',
    'kadan',
    'maaniam',
    'aarambik',
    'sollunga',
    'vanakkam',
    'oorugai',
    'la iruka',
    'la iruku',
  ];
  return tanglishMarkers.some((w) => lower.includes(w));
}

/**
 * Selects provider execution order respecting LLM_PROVIDER (qwen primary by default, sarvam secondary fallback).
 */
export function selectProviderOrder() {
  const cfg = getSettings();
  const primary = cfg.primaryProvider || 'qwen';
  const secondary = cfg.secondaryProvider || (primary === 'qwen' ? 'sarvam' : 'qwen');
  const order = primary === secondary ? [primary] : [primary, secondary];
  if (cfg.gemini?.configured && !order.includes('gemini')) {
    order.push('gemini');
  }
  return order;
}

async function callGeminiOpenAi(options) {
  const cfg = getSettings();
  if (!cfg.gemini?.configured) {
    const err = new Error('GEMINI_API_KEY is not configured.');
    err.code = 'MISSING_CREDENTIALS';
    throw err;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || cfg.timeoutMs);
  try {
    const res = await (options.fetchImpl || fetch)(`${cfg.gemini.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.gemini.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.gemini.model,
        messages: options.messages,
        temperature: options.temperature ?? 0.3,
        max_tokens: options.maxTokens ?? 1600,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Gemini API HTTP ${res.status}: ${txt.slice(0, 200)}`);
    }
    const data = await res.json();
    const rawText = data?.choices?.[0]?.message?.content;
    if (!rawText) throw new Error('Gemini returned empty response.');
    const parsed = options.expectJson ? extractJsonObject(rawText) : null;
    const validated = options.expectJson && options.validateJson ? options.validateJson(parsed) : parsed;
    return { provider: 'gemini', model: cfg.gemini.model, rawText, json: validated };
  } finally {
    clearTimeout(timer);
  }
}

async function invokeProvider(provider, options) {
  if (provider === 'qwen') {
    return callQwenChat(options);
  }
  if (provider === 'sarvam') {
    const res = await callSarvamChat({
      ...options,
      preferReasoning: options.taskType !== 'chat',
    });
    if (options.expectJson && options.validateJson) {
      res.json = options.validateJson(res.json);
    }
    return res;
  }
  if (provider === 'gemini') {
    return callGeminiOpenAi(options);
  }
  throw new Error(`Unsupported LLM provider: ${provider}`);
}

/**
 * Executes an LLM task using Qwen 2.5 as primary brain with automatic secondary fallback,
 * strict JSON validation + controlled repair, and safe logging without leaking secrets.
 */
export async function runWithLlmFallback({
  taskType = 'chat',
  messages,
  expectJson = false,
  validateJson = null,
  schemaDescription = '',
  temperature,
  maxTokens,
  timeoutMs,
  fetchImpl = fetch,
}) {
  const order = selectProviderOrder();
  const providerErrors = [];

  for (let i = 0; i < order.length; i += 1) {
    const provider = order[i];
    try {
      const result = await invokeProvider(provider, {
        taskType,
        messages,
        expectJson,
        validateJson,
        schemaDescription,
        temperature,
        maxTokens,
        timeoutMs,
        fetchImpl,
      });

      const parsedData = expectJson
        ? result.json
        : result.rawText;

      return {
        ok: true,
        providerUsed: result.provider,
        modelUsed: result.model,
        repairedJson: Boolean(result.repaired),
        fallbackUsed: i > 0,
        fallbackReason: i > 0 ? providerErrors[0]?.message || 'Primary provider failed' : null,
        data: parsedData,
        rawText: result.rawText,
      };
    } catch (err) {
      const safeMessage = sanitizeErrorMessage(err);
      const code = err?.code || 'PROVIDER_ERROR';
      console.warn(`[Udyora LLM Router] Provider "${provider}" failed (${code}): ${safeMessage}`);
      providerErrors.push({ provider, code, message: safeMessage });
    }
  }

  const allMissing = providerErrors.every((e) => e.code === 'MISSING_CREDENTIALS');
  const activeErrors = providerErrors.filter((e) => e.code !== 'MISSING_CREDENTIALS');
  const error = new Error(
    allMissing
      ? 'QWEN_API_KEY is not configured. Add QWEN_API_KEY, QWEN_BASE_URL, and QWEN_MODEL=Qwen/Qwen2.5-7B-Instruct in c:\\Bangalore\\entrepreneur\\server\\.env (or run local Ollama qwen2.5:7b).'
      : activeErrors.length === 1
      ? activeErrors[0].message
      : `All configured AI providers failed: ${providerErrors.map((e) => `${e.provider}: ${e.message}`).join(' | ')}`
  );
  error.code = allMissing
    ? 'MISSING_CREDENTIALS'
    : activeErrors[0]?.code || 'ALL_PROVIDERS_FAILED';
  error.providerErrors = providerErrors;
  throw error;
}
