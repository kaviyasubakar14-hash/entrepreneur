import express from 'express';
import { refreshLocalOllamaStatus } from '../config/settings.js';
import {
  analyzeBusinessIdea,
  generateActionChecklist,
  generateBusinessPlanAndLoanDraft,
} from '../services/businessAnalysis.js';
import { sendServiceError } from './chat.js';

const router = express.Router();

router.post('/analyze', async (req, res) => {
  try {
    await refreshLocalOllamaStatus();
    const { language = 'en', ...payload } = req.body || {};
    const input = payload.payload || payload;
    if (!input?.idea || !String(input.idea).trim()) {
      return res.status(400).json({ ok: false, error: 'Business idea is required.' });
    }
    const result = await analyzeBusinessIdea({ payload: input, language });
    return res.json({ ...result, isPreview: false });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.post('/plan', async (req, res) => {
  try {
    await refreshLocalOllamaStatus();
    const { language = 'en', ...payload } = req.body || {};
    const input = payload.payload || payload;
    if (!input?.idea || !String(input.idea).trim()) {
      return res.status(400).json({ ok: false, error: 'Business idea is required.' });
    }
    const result = await generateBusinessPlanAndLoanDraft({ payload: input, language });
    return res.json({ ...result, isPreview: false });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.post('/checklist', async (req, res) => {
  try {
    await refreshLocalOllamaStatus();
    const { language = 'en', ...payload } = req.body || {};
    const input = payload.payload || payload;
    if (!input?.idea && !input?.businessType) {
      return res.status(400).json({
        ok: false,
        error: 'Provide a business idea or businessType to generate a checklist.',
      });
    }
    const result = await generateActionChecklist({ payload: input, language });
    return res.json({ ...result, isPreview: false });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

export default router;
