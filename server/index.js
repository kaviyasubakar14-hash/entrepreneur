import express from 'express';
import cors from 'cors';
import { GoogleGenAI } from '@google/genai';
import { getPublicStatus, getSettings } from './config/settings.js';
import chatRoutes from './routes/chat.js';
import voiceRoutes from './routes/voice.js';
import businessRoutes from './routes/business.js';
import schemeRoutes from './routes/schemes.js';

const settings = getSettings();
const PORT = settings.port;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

const SUPPORTED_LANGUAGES = {
  en: 'English',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
  kn: 'Kannada (ಕನ್ನಡ)',
  hi: 'Hindi (हिन्दी)',
};

const app = express();

const allowedOrigins = (
  process.env.ALLOWED_ORIGINS ||
  'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174'
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  })
);
app.use(express.json({ limit: '2mb' }));

// Existing Google GenAI translation integration (preserved)
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

const translationCache = new Map();
const MAX_CACHE_ENTRIES = 2000;

function cacheKey(targetLang, text) {
  return `${targetLang}::${text}`;
}

function saveToCache(targetLang, sourceText, translatedText) {
  if (translationCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = translationCache.keys().next().value;
    translationCache.delete(oldestKey);
  }
  translationCache.set(cacheKey(targetLang, sourceText), translatedText);
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    configured: Boolean(ai),
    model: GEMINI_MODEL,
    supportedLanguages: Object.keys(SUPPORTED_LANGUAGES),
    cacheSize: translationCache.size,
    ai: getPublicStatus(),
  });
});

/**
 * Existing POST /api/translate endpoint (preserved intact)
 */
app.post('/api/translate', async (req, res) => {
  try {
    const { texts, targetLanguage } = req.body || {};

    if (!targetLanguage || !SUPPORTED_LANGUAGES[targetLanguage]) {
      return res.status(400).json({
        error: 'Unsupported or missing targetLanguage. Use one of: en, ta, te, kn, hi.',
      });
    }

    const inputList = Array.isArray(texts)
      ? texts
      : typeof texts === 'string'
      ? [texts]
      : null;

    if (!inputList || inputList.length === 0) {
      return res.status(400).json({
        error: 'Request must include a non-empty string or array of strings in "texts".',
      });
    }

    if (inputList.length > 100) {
      return res.status(400).json({
        error: 'A maximum of 100 strings can be translated per request.',
      });
    }

    const sanitized = inputList.map((item) =>
      typeof item === 'string' ? item.slice(0, 2000) : ''
    );

    if (targetLanguage === 'en') {
      return res.json({
        translations: sanitized,
        targetLanguage,
        cachedCount: sanitized.length,
      });
    }

    const results = new Array(sanitized.length);
    const missingIndexes = [];
    const missingTexts = [];
    let cachedCount = 0;

    for (let i = 0; i < sanitized.length; i++) {
      const value = sanitized[i];
      if (!value.trim()) {
        results[i] = value;
        cachedCount += 1;
        continue;
      }
      const cached = translationCache.get(cacheKey(targetLanguage, value));
      if (cached !== undefined) {
        results[i] = cached;
        cachedCount += 1;
      } else {
        missingIndexes.push(i);
        missingTexts.push(value);
      }
    }

    if (missingTexts.length === 0) {
      return res.json({
        translations: results,
        targetLanguage,
        cachedCount,
      });
    }

    if (!ai) {
      return res.status(503).json({
        error: 'Translation service is not configured. Missing GEMINI_API_KEY in server/.env.',
      });
    }

    const langName = SUPPORTED_LANGUAGES[targetLanguage];
    const prompt = [
      `You are a professional UI and business translator for Udyora, a platform for first-time entrepreneurs in India.`,
      `Translate every string in the JSON array below into natural, clear, respectful ${langName}.`,
      `Rules:`,
      `- Preserve original meaning, tone, brand name "Udyora", routes (like /founder/*, /ai/*), emails, numbers, and placeholders like {{name}}.`,
      `- Return ONLY a valid JSON array of translated strings in the exact same order and exact same length (${missingTexts.length}).`,
      `- Do not include markdown code fences, explanations, or extra keys.`,
      ``,
      `Input JSON array:`,
      JSON.stringify(missingTexts),
    ].join('\n');

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    });

    const rawText = (response?.text || '').trim();
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();
      parsed = JSON.parse(cleaned);
    }

    if (!Array.isArray(parsed) || parsed.length !== missingTexts.length) {
      throw new Error('Unexpected translation payload returned by Gemini.');
    }

    for (let j = 0; j < missingIndexes.length; j++) {
      const idx = missingIndexes[j];
      const translated =
        typeof parsed[j] === 'string' && parsed[j].trim()
          ? parsed[j].trim()
          : missingTexts[j];
      results[idx] = translated;
      saveToCache(targetLanguage, missingTexts[j], translated);
    }

    return res.json({
      translations: results,
      targetLanguage,
      cachedCount,
    });
  } catch (err) {
    console.error('[Udyora Translate API error]:', err?.message || err);
    return res.status(502).json({
      error: 'Unable to translate content right now. Please try again later.',
    });
  }
});

// Lakshmi AI Assistant Routes (Qwen 2.5 + Sarvam AI + BGE-M3 RAG)
app.use('/api/ai', chatRoutes);
app.use('/api/ai/voice', voiceRoutes);
app.use('/api/ai/business', businessRoutes);
app.use('/api/ai/schemes', schemeRoutes);

app.listen(PORT, '127.0.0.1', () => {
  const status = getPublicStatus();
  console.log(
    `[Udyora Server] Listening on http://127.0.0.1:${PORT} | Primary LLM: ${status.primaryProvider} | Qwen: ${status.providers.qwen.configured} | Sarvam: ${status.providers.sarvam.configured}`
  );
});
