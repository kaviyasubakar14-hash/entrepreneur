import express from 'express';
import { GoogleGenAI } from '@google/genai';

const router = express.Router();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

const ALLOWED_INTENTS = [
  'NAVIGATE',
  'SWITCH_LANGUAGE',
  'GO_BACK',
  'SHOW_CONTEXT',
  'DENY',
  'UNKNOWN',
];

// POST /api/navigation/interpret
// Independent lightweight voice-navigation intent classifier (completely separate from Lakshmi chat).
router.post('/interpret', async (req, res) => {
  try {
    const {
      transcript = '',
      language = 'en',
      role = 'guest',
      businessDomain = '',
      currentPath = '/',
      routesCatalog = [],
    } = req.body || {};

    const cleanTranscript = String(transcript || '').trim();
    if (!cleanTranscript) {
      return res.status(400).json({ error: 'Transcript is required.' });
    }

    if (!ai) {
      return res.status(503).json({
        error: 'LLM navigation fallback unavailable; use client-side NLU.',
        fallbackOnly: true,
      });
    }

    const prompt = [
      'You are the route-intent classifier for Founder\'s Edge (Udyora) Voice Navigation Assistant.',
      'You NEVER converse as a chatbot. You ONLY map a spoken navigation command to an existing route or action.',
      `User role: ${role}. Business domain: ${businessDomain || 'unspecified'}. Current path: ${currentPath}. Active language: ${language}.`,
      `Allowed routes catalog: ${JSON.stringify(routesCatalog)}`,
      'Return ONLY a compact JSON object with keys:',
      '{ "intent": "NAVIGATE|SWITCH_LANGUAGE|GO_BACK|SHOW_CONTEXT|DENY|UNKNOWN", "route": "/exact/path/or/null", "targetLanguage": "en|ta|te|kn|hi|null", "spokenConfirmation": "Short 1-sentence confirmation in active language (or targetLanguage if switching)" }',
      `User voice command: "${cleanTranscript}"`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: { temperature: 0.1, responseMimeType: 'application/json' },
    });

    const raw = (response?.text || '')
      .replace(/^```json\s*/i, '')
      .replace(/```$/, '')
      .trim();
    const parsed = JSON.parse(raw);

    const intent = ALLOWED_INTENTS.includes(parsed?.intent) ? parsed.intent : 'UNKNOWN';
    return res.json({
      intent,
      route: parsed?.route || null,
      targetLanguage: parsed?.targetLanguage || null,
      spokenConfirmation: String(parsed?.spokenConfirmation || '').slice(0, 220),
    });
  } catch (err) {
    console.error('[navigation/interpret] error:', err?.message || err);
    return res.status(502).json({ error: 'Unable to interpret navigation command.' });
  }
});

export default router;
