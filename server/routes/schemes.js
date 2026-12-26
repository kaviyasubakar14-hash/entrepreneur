import express from 'express';
import { refreshLocalOllamaStatus } from '../config/settings.js';
import { loadSchemesKnowledgeBase, retrieveRelevantSchemes } from '../services/ragService.js';
import { recommendSchemesWithRag } from '../services/schemeRecommendation.js';
import { sendServiceError } from './chat.js';

const router = express.Router();

router.get('/', (_req, res) => {
  const schemes = loadSchemesKnowledgeBase();
  res.json({ ok: true, count: schemes.length, schemes });
});

router.get('/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const topK = Math.min(10, Math.max(1, Number(req.query.topK) || 4));
    const rag = await retrieveRelevantSchemes(q, { topK });
    return res.json({ ok: true, query: q, ...rag });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.post('/recommend', async (req, res) => {
  try {
    await refreshLocalOllamaStatus();
    const { language = 'en', ...payload } = req.body || {};
    const input = payload.payload || payload;
    const result = await recommendSchemesWithRag({ payload: input, language });
    return res.json({ ...result, isPreview: false });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

export default router;
