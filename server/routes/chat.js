import express from 'express';
import {
  getPublicStatus,
  getSettings,
  refreshLocalOllamaStatus,
  setActiveProviders,
} from '../config/settings.js';
import {
  buildLakshmiSystemPrompt,
  checkQwenHealth,
  streamOllamaChat,
} from '../services/qwenService.js';
import { detectMessageLanguage, runWithLlmFallback } from '../services/llmRouter.js';
import { formatRagContextForPrompt, retrieveRelevantSchemes } from '../services/ragService.js';
import { validateChatJson } from '../services/schemas.js';
import {
  analyzeBusinessIdea,
  generateActionChecklist,
  generateBusinessPlanAndLoanDraft,
} from '../services/businessAnalysis.js';
import { recommendSchemesWithRag } from '../services/schemeRecommendation.js';

const router = express.Router();

const CHAT_SCHEMA = `{
  "answer": "Practical response in the user's language (Tamil for Tamil/Tanglish, English for English)",
  "tomorrow_actions": ["Practical action 1", "Practical action 2", "Practical action 3"],
  "verification_note": "Short note on what must be confirmed officially (if applicable)"
}`;

export function sendServiceError(res, err) {
  const code = err?.code || 'AI_ERROR';
  const status =
    code === 'MISSING_CREDENTIALS'
      ? 503
      : code === 'TIMEOUT'
      ? 504
      : code === 'JSON_VALIDATION_FAILED'
      ? 502
      : 502;
  return res.status(status).json({
    ok: false,
    code,
    error: err?.message || 'AI request failed.',
    providerErrors: err?.providerErrors || undefined,
  });
}

router.get('/status', async (_req, res) => {
  await refreshLocalOllamaStatus();
  res.json(getPublicStatus());
});

router.get('/qwen/health', async (req, res) => {
  const live = req.query.live === '1' || req.query.live === 'true';
  const health = await checkQwenHealth({ live });
  return res.status(health.ok ? 200 : health.status === 'missing_credentials' ? 503 : 502).json(health);
});

router.post('/config', (req, res) => {
  try {
    const { primaryProvider, secondaryProvider } = req.body || {};
    const updated = setActiveProviders({ primaryProvider, secondaryProvider });
    return res.json(updated);
  } catch (err) {
    return res.status(400).json({ ok: false, error: err?.message || 'Invalid provider configuration.' });
  }
});

function extractTomorrowSection(rawText) {
  const text = String(rawText || '').trim();
  const markerRegex = /\n+(?:#{1,3}\s*|\*\*)(?:What to do tomorrow|நாளை செய்ய வேண்டியவை|రేపు చేయాల్సిన|ನಾಳೆ ಮಾಡಬೇಕಾದ)[^\n]*\n([\s\S]+)$/i;
  const match = text.match(markerRegex);
  if (!match) {
    return { answer: text, tomorrowActions: [] };
  }
  const body = text.slice(0, match.index).trim();
  const items = match[1]
    .split(/\r?\n/)
    .map((l) => l.replace(/^(\d+[.)]|[-*•])\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 3);
  return {
    answer: body || text,
    tomorrowActions: items,
  };
}

async function handleLakshmiChat({ message, language = 'en', history = [] }) {
  await refreshLocalOllamaStatus();
  const effectiveLanguage = detectMessageLanguage(message, language);
  const rag = await retrieveRelevantSchemes(message, { topK: 2 });
  const ragContext = formatRagContextForPrompt(rag.results, effectiveLanguage, { compact: true });

  const sources = rag.results.map((s) => ({
    label: effectiveLanguage === 'ta' && s.scheme_name_ta ? s.scheme_name_ta : s.scheme_name,
    date: s.last_verified,
  }));

  const systemPrompt = buildLakshmiSystemPrompt({
    language: effectiveLanguage,
    taskInstruction:
      'Answer the entrepreneur question completely and directly in your own words using the retrieved information. Explain exact steps, eligibility, benefits, and required documents clearly without pasting raw website URLs or sending the user to external websites. If the question involves product cost, profit, or margin math, perform the exact calculation and show the numbers clearly. Include 3 practical next steps in tomorrow_actions.',
    schemaDescription: CHAT_SCHEMA,
    ragContext,
  });

  const recentHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .filter((m) => m && m.text)
        .map((m) => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: String(m.text).slice(0, 1200),
        }))
    : [];

  const result = await runWithLlmFallback({
    taskType: 'chat',
    messages: [
      { role: 'system', content: systemPrompt },
      ...recentHistory,
      { role: 'user', content: message },
    ],
    expectJson: true,
    validateJson: validateChatJson,
    schemaDescription: CHAT_SCHEMA,
    temperature: 0.3,
  });

  return {
    ok: true,
    isPreview: false,
    detectedLanguage: effectiveLanguage,
    providerUsed: result.providerUsed,
    modelUsed: result.modelUsed,
    repairedJson: result.repairedJson,
    fallbackUsed: result.fallbackUsed,
    fallbackReason: result.fallbackReason,
    retrievalMethod: rag.retrievalMethod,
    data: {
      answer: result.data.answer,
      tomorrowActions: result.data.tomorrow_actions,
      verificationNote: result.data.verification_note,
      sources,
    },
  };
}

