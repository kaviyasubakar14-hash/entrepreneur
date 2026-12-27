import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { supabaseAdmin } from '../config/supabase.js';
import { extractBearerToken, requireAuth } from '../middleware/authMiddleware.js';
import {
  CLARIFY_LANGUAGE_MESSAGE,
  SUPPORTED_LANGUAGES,
  detectMessageLanguage,
} from '../services/languageService.js';

const router = express.Router();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

// GET /api/ai/status
router.get('/status', (_req, res) => {
  res.json({
    ok: Boolean(ai),
    anyLlmConfigured: Boolean(ai),
    primaryProvider: GEMINI_MODEL,
    secondaryProvider: 'gemini',
    autoLanguageDetection: true,
    providers: {
      gemini: { configured: Boolean(ai), model: GEMINI_MODEL },
      qwen: { configured: Boolean(ai), isLocalOllama: false, model: GEMINI_MODEL },
      sarvam: { configured: false },
    },
    voice: { sttConfigured: false, ttsConfigured: false },
  });
});

// POST /api/ai/chat
// Automatically detects the language of EVERY incoming customer message —
// decoupled from the website UI language dropdown!
router.post('/chat', async (req, res) => {
  try {
    const { message, businessContext = '' } = req.body || {};
    const cleanMessage = String(message || '').trim();

    if (!cleanMessage) {
      return res.status(400).json({ error: 'Message is required.' });
    }

    // 1. Detect language strictly from the customer's latest message
    const detection = await detectMessageLanguage(cleanMessage);
    const detectedLanguage = detection.code;

    // If genuinely unclear, ask the customer which language they prefer
    if (detectedLanguage === 'unknown' || detection.confidence === 'low') {
      return res.json({
        answer: CLARIFY_LANGUAGE_MESSAGE,
        detectedLanguage: 'unknown',
        responseLanguage: 'en',
        language: 'en',
        detectionMethod: detection.method,
        isRomanized: false,
        provider: GEMINI_MODEL,
        isDemo: false,
      });
    }

    if (!ai) {
      return res.status(503).json({
        error: 'AI provider is not configured. Check GEMINI_API_KEY in backend/.env.',
      });
    }

    const langMeta = SUPPORTED_LANGUAGES[detectedLanguage] || SUPPORTED_LANGUAGES.en;
    const responseLanguage = langMeta.code;

    // 2. Enforce exact system instructions for same-language response
    const systemInstruction = [
      `You are Udyora's multilingual business guidance assistant.`,
      ``,
      `Your responsibility is to understand customers and provide useful business guidance in their own language.`,
      ``,
      `Always detect the language of the latest customer message.`,
      `Detected language for THIS message: ${langMeta.name} (${langMeta.nativeName}) [code: ${responseLanguage}]${
        detection.isRomanized ? ' (customer wrote romanized/transliterated text — respond in natural native script)' : ''
      }.`,
      ``,
      `Respond in the same language as the customer's message (${langMeta.name} — ${langMeta.nativeName}).`,
      ``,
      `Support English, Tamil, Telugu, Kannada and Hindi.`,
      ``,
      `Understand regional-language messages written in English letters, including Tanglish and other romanized language inputs.`,
      ``,
      `Use natural, grammatically correct and culturally appropriate language.`,
      ``,
      `Do not automatically switch to English.`,
      ``,
      `Do not mix two languages unnecessarily.`,
      ``,
      `Do not provide bilingual responses unless the customer explicitly requests them.`,
      ``,
      `Keep your business guidance accurate, practical and easy to understand.`,
      `Preserve only proper names (like Udyora, Udyam, MUDRA, FSSAI, GST, PMEGP) and official URLs.`,
      businessContext ? `User business context: ${String(businessContext).slice(0, 600)}` : '',
    ]
      .filter((line) => line !== undefined)
      .join('\n');

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `${systemInstruction}\n\nCustomer message:\n${cleanMessage}`,
      config: {
        temperature: 0.3,
      },
    });

    const answer = (response?.text || '').trim();
    if (!answer) {
      return res.status(502).json({ error: 'AI returned an empty response.' });
    }

    // 3. Persist chat history in Supabase when authenticated
    const token = extractBearerToken(req);
    if (token && supabaseAdmin) {
      const { data: authData } = await supabaseAdmin.auth.getUser(token);
      if (authData?.user?.id) {
        const record = {
          user_id: authData.user.id,
          message: cleanMessage,
          response: answer,
          language: responseLanguage,
          detected_language: detectedLanguage,
          response_language: responseLanguage,
          provider: GEMINI_MODEL,
        };
        const { error: insertErr } = await supabaseAdmin
          .from('ai_chat_history')
          .insert(record);
        // Fallback insert if detected_language / response_language columns not migrated yet
        if (insertErr && insertErr.code === '42703') {
          await supabaseAdmin.from('ai_chat_history').insert({
            user_id: authData.user.id,
            message: cleanMessage,
            response: answer,
            language: responseLanguage,
            provider: GEMINI_MODEL,
          });
        }
      }
    }

    return res.json({
      answer,
      detectedLanguage,
      responseLanguage,
      language: responseLanguage,
      detectionMethod: detection.method,
      isRomanized: detection.isRomanized,
      provider: GEMINI_MODEL,
      isDemo: false,
    });
  } catch (err) {
    console.error('[ai/chat] error:', err?.message || err);
    return res.status(502).json({
      error: 'Unable to generate AI guidance right now. Please try again.',
    });
  }
});

// GET /api/ai/history
router.get('/history', requireAuth, async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('ai_chat_history')
    .select('*')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ history: data || [] });
});

export default router;
