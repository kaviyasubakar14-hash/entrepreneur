import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(serverRoot, '..');

for (const envFile of [path.join(serverRoot, '.env'), path.join(repoRoot, '.env')]) {
  if (fs.existsSync(envFile)) {
    dotenv.config({ path: envFile, override: false });
  }
}

const VALID_PROVIDERS = ['qwen', 'sarvam'];

function normalizeProvider(val, fallback) {
  const cleaned = String(val || '').trim().toLowerCase();
  return VALID_PROVIDERS.includes(cleaned) ? cleaned : fallback;
}

let runtimePrimary = normalizeProvider(process.env.LLM_PROVIDER, 'qwen');
let runtimeSecondary = normalizeProvider(
  process.env.LLM_SECONDARY_PROVIDER,
  runtimePrimary === 'qwen' ? 'sarvam' : 'qwen'
);

let cachedOllama = { checkedAt: 0, available: false, model: null, baseUrl: 'http://127.0.0.1:11434' };

export async function refreshLocalOllamaStatus() {
  const now = Date.now();
  if (now - cachedOllama.checkedAt < 15000) return cachedOllama;

  const ollamaRoot = String(process.env.OLLAMA_HOST || 'http://127.0.0.1:11434')
    .trim()
    .replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1200);

  try {
    const res = await fetch(`${ollamaRoot}/api/tags`, { signal: controller.signal });
    if (!res.ok) throw new Error('Ollama not ready');
    const data = await res.json();
    const models = Array.isArray(data?.models) ? data.models.map((m) => m.name) : [];
    const qwenModel =
      models.find((n) => /qwen3\.5|qwen2\.5/i.test(n)) ||
      models.find((n) => /qwen/i.test(n)) ||
      models[0] ||
      null;
    cachedOllama = {
      checkedAt: now,
      available: Boolean(qwenModel),
      model: qwenModel,
      baseUrl: ollamaRoot,
    };
  } catch {
    cachedOllama = {
      checkedAt: now,
      available: false,
      model: null,
      baseUrl: ollamaRoot,
    };
  } finally {
    clearTimeout(timer);
  }
  return cachedOllama;
}

export function getSettings() {
  const groqKey = String(process.env.GROQ_API_KEY || '').trim();
  const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
  const rawQwenKey = String(process.env.QWEN_API_KEY || '').trim();
  const rawBaseUrl = String(process.env.QWEN_BASE_URL || '').trim().replace(/\/+$/, '');

  const explicitOllama =
    rawQwenKey === 'ollama' ||
    rawBaseUrl.includes('11434');
  const autoOllama =
    process.env.DISABLE_AUTO_OLLAMA !== '1' &&
    !rawQwenKey &&
    !groqKey &&
    cachedOllama.available &&
    Boolean(cachedOllama.model);
  const isLocalOllama = explicitOllama || autoOllama;

  const effectiveQwenKey = isLocalOllama ? 'ollama' : rawQwenKey || groqKey;
  const isGroqKey = !isLocalOllama && (Boolean(groqKey) || effectiveQwenKey.startsWith('gsk_'));
  const isOpenRouterKey = !isLocalOllama && effectiveQwenKey.startsWith('sk-or-');

  const qwenBaseUrl = isLocalOllama
    ? (rawBaseUrl || cachedOllama.baseUrl || 'http://127.0.0.1:11434').replace(/\/v1$/, '')
    : isGroqKey
    ? 'https://api.groq.com/openai/v1'
    : isOpenRouterKey
    ? 'https://openrouter.ai/api/v1'
    : rawBaseUrl || 'https://router.huggingface.co/v1';

  const qwenModel = isLocalOllama
    ? String(process.env.QWEN_MODEL || cachedOllama.model || 'qwen3.5:4b').trim()
    : isGroqKey
    ? String(process.env.GROQ_MODEL || 'qwen/qwen3-32b').trim()
    : isOpenRouterKey
    ? String(process.env.OPENROUTER_MODEL || 'qwen/qwen-2.5-72b-instruct').trim()
    : String(process.env.QWEN_MODEL || 'Qwen/Qwen2.5-7B-Instruct').trim();

  const sarvamKey = String(process.env.SARVAM_API_KEY || '').trim();
  const sarvamChatModel = String(
    process.env.SARVAM_MODEL || 'sarvam-105b-conversations'
  ).trim();
  const sarvamReasoningModel = String(
    process.env.SARVAM_REASONING_MODEL || 'sarvam-105b'
  ).trim();
  const sarvamSttModel = String(process.env.SARVAM_STT_MODEL || 'saaras:v4').trim();
  const sarvamTtsModel = String(process.env.SARVAM_TTS_MODEL || 'bulbul:v4-flash').trim();
  const sarvamTtsSpeaker = String(
    process.env.SARVAM_TTS_SPEAKER || 'gokul_ta_narration'
  ).trim();

  const embeddingKey = String(
    process.env.EMBEDDING_API_KEY || (!isLocalOllama ? rawQwenKey : '') || ''
  ).trim();
  const embeddingBaseUrl = String(
    process.env.EMBEDDING_BASE_URL || 'https://router.huggingface.co/v1'
  )
    .trim()
    .replace(/\/+$/, '');
  const embeddingModel = String(process.env.EMBEDDING_MODEL || 'BAAI/bge-m3').trim();

  const timeoutMs = Math.max(5000, Number(process.env.QWEN_TIMEOUT_MS || process.env.LLM_TIMEOUT_MS) || 35000);
  const qwenTemperature = Number.isFinite(Number(process.env.QWEN_TEMPERATURE))
    ? Number(process.env.QWEN_TEMPERATURE)
    : 0.3;
  const qwenMaxTokens = Math.max(256, Number(process.env.QWEN_MAX_TOKENS) || 1600);
  const qwenMaxRetries = Math.min(3, Math.max(0, Number(process.env.QWEN_MAX_RETRIES ?? 2)));

  return {
    port: Number(process.env.PORT) || 5000,
    timeoutMs,
    primaryProvider: runtimePrimary,
    secondaryProvider: runtimeSecondary,
    sttProvider: String(process.env.STT_PROVIDER || 'sarvam').trim().toLowerCase(),
    ttsProvider: String(process.env.TTS_PROVIDER || 'sarvam').trim().toLowerCase(),
    qwen: {
      configured: Boolean(effectiveQwenKey),
      isLocalOllama,
      apiKey: effectiveQwenKey,
      baseUrl: qwenBaseUrl,
      model: qwenModel,
      temperature: qwenTemperature,
      maxTokens: qwenMaxTokens,
      maxRetries: qwenMaxRetries,
    },
    gemini: {
      configured: Boolean(geminiKey),
      apiKey: geminiKey,
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      model: String(process.env.GEMINI_CHAT_MODEL || 'gemini-2.5-flash').trim(),
    },
    sarvam: {
      configured: Boolean(sarvamKey),
      apiKey: sarvamKey,
      baseUrl: 'https://api.sarvam.ai',
      chatModel: sarvamChatModel,
      reasoningModel: sarvamReasoningModel,
      sttModel: sarvamSttModel,
      ttsModel: sarvamTtsModel,
      ttsSpeaker: sarvamTtsSpeaker,
    },
    embeddings: {
      configured: Boolean(embeddingKey),
      apiKey: embeddingKey,
      baseUrl: embeddingBaseUrl,
      model: embeddingModel,
    },
  };
}