router.post('/chat', async (req, res) => {
  try {
    const { message, language = 'en', history = [] } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ ok: false, error: 'Message is required.' });
    }
    const output = await handleLakshmiChat({
      message: String(message).trim(),
      language,
      history,
    });
    return res.json(output);
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.post('/chat/stream', async (req, res) => {
  const { message, language = 'en', history = [] } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ ok: false, error: 'Message is required.' });
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event, payload) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  });

  try {
    await refreshLocalOllamaStatus();
    const cfg = getSettings();
    const cleanMsg = String(message).trim();
    const effectiveLanguage = detectMessageLanguage(cleanMsg, language);
    const rag = await retrieveRelevantSchemes(cleanMsg, { topK: 2 });
    const ragContext = formatRagContextForPrompt(rag.results, effectiveLanguage, { compact: true });
    const sources = rag.results.map((s) => ({
      label: effectiveLanguage === 'ta' && s.scheme_name_ta ? s.scheme_name_ta : s.scheme_name,
      date: s.last_verified,
    }));

    const tomorrowHeading =
      effectiveLanguage === 'ta'
        ? '### நாளை செய்ய வேண்டியவை'
        : '### What to do tomorrow';

    if (cfg.primaryProvider === 'qwen' && cfg.qwen.isLocalOllama) {
      const systemPrompt = buildLakshmiSystemPrompt({
        language: effectiveLanguage,
        taskInstruction: `Give a clear, structured, ChatGPT-quality practical answer directly in your own words (~220-320 words total across 3 brief ### sections) with bullet points and realistic [Estimate] INR numbers. Write math in clean plain text (e.g., Profit = ₹40 - ₹25 = ₹15, Margin = 60%) — NEVER use LaTeX $$ syntax. Stay concise and never cut off mid-sentence. Do NOT output JSON or raw website URLs. Always finish at the very end with:\n${tomorrowHeading}\nfollowed by 3 short numbered practical actions.`,
        ragContext,
      });

      const recentHistory = Array.isArray(history)
        ? history
            .slice(-4)
            .filter((m) => m && m.text)
            .map((m) => ({
              role: m.role === 'user' ? 'user' : 'assistant',
              content: String(m.text).slice(0, 700),
            }))
        : [];

      const streamed = await streamOllamaChat({
        messages: [
          { role: 'system', content: systemPrompt },
          ...recentHistory,
          { role: 'user', content: cleanMsg },
        ],
        temperature: 0.3,
        maxTokens: effectiveLanguage === 'en' ? 650 : 750,
        signal: controller.signal,
        onToken: (delta) => {
          sendEvent('token', { delta });
        },
      });

      const parsed = extractTomorrowSection(streamed.rawText);
      sendEvent('done', {
        ok: true,
        isPreview: false,
        detectedLanguage: effectiveLanguage,
        providerUsed: streamed.provider,
        modelUsed: streamed.model,
        fallbackUsed: false,
        retrievalMethod: rag.retrievalMethod,
        data: {
          answer: parsed.answer,
          tomorrowActions: parsed.tomorrowActions,
          verificationNote: '',
          sources,
        },
      });
      return res.end();
    }

    const output = await handleLakshmiChat({
      message: cleanMsg,
      language,
      history,
    });
    sendEvent('done', output);
    return res.end();
  } catch (err) {
    if (err?.name !== 'AbortError') {
      sendEvent('error', { ok: false, error: err?.message || 'Streaming failed.' });
    }
    return res.end();
  }
});

router.post('/generate', async (req, res) => {
  try {
    const { task = 'chat', language = 'en', payload = {}, history = [] } = req.body || {};

    if (task === 'idea-analysis') {
      const result = await analyzeBusinessIdea({ payload, language });
      return res.json({ ok: true, mode: 'live', ...result });
    }
    if (task === 'business-plan') {
      const result = await generateBusinessPlanAndLoanDraft({ payload, language });
      return res.json({ ok: true, mode: 'live', ...result });
    }
    if (task === 'checklist') {
      const result = await generateActionChecklist({ payload, language });
      return res.json({ ok: true, mode: 'live', ...result });
    }
    if (task === 'scheme-recommend') {
      const result = await recommendSchemesWithRag({ payload, language });
      return res.json({ ok: true, mode: 'live', ...result });
    }

    const question =
      task === 'compliance-guidance'
        ? `${payload?.topic || 'Compliance & Schemes'} (${payload?.context || ''}): ${payload?.question || ''}`
        : payload?.message || '';
    if (!String(question).trim()) {
      return res.status(400).json({ ok: false, error: 'Prompt message is required.' });
    }
    const chatOut = await handleLakshmiChat({
      message: String(question).trim(),
      language,
      history,
    });
    return res.json({ mode: 'live', ...chatOut });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

export default router;
