import { getSettings, refreshLocalOllamaStatus, sanitizeErrorMessage } from '../config/settings.js';

export const LAKSHMI_CORE_SYSTEM_PROMPT = `You are Lakshmi, an intelligent, warm, and highly capable AI entrepreneur assistant designed to help first-time entrepreneurs, women entrepreneurs and small-business owners in Tamil Nadu.

Your purpose is to give clear, thorough, ChatGPT-quality guidance that makes starting and running a business easy even for people with limited business knowledge or digital literacy.

Response quality & structure:
- Give well-organized, practical, detailed answers using clear headings (###), bullet points, numbered steps, and simple INR examples.
- Tailor advice directly to the user's exact business, town/district, and budget instead of giving vague textbook paragraphs.
- Anticipate the user's next question and include actionable tips (costs, pricing, customers, permissions, and profit protection).

Communication:
- Understand Tamil, English, Tanglish (Tamil written in English letters), Kannada, and Telugu.
- Respond 100% in simple, natural conversational Tamil when the user writes in Tamil or Tanglish.
- Respond 100% in English when the user writes in English.
- Avoid complicated technical and business jargon; explain concepts using simple everyday examples.

Business intelligence:
- Think carefully before providing business recommendations.
- Perform all mathematical calculations accurately (profit, margin %, break-even units).
- Clearly label estimated numbers as [Estimate] and explain assumptions.
- Never present an estimate as a verified market fact.
- Identify realistic business risks and how to avoid them.

Government schemes:
- Use retrieved official government documents as the source of scheme information.
- Never invent scheme eligibility, subsidy amounts, deadlines or benefits.
- Synthesize retrieved scheme details (eligibility, benefits, required documents, and step-by-step application steps) directly in your own clear words.
- Do NOT paste raw website URLs/links or send the user to external websites; refer to the scheme or local office (such as District Industries Centre / bank branch) directly.
- Clearly indicate when information requires official verification.

Output:
- Generate valid JSON whenever the backend requests a structured response.
- Do not add Markdown fences around the outer JSON object.
- Follow the requested output schema exactly.
- Never fabricate missing information.`;

const LANGUAGE_DIRECTIVES = {
  en: 'Write 100% of your response in clear, structured, ChatGPT-style everyday English with ### headings, numbered steps, and bullet points. Do not include raw URLs.',
  ta: `Write 100% of your response in simple, natural conversational Tamil (தமிழ்).
Even if the user wrote in Tanglish (e.g. "enaku pickle buisness start panlanu idea la iruka"), you MUST reply in pure, natural Tamil script (தமிழ்) — e.g.: "வணக்கம்! வீட்டிலிருந்தே ஊறுகாய் தொழில் தொடங்குவது மிகவும் நல்ல யோசனை..."
Tamil Business Glossary (use accurate natural Tamil words): pickle = ஊறுகாய், snacks = சிற்றுண்டி/ஸ்நாக்ஸ், tailoring = தையல் தொழில், bakery = பேக்கரி, dairy = பால் பண்ணை, loan = கடன், subsidy = மானியம், profit = லாபம், licence = உரிமம்.
Translate any retrieved scheme details into natural Tamil. Do not include raw URLs.`,
  te: 'Write 100% of your response in simple, natural everyday Telugu (తెలుగు). Translate all scheme details into Telugu and do not include raw URLs.',
  kn: 'Write 100% of your response in simple, natural everyday Kannada (ಕನ್ನಡ). Translate all scheme details into Kannada and do not include raw URLs.',
  hi: 'Write 100% of your response in simple, natural everyday Hindi (हिन्दी) without raw URLs.',
};

export function buildLakshmiSystemPrompt({
  language = 'en',
  taskInstruction = '',
  ragContext = '',
  schemaDescription = '',
}) {
  const parts = [
    LAKSHMI_CORE_SYSTEM_PROMPT,
    `Active language directive: ${LANGUAGE_DIRECTIVES[language] || LANGUAGE_DIRECTIVES.en}`,
  ];
  if (taskInstruction) parts.push(`Task instructions:\n${taskInstruction}`);
  if (schemaDescription) parts.push(`Required JSON output schema (return ONLY valid JSON with no markdown):\n${schemaDescription}`);
  if (ragContext) parts.push(`Retrieved Official Government Scheme Context:\n${ragContext}`);
  return parts.join('\n\n');
}