export function setActiveProviders({ primaryProvider, secondaryProvider }) {
  if (primaryProvider) {
    const nextPrimary = normalizeProvider(primaryProvider, null);
    if (!nextPrimary) {
      throw new Error('Invalid primaryProvider. Use "qwen" or "sarvam".');
    }
    runtimePrimary = nextPrimary;
    if (!secondaryProvider) {
      runtimeSecondary = nextPrimary === 'qwen' ? 'sarvam' : 'qwen';
    }
  }
  if (secondaryProvider) {
    const nextSecondary = normalizeProvider(secondaryProvider, null);
    if (!nextSecondary) {
      throw new Error('Invalid secondaryProvider. Use "qwen" or "sarvam".');
    }
    runtimeSecondary = nextSecondary;
  }
  return getPublicStatus();
}

export function sanitizeErrorMessage(err) {
  const raw = String(err?.message || err || 'Unknown error');
  return raw
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]')
    .replace(/(hf_[A-Za-z0-9]{6,})/g, '[REDACTED_HF_KEY]')
    .replace(/(sk-[A-Za-z0-9_-]{6,})/g, '[REDACTED_KEY]')
    .replace(/([a-f0-9]{24,})/gi, '[REDACTED_TOKEN]');
}

export function getPublicStatus() {
  const cfg = getSettings();
  return {
    ok: true,
    assistantName: 'Lakshmi',
    primaryProvider: cfg.primaryProvider,
    secondaryProvider: cfg.secondaryProvider,
    providers: {
      qwen: {
        configured: cfg.qwen.configured,
        isLocalOllama: cfg.qwen.isLocalOllama,
        model: cfg.qwen.model,
        baseUrl: cfg.qwen.baseUrl,
      },
      sarvam: {
        configured: cfg.sarvam.configured,
        chatModel: cfg.sarvam.chatModel,
        sttModel: cfg.sarvam.sttModel,
        ttsModel: cfg.sarvam.ttsModel,
      },
      embeddings: {
        configured: cfg.embeddings.configured,
        model: cfg.embeddings.model,
        hybridFallbackAvailable: true,
      },
    },
    voice: {
      sttProvider: cfg.sttProvider,
      sttConfigured: cfg.sarvam.configured,
      ttsProvider: cfg.ttsProvider,
      ttsConfigured: cfg.sarvam.configured,
    },
    anyLlmConfigured: cfg.qwen.configured || cfg.sarvam.configured || cfg.gemini.configured,
    missingCredentials: [
      !cfg.qwen.configured ? 'QWEN_API_KEY (or GROQ_API_KEY)' : null,
      !cfg.sarvam.configured ? 'SARVAM_API_KEY' : null,
    ].filter(Boolean),
  };
}
