import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { getSupabaseConfigInfo } from './config/supabase.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import founderRoutes from './routes/founderRoutes.js';
import businessRoutes from './routes/businessRoutes.js';
import businessesRoutes from './routes/businessesRoutes.js';
import expensesRoutes from './routes/expensesRoutes.js';
import dailyTrackingRoutes from './routes/dailyTrackingRoutes.js';
import mentorRoutes from './routes/mentorRoutes.js';
import distributorRoutes from './routes/distributorRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import complianceRoutes from './routes/complianceRoutes.js';
import navigationRoutes from './routes/navigationRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;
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
  `${process.env.FRONTEND_URL || 'http://localhost:5173'},http://127.0.0.1:5173`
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
    credentials: true,
  })
);
app.use(express.json({ limit: '6mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    supabase: getSupabaseConfigInfo(),
    translation: {
      configured: Boolean(GEMINI_API_KEY),
      model: GEMINI_MODEL,
      supportedLanguages: Object.keys(SUPPORTED_LANGUAGES),
    },
    ai: {
      ok: Boolean(GEMINI_API_KEY),
      anyLlmConfigured: Boolean(GEMINI_API_KEY),
      primaryProvider: GEMINI_MODEL,
    },
  });
});

// Core Supabase REST routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/founder', founderRoutes);
app.use('/api/business-plans', businessRoutes);
app.use('/api/businesses', businessesRoutes);
app.use('/api/expenses', expensesRoutes);
app.use('/api/daily', dailyTrackingRoutes);
app.use('/api/mentors', mentorRoutes);
app.use('/api/mentor-requests', (req, res, next) => {
  req.url = `/requests${req.url === '/' ? '' : req.url}`;
  mentorRoutes(req, res, next);
});
app.use('/api/distributors', distributorRoutes);
app.use('/api/distributor-requests', (req, res, next) => {
  req.url = `/requests${req.url === '/' ? '' : req.url}`;
  distributorRoutes(req, res, next);
});
app.use('/api/ai', aiRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/compliance', complianceRoutes);
app.use('/api/navigation', navigationRoutes);
app.use('/api/payments', paymentRoutes);

// Secure Gemini dynamic UI translation endpoint (preserved)
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;
const translationCache = new Map();

app.post('/api/translate', async (req, res) => {
  try {
    const { texts, targetLanguage } = req.body || {};
    if (!targetLanguage || !SUPPORTED_LANGUAGES[targetLanguage]) {
      return res.status(400).json({ error: 'Unsupported targetLanguage.' });
    }
    const list = Array.isArray(texts) ? texts : typeof texts === 'string' ? [texts] : null;
    if (!list || list.length === 0) {
      return res.status(400).json({ error: 'texts must be a non-empty string or array.' });
    }
    if (targetLanguage === 'en') {
      return res.json({ translations: list, targetLanguage, cachedCount: list.length });
    }
    const results = new Array(list.length);
    const missingIdx = [];
    const missingTexts = [];
    let cachedCount = 0;
    for (let i = 0; i < list.length; i++) {
      const value = String(list[i] || '');
      const key = `${targetLanguage}::${value}`;
      if (!value.trim()) {
        results[i] = value;
        cachedCount++;
      } else if (translationCache.has(key)) {
        results[i] = translationCache.get(key);
        cachedCount++;
      } else {
        missingIdx.push(i);
        missingTexts.push(value);
      }
    }
    if (missingTexts.length === 0) {
      return res.json({ translations: results, targetLanguage, cachedCount });
    }
    if (!ai) {
      return res.status(503).json({ error: 'GEMINI_API_KEY missing in backend/.env.' });
    }
    const prompt = `Translate every string in this JSON array into natural ${SUPPORTED_LANGUAGES[targetLanguage]}. Preserve brand name "Udyora", routes, numbers, and placeholders. Return ONLY a JSON array of exact length ${missingTexts.length}:\n${JSON.stringify(missingTexts)}`;
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: { temperature: 0.2, responseMimeType: 'application/json' },
    });
    const parsed = JSON.parse(
      (response?.text || '').replace(/^```json\s*/i, '').replace(/```$/, '').trim()
    );
    for (let j = 0; j < missingIdx.length; j++) {
      const t = typeof parsed[j] === 'string' && parsed[j].trim() ? parsed[j].trim() : missingTexts[j];
      results[missingIdx[j]] = t;
      translationCache.set(`${targetLanguage}::${missingTexts[j]}`, t);
    }
    return res.json({ translations: results, targetLanguage, cachedCount });
  } catch (err) {
    console.error('[translate] error:', err?.message || err);
    return res.status(502).json({ error: 'Translation failed.' });
  }
});

// Centralized error handler
app.use((err, _req, res, _next) => {
  console.error('[Udyora Backend Error]:', err?.message || err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(
    `[Udyora Backend] Listening on http://127.0.0.1:${PORT} | Supabase: ${getSupabaseConfigInfo().configured} | Gemini: ${Boolean(ai)} (${GEMINI_MODEL})`
  );
});