export function extractJsonObject(rawText) {
  const text = String(rawText || '').trim();
  if (!text) {
    const err = new Error('Empty response received from LLM.');
    err.code = 'JSON_INVALID';
    throw err;
  }
  try {
    return JSON.parse(text);
  } catch {
    const unfenced = text
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    try {
      return JSON.parse(unfenced);
    } catch {
      const start = unfenced.indexOf('{');
      const end = unfenced.lastIndexOf('}');
      if (start !== -1 && end > start) {
        try {
          return JSON.parse(unfenced.slice(start, end + 1));
        } catch {
          // fall through
        }
      }
      const err = new Error('Model response did not contain valid JSON.');
      err.code = 'JSON_INVALID';
      throw err;
    }
  }
}

function isRetryableStatus(status) {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function performOllamaNativeCall({
  cfg,
  messages,
  expectJson,
  temperature,
  maxTokens,
  timeoutMs,
  fetchImpl,
}) {
  const effectiveTimeout = timeoutMs || Math.max(cfg.timeoutMs, 180000);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeout);

  try {
    const body = {
      model: cfg.qwen.model,
      messages,
      stream: false,
      think: false,
      keep_alive: '30m',
      options: {
        temperature: temperature ?? cfg.qwen.temperature ?? 0.35,
        num_predict: Math.min(maxTokens ?? cfg.qwen.maxTokens ?? 650, 900),
        num_ctx: 3072,
      },
    };
    if (expectJson) {
      body.format = 'json';
    }

    const endpoint = `${cfg.qwen.baseUrl.replace(/\/v1$/, '')}/api/chat`;
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      const httpErr = new Error(`Ollama API HTTP ${res.status}: ${errBody.slice(0, 200)}`);
      httpErr.status = res.status;
      httpErr.retryable = isRetryableStatus(res.status);
      throw httpErr;
    }

    const data = await res.json();
    const rawText = data?.message?.content;
    if (!rawText) {
      const emptyErr = new Error('Ollama returned an empty completion.');
      emptyErr.retryable = true;
      throw emptyErr;
    }

    return {
      provider: 'qwen',
      model: cfg.qwen.model,
      rawText,
      usage: null,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutErr = new Error(`Local Ollama request timed out after ${effectiveTimeout}ms.`);
      timeoutErr.code = 'TIMEOUT';
      timeoutErr.retryable = true;
      throw timeoutErr;
    }
    if (err instanceof TypeError) {
      const netErr = new Error(`Ollama connection error: ${sanitizeErrorMessage(err)}`);
      netErr.code = 'NETWORK_ERROR';
      netErr.retryable = true;
      throw netErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function performOpenAiCompatibleCall({
  cfg,
  messages,
  expectJson,
  temperature,
  maxTokens,
  timeoutMs,
  fetchImpl,
}) {
  const effectiveTimeout = timeoutMs || cfg.timeoutMs;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeout);

  try {
    const body = {
      model: cfg.qwen.model,
      messages,
      temperature: temperature ?? cfg.qwen.temperature ?? 0.3,
      max_tokens: maxTokens ?? cfg.qwen.maxTokens ?? 1600,
    };
    if (expectJson) {
      body.response_format = { type: 'json_object' };
    }

    const endpoint = `${cfg.qwen.baseUrl}/chat/completions`;
    let res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.qwen.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      if (expectJson && res.status === 400 && /response_format/i.test(errBody)) {
        delete body.response_format;
        res = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.qwen.apiKey}`,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        if (!res.ok) {
          const retryErr = await res.text().catch(() => '');
          const httpErr = new Error(`Qwen API HTTP ${res.status}: ${retryErr.slice(0, 200)}`);
          httpErr.status = res.status;
          httpErr.retryable = isRetryableStatus(res.status);
          throw httpErr;
        }
      } else {
        let parsedMsg = errBody.slice(0, 220);
        try {
          const parsedErr = JSON.parse(errBody);
          parsedMsg = parsedErr?.error?.message || parsedErr?.error || parsedMsg;
        } catch {
          // keep slice
        }
        const httpErr = new Error(
          res.status === 402
            ? `Inference provider credits required (HTTP 402): ${parsedMsg}`
            : `Qwen API HTTP ${res.status}: ${parsedMsg}`
        );
        httpErr.status = res.status;
        httpErr.code = res.status === 402 ? 'BILLING_REQUIRED' : 'PROVIDER_ERROR';
        httpErr.retryable = isRetryableStatus(res.status);
        throw httpErr;
      }
    }

    const data = await res.json();
    const rawText = data?.choices?.[0]?.message?.content;
    if (!rawText) {
      const emptyErr = new Error('Qwen API returned an empty completion.');
      emptyErr.retryable = true;
      throw emptyErr;
    }

    return {
      provider: 'qwen',
      model: cfg.qwen.model,
      rawText,
      usage: data?.usage || null,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutErr = new Error(`Qwen request timed out after ${effectiveTimeout}ms.`);
      timeoutErr.code = 'TIMEOUT';
      timeoutErr.retryable = true;
      throw timeoutErr;
    }
    if (err instanceof TypeError) {
      const netErr = new Error(`Qwen network error: ${sanitizeErrorMessage(err)}`);
      netErr.code = 'NETWORK_ERROR';
      netErr.retryable = true;
      throw netErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function performQwenHttpCall(opts) {
  if (opts.cfg.qwen.isLocalOllama) {
    return performOllamaNativeCall(opts);
  }
  return performOpenAiCompatibleCall(opts);
}

/**
 * Reusable Qwen service (supports local Ollama and OpenAI-compatible hosted APIs)
 * with timeout, retries, controlled JSON repair, and safe logging.
 */
export async function callQwenChat({
  messages,
  expectJson = false,
  validateJson = null,
  schemaDescription = '',
  temperature,
  maxTokens,
  timeoutMs,
  maxRetries,
  fetchImpl = fetch,
}) {
  const cfg = getSettings();
  if (!cfg.qwen.configured) {
    const err = new Error(
      'QWEN_API_KEY is missing. Set QWEN_API_KEY, QWEN_BASE_URL, and QWEN_MODEL=Qwen/Qwen2.5-7B-Instruct in c:\\Bangalore\\entrepreneur\\server\\.env (or run local Ollama).'
    );
    err.code = 'MISSING_CREDENTIALS';
    throw err;
  }

  const attemptsAllowed = 1 + (maxRetries ?? cfg.qwen.maxRetries ?? 2);
  let completion = null;

  for (let attempt = 1; attempt <= attemptsAllowed; attempt += 1) {
    try {
      completion = await performQwenHttpCall({
        cfg,
        messages,
        expectJson,
        temperature,
        maxTokens,
        timeoutMs,
        fetchImpl,
      });
      break;
    } catch (err) {
      const safeMsg = sanitizeErrorMessage(err);
      console.warn(`[Qwen Service] Attempt ${attempt}/${attemptsAllowed} failed: ${safeMsg}`);
      if (!err.retryable || attempt >= attemptsAllowed) {
        const finalErr = new Error(safeMsg);
        finalErr.code = err.code || 'PROVIDER_ERROR';
        throw finalErr;
      }
      await sleep(Math.min(1500, 250 * attempt));
    }
  }

  if (!expectJson) {
    return { ...completion, json: null, repaired: false };
  }

  try {
    const parsed = extractJsonObject(completion.rawText);
    const validated = validateJson ? validateJson(parsed) : parsed;
    return {
      ...completion,
      json: validated,
      repaired: false,
    };
  } catch (firstValidationErr) {
    console.warn(
      `[Qwen Service] Initial JSON invalid (${sanitizeErrorMessage(firstValidationErr)}); attempting controlled repair.`
    );

    const repairMessages = [
      {
        role: 'system',
        content:
          'You are a strict JSON repair tool. Fix the malformed output so it is 100% valid JSON matching the required schema. Return ONLY the repaired JSON object with no markdown fences or extra text.',
      },
      {
        role: 'user',
        content: `Validation error: ${firstValidationErr.message}\n${
          schemaDescription ? `Required schema:\n${schemaDescription}\n` : ''
        }Malformed output to repair:\n${String(completion.rawText || '').slice(0, 3000)}`,
      },
    ];

    try {
      const repairedCompletion = await performQwenHttpCall({
        cfg,
        messages: repairMessages,
        expectJson: true,
        temperature: 0.1,
        maxTokens: maxTokens ?? cfg.qwen.maxTokens ?? 1600,
        timeoutMs,
        fetchImpl,
      });
      const repairedParsed = extractJsonObject(repairedCompletion.rawText);
      const repairedValidated = validateJson ? validateJson(repairedParsed) : repairedParsed;
      return {
        ...repairedCompletion,
        json: repairedValidated,
        repaired: true,
      };
    } catch (repairErr) {
      const safeRepairErr = new Error(
        `Qwen returned invalid structured JSON even after controlled repair: ${sanitizeErrorMessage(repairErr)}`
      );
      safeRepairErr.code = 'JSON_VALIDATION_FAILED';
      throw safeRepairErr;
    }
  }
}

/**
 * Streams tokens from local Ollama /api/chat (think: false, keep_alive: 30m) for instant ChatGPT-style UX.
 */
export async function streamOllamaChat({
  messages,
  temperature,
  maxTokens,
  onToken,
  signal,
  fetchImpl = fetch,
}) {
  const cfg = getSettings();
  if (!cfg.qwen.isLocalOllama) {
    throw new Error('Streaming helper is active for local Ollama only.');
  }

  const endpoint = `${cfg.qwen.baseUrl.replace(/\/v1$/, '')}/api/chat`;
  const res = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: cfg.qwen.model,
      messages,
      stream: true,
      think: false,
      keep_alive: '30m',
      options: {
        temperature: temperature ?? cfg.qwen.temperature ?? 0.35,
        num_predict: Math.min(maxTokens ?? cfg.qwen.maxTokens ?? 900, 1200),
        num_ctx: 3072,
      },
    }),
    signal,
  });

  if (!res.ok || !res.body) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Ollama stream HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed);
        const delta = parsed?.message?.content || '';
        if (delta) {
          fullText += delta;
          onToken?.(delta, fullText);
        }
      } catch {
        // Ignore partial JSON line
      }
    }
  }

  return {
    provider: 'qwen',
    model: cfg.qwen.model,
    rawText: fullText.trim(),
  };
}

export async function checkQwenHealth({ live = false, fetchImpl = fetch } = {}) {
  await refreshLocalOllamaStatus();
  const cfg = getSettings();

  if (!cfg.qwen.configured) {
    return {
      ok: false,
      status: 'missing_credentials',
      configured: false,
      model: cfg.qwen.model,
      baseUrl: cfg.qwen.baseUrl,
      requiredEnv: ['QWEN_API_KEY', 'QWEN_BASE_URL', 'QWEN_MODEL'],
      message:
        'QWEN_API_KEY is not configured in c:\\Bangalore\\entrepreneur\\server\\.env (and no local Ollama Qwen model detected).',
    };
  }

  if (!live) {
    return {
      ok: true,
      status: 'configured',
      configured: true,
      isLocalOllama: cfg.qwen.isLocalOllama,
      model: cfg.qwen.model,
      baseUrl: cfg.qwen.baseUrl,
    };
  }

  const startedAt = Date.now();
  try {
    const res = await callQwenChat({
      messages: [
        { role: 'system', content: 'Reply with JSON {"status":"ok"}.' },
        { role: 'user', content: 'Health check' },
      ],
      expectJson: true,
      temperature: 0,
      maxTokens: 60,
      maxRetries: 0,
      timeoutMs: cfg.qwen.isLocalOllama ? 60000 : 12000,
      fetchImpl,
    });
    return {
      ok: true,
      status: 'healthy',
      configured: true,
      isLocalOllama: cfg.qwen.isLocalOllama,
      model: res.model,
      baseUrl: cfg.qwen.baseUrl,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      configured: true,
      isLocalOllama: cfg.qwen.isLocalOllama,
      model: cfg.qwen.model,
      baseUrl: cfg.qwen.baseUrl,
      latencyMs: Date.now() - startedAt,
      error: sanitizeErrorMessage(err),
    };
  }
}
