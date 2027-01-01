import '../config/env.js';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { getActiveConfirmedBusiness } from './businessesRoutes.js';
import {
  buildFounderBusinessContext,
  formatContextForAiPrompt,
  loadVerifiedSchemes,
  matchVerifiedSchemes,
} from '../services/businessIntelligenceService.js';
import {
  CLARIFY_LANGUAGE_MESSAGE,
  SUPPORTED_LANGUAGES,
  detectMessageLanguage,
} from '../services/languageService.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseJsonResponse(text) {
  const cleaned = String(text || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/, '')
    .trim();
  return JSON.parse(cleaned);
}

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

function formatAiErrorResponse(res, err, fallbackMessage) {
  const msg = String(err?.message || err || '');
  const status = Number(err?.status || err?.code) || 0;
  if (status === 429 || /rate limit|quota|resource_exhausted|429/i.test(msg)) {
    return res.status(429).json({
      error: 'AI guidance service is temporarily busy (rate limit reached). Please wait a moment and try again.',
      code: 'AI_RATE_LIMITED',
    });
  }
  if (status === 401 || status === 403 || /api[_ ]key|unauthorized|permission_denied/i.test(msg)) {
    return res.status(503).json({
      error: 'AI service authentication failed on the server. Please verify GEMINI_API_KEY in backend/.env.',
      code: 'AI_AUTH_FAILED',
    });
  }
  return res.status(502).json({
    error: fallbackMessage || 'AI service is temporarily unavailable. Please try again shortly.',
    code: 'AI_UNAVAILABLE',
  });
}

function editDistanceWithinTwo(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 2) return false;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp = Array.from({ length: rows }, () => new Array(cols).fill(0));
  for (let i = 0; i < rows; i++) dp[i][0] = i;
  for (let j = 0; j < cols; j++) dp[0][j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[rows - 1][cols - 1] <= 2;
}

// GET /api/ai/status (AI Guidance uses only the Gemini API)
router.get('/status', (_req, res) => {
  res.json({
    ok: Boolean(ai),
    anyLlmConfigured: Boolean(ai),
    primaryProvider: 'gemini',
    secondaryProvider: 'gemini',
    model: GEMINI_MODEL,
    autoLanguageDetection: true,
    providers: {
      gemini: { configured: Boolean(ai), model: GEMINI_MODEL },
    },
    voice: { sttConfigured: false, ttsConfigured: false, mode: 'browser' },
  });
});

function isUuid(val) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val || ''));
}

function buildThreadTitle(text = '') {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) return 'New conversation';
  return clean.length > 44 ? `${clean.slice(0, 44)}...` : clean;
}

function groupRowsIntoConversations(rows = []) {
  const map = new Map();
  // Sort ascending so messages inside each conversation are chronological
  const sorted = [...rows].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  for (const row of sorted) {
    const convId = row.conversation_id || row.id;
    if (!map.has(convId)) {
      map.set(convId, {
        id: convId,
        conversation_id: convId,
        user_id: row.user_id,
        business_id: row.business_id || null,
        title: row.conversation_title || buildThreadTitle(row.message),
        language: row.response_language || row.language || 'en',
        createdAt: row.created_at,
        updatedAt: row.created_at,
        messages: [],
      });
    }
    const conv = map.get(convId);
    conv.updatedAt = row.created_at;
    conv.messages.push(
      {
        id: `${row.id}-u`,
        messageId: row.id,
        role: 'user',
        text: row.message,
        detectedLanguage: row.detected_language || row.language || 'en',
        timestamp: row.created_at,
      },
      {
        id: `${row.id}-a`,
        messageId: row.id,
        role: 'assistant',
        text: row.response,
        detectedLanguage: row.response_language || row.language || 'en',
        providerUsed: row.provider || GEMINI_MODEL,
        modelUsed: row.provider || GEMINI_MODEL,
        timestamp: row.created_at,
      }
    );
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

// POST /api/ai/chat — STRICTLY AUTHENTICATED & USER-ISOLATED
// Never trusts user_id from frontend; always uses req.user.id from verified Supabase JWT.
router.post('/chat', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { message, businessContext = '', conversationId: requestedConvId = '' } = req.body || {};
    const cleanMessage = String(message || '').trim();

    if (!cleanMessage) {
      return res.status(400).json({ error: 'Message is required.' });
    }

    // Ownership guard: if caller supplied a conversationId, verify it isn't owned by another user!
    let activeConversationId = isUuid(requestedConvId) ? String(requestedConvId) : crypto.randomUUID();
    let existingTitle = '';

    if (isUuid(requestedConvId) && supabaseAdmin) {
      const { data: existingConv, error: convErr } = await supabaseAdmin
        .from('ai_chat_history')
        .select('user_id, conversation_title')
        .eq('conversation_id', activeConversationId)
        .limit(1)
        .maybeSingle();

      if (convErr && (convErr.code === '42703' || convErr.code === 'PGRST204')) {
        const { data: legacyConv } = await supabaseAdmin
          .from('ai_chat_history')
          .select('user_id')
          .eq('id', activeConversationId)
          .maybeSingle();
        if (legacyConv && legacyConv.user_id !== userId) {
          return res.status(403).json({
            error: 'Access denied. You do not own this conversation.',
            errorCode: 'forbiddenConversation',
          });
        }
      } else if (!convErr && existingConv) {
        if (existingConv.user_id !== userId) {
          return res.status(403).json({
            error: 'Access denied. You do not own this conversation.',
            errorCode: 'forbiddenConversation',
          });
        }
        existingTitle = existingConv.conversation_title || '';
      }
    }

    // 1. Detect language strictly from the customer's latest message
    const detection = await detectMessageLanguage(cleanMessage);
    const detectedLanguage = detection.code;

    // If genuinely unclear, ask the customer which language they prefer
    if (detectedLanguage === 'unknown' || detection.confidence === 'low') {
      return res.json({
        answer: CLARIFY_LANGUAGE_MESSAGE,
        conversationId: activeConversationId,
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
        error: 'AI guidance is currently unavailable because GEMINI_API_KEY is not configured on the backend server.',
        code: 'AI_NOT_CONFIGURED',
      });
    }

    const langMeta = SUPPORTED_LANGUAGES[detectedLanguage] || SUPPORTED_LANGUAGES.en;
    const responseLanguage = langMeta.code;

    // Retrieve ONLY this authenticated user's real business intelligence context & recent thread turns
    let bizCtx = null;
    let recentHistoryText = '';
    if (supabaseAdmin) {
      bizCtx = await buildFounderBusinessContext(userId, req.profile).catch(() => null);
      if (existingTitle) {
        const { data: prevRows } = await supabaseAdmin
          .from('ai_chat_history')
          .select('message, response, created_at')
          .eq('user_id', userId)
          .eq('conversation_id', activeConversationId)
          .order('created_at', { ascending: false })
          .limit(5);
        if (Array.isArray(prevRows) && prevRows.length > 0) {
          recentHistoryText = prevRows
            .reverse()
            .map((r) => `Founder: ${String(r.message || '').slice(0, 300)}\nCo-Founder: ${String(r.response || '').slice(0, 400)}`)
            .join('\n\n');
        }
      }
    }

    const activeBiz = bizCtx?.business
      ? { business_id: bizCtx.business.id, business_name: bizCtx.business.name, category: bizCtx.business.category }
      : await getActiveConfirmedBusiness(userId).catch(() => null);

    const groundedBizContext = [
      bizCtx ? formatContextForAiPrompt(bizCtx) : '',
      businessContext ? `Additional context provided by founder: ${String(businessContext).slice(0, 400)}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    // 2. Enforce exact system instructions for same-language response, grounded facts & decision support
    const systemInstruction = [
      `You are HexaHive (Udyora)'s intelligent AI Co-Founder and multilingual business companion for entrepreneurs.`,
      ``,
      `Your responsibility is to understand the founder's real business context and provide practical, honest, actionable guidance in their own language.`,
      ``,
      `Always detect the language of the latest customer message.`,
      `Detected language for THIS message: ${langMeta.name} (${langMeta.nativeName}) [code: ${responseLanguage}]${
        detection.isRomanized ? ' (customer wrote romanized/transliterated text — respond in natural native script)' : ''
      }.`,
      ``,
      `Understand natural language effortlessly, including spelling mistakes, phonetic typos, SMS shorthand, colloquial expressions, and regional dialect variations across Tamil/Tanglish, Telugu/Tenglish, Kannada/Kanglish, Hindi/Hinglish, and English without criticizing typos.`,
      `Respond in the same language as the customer's message (${langMeta.name} — ${langMeta.nativeName}).`,
      `Support English, Tamil, Telugu, Kannada and Hindi. Do not automatically switch to English or mix languages unnecessarily.`,
      ``,
      `CORE OPERATING RULES:`,
      `- Use the verified business context below directly; DO NOT ask the founder to repeat information already shown there.`,
      `- Never invent financial statistics, sales, expenses, profit figures, government schemes, deadlines, or licence rules.`,
      `- Quote exact verified figures from the DB context below. Label any AI projections or rough assumptions clearly as [Estimate].`,
      `- For business decisions (pricing, expansion, hiring, cost cutting), structure your answer clearly: Situation, Options with pros/cons, Financial/operational implications, Risks, Recommended approach, and Next steps.`,
      `- For compliance, tax, or funding topics, remind the founder to verify final eligibility on official portals or with a CA — never guarantee loan/subsidy approval.`,
      `- Never claim you performed an action (created a task, booked a mentor, modified stock) — instead suggest what the founder can confirm or do next in the platform.`,
      `- Preserve proper names (Udyora, HexaHive, Udyam, MUDRA, FSSAI, GST, PMEGP, NEEDS, UYEGP) and official URLs.`,
      groundedBizContext ? `\n--- VERIFIED FOUNDER BUSINESS CONTEXT (PRIVATE TO THIS USER) ---\n${groundedBizContext}\n--- END CONTEXT ---` : '',
      recentHistoryText ? `\n--- RECENT CONVERSATION HISTORY ---\n${recentHistoryText}\n--- END HISTORY ---` : '',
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

    // 3. Persist strictly under authenticated userId in Supabase
    let savedRowId = null;
    if (supabaseAdmin) {
      const title = existingTitle || buildThreadTitle(cleanMessage);
      const fullRecord = {
        user_id: userId,
        conversation_id: activeConversationId,
        conversation_title: title,
        business_id: activeBiz?.business_id || null,
        message: cleanMessage,
        response: answer,
        language: responseLanguage,
        detected_language: detectedLanguage,
        response_language: responseLanguage,
        provider: GEMINI_MODEL,
      };

      let insertRes = await supabaseAdmin
        .from('ai_chat_history')
        .insert(fullRecord)
        .select('id, conversation_id, created_at')
        .single();

      // Graceful fallback if conversation_id / business_id migration hasn't been executed yet
      if (insertRes.error && (insertRes.error.code === '42703' || insertRes.error.code === 'PGRST204')) {
        insertRes = await supabaseAdmin
          .from('ai_chat_history')
          .insert({
            user_id: userId,
            message: cleanMessage,
            response: answer,
            language: responseLanguage,
            detected_language: detectedLanguage,
            response_language: responseLanguage,
            provider: GEMINI_MODEL,
          })
          .select('id, created_at')
          .single();
        if (insertRes.data?.id) {
          activeConversationId = insertRes.data.id;
        }
      }

      if (insertRes.error) {
        console.error('[ai/chat] Supabase insert failed:', insertRes.error.code, insertRes.error.message);
      }

      if (insertRes.data?.id) {
        savedRowId = insertRes.data.id;
      }
    }

    // Build safe, confirmation-gated next-step action suggestions grounded in real context
    const suggestedActions = [];
    if (bizCtx?.inventory?.lowStockCount > 0 && /stock|inventory|reorder|buy|restock/i.test(cleanMessage)) {
      suggestedActions.push({
        type: 'create_task_reminder',
        label: `Save restock reminder (${bizCtx.inventory.lowStockCount} low-stock item${bizCtx.inventory.lowStockCount > 1 ? 's' : ''})`,
        payload: {
          title: 'Restock Low-Inventory Products',
          message: `Review and reorder: ${bizCtx.inventory.lowStockItems.slice(0, 3).map((i) => `${i.product_name} (${i.quantity} left)`).join(', ')}.`,
        },
        route: '/founder-hub/inventory',
      });
    }
    if (bizCtx?.compliance?.pendingMandatoryCount > 0 && /licen|gst|fssai|udyam|compliance|register|permit/i.test(cleanMessage)) {
      suggestedActions.push({
        type: 'navigate',
        label: 'Open Compliance Centre',
        route: '/founder-hub/compliance',
      });
    }
    if (/mentor|expert|advisor|coach|consult/i.test(cleanMessage)) {
      suggestedActions.push({
        type: 'navigate',
        label: 'Explore Matching Mentors',
        route: '/mentor/discover',
      });
    }
    if (/distribut|wholesal|retailer|channel|supply/i.test(cleanMessage)) {
      suggestedActions.push({
        type: 'navigate',
        label: 'Explore Matching Distributors',
        route: '/distributor/discover',
      });
    }
    if (/scheme|loan|fund|subsid|mudra|pmegp|needs|uyegp/i.test(cleanMessage)) {
      suggestedActions.push({
        type: 'navigate',
        label: 'Explore Verified Schemes',
        route: '/ai/funding',
      });
    }

    return res.json({
      answer,
      messageId: savedRowId,
      conversationId: activeConversationId,
      conversationTitle: existingTitle || buildThreadTitle(cleanMessage),
      detectedLanguage,
      responseLanguage,
      language: responseLanguage,
      detectionMethod: detection.method,
      isRomanized: detection.isRomanized,
      provider: GEMINI_MODEL,
      isDemo: false,
      contextUsed: Boolean(bizCtx?.business),
      suggestedActions: suggestedActions.slice(0, 3),
    });
  } catch (err) {
    console.error('[ai/chat] error:', err?.message || err);
    return formatAiErrorResponse(
      res,
      err,
      'Unable to generate AI guidance right now. Please try again shortly.'
    );
  }
});

// GET /api/ai/conversations — strictly returns ONLY the authenticated user's conversations
router.get('/conversations', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { data, error } = await supabaseAdmin
      .from('ai_chat_history')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .limit(200);

    if (error) return res.status(400).json({ error: error.message });
    const conversations = groupRowsIntoConversations(data || []);
    return res.json({ conversations });
  } catch (err) {
    console.error('[ai/conversations GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load conversations.' });
  }
});

// GET /api/ai/conversations/:conversationId — strict ownership check
router.get('/conversations/:conversationId', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const convId = req.params.conversationId;
    if (!isUuid(convId)) {
      return res.status(400).json({ error: 'Invalid conversation ID.' });
    }

    // Check if the conversation exists at all to return 403 when owned by another user
    const { data: anyRow, error: checkErr } = await supabaseAdmin
      .from('ai_chat_history')
      .select('user_id')
      .eq('conversation_id', convId)
      .limit(1)
      .maybeSingle();

    if (checkErr && (checkErr.code === '42703' || checkErr.code === 'PGRST204')) {
      const { data: legacyRow } = await supabaseAdmin
        .from('ai_chat_history')
        .select('*')
        .eq('id', convId)
        .maybeSingle();
      if (!legacyRow) return res.status(404).json({ error: 'Conversation not found.' });
      if (legacyRow.user_id !== userId) {
        return res.status(403).json({ error: 'Access denied. You do not own this conversation.' });
      }
      return res.json({ conversation: groupRowsIntoConversations([legacyRow])[0] });
    }

    if (!anyRow) return res.status(404).json({ error: 'Conversation not found.' });
    if (anyRow.user_id !== userId) {
      return res.status(403).json({ error: 'Access denied. You do not own this conversation.' });
    }

    const { data, error } = await supabaseAdmin
      .from('ai_chat_history')
      .select('*')
      .eq('user_id', userId)
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true });

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ conversation: groupRowsIntoConversations(data || [])[0] || null });
  } catch (err) {
    console.error('[ai/conversations/:id GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load conversation.' });
  }
});

// DELETE /api/ai/conversations/:conversationId — strict ownership check
router.delete('/conversations/:conversationId', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const convId = req.params.conversationId;
    if (!isUuid(convId)) {
      return res.status(400).json({ error: 'Invalid conversation ID.' });
    }

    const { data: anyRow, error: checkErr } = await supabaseAdmin
      .from('ai_chat_history')
      .select('user_id')
      .eq('conversation_id', convId)
      .limit(1)
      .maybeSingle();

    if (checkErr && (checkErr.code === '42703' || checkErr.code === 'PGRST204')) {
      const { data: legacyRow } = await supabaseAdmin
        .from('ai_chat_history')
        .select('user_id')
        .eq('id', convId)
        .maybeSingle();
      if (!legacyRow) return res.status(404).json({ error: 'Conversation not found.' });
      if (legacyRow.user_id !== userId) {
        return res.status(403).json({ error: 'Access denied. You do not own this conversation.' });
      }
      await supabaseAdmin.from('ai_chat_history').delete().eq('id', convId).eq('user_id', userId);
      return res.json({ ok: true });
    }

    if (!anyRow) return res.status(404).json({ error: 'Conversation not found.' });
    if (anyRow.user_id !== userId) {
      return res.status(403).json({ error: 'Access denied. You do not own this conversation.' });
    }

    const { error } = await supabaseAdmin
      .from('ai_chat_history')
      .delete()
      .eq('user_id', userId)
      .eq('conversation_id', convId);

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[ai/conversations/:id DELETE] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to delete conversation.' });
  }
});

// DELETE /api/ai/conversations — clears ONLY the authenticated user's conversations
router.delete('/conversations', requireAuth, async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('ai_chat_history')
      .delete()
      .eq('user_id', req.user.id);

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[ai/conversations DELETE ALL] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to clear conversations.' });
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

// POST /api/ai/business/analyze
// Validates and evaluates a founder's business idea using Gemini without activating/saving it.
router.post('/business/analyze', requireAuth, requireRole('founder', 'admin'), async (req, res) => {
  try {
    const { language = 'en', payload = {} } = req.body || {};
    const {
      idea = '',
      category = '',
      targetCustomers = '',
      location = '',
      budget = '',
      stage = 'Idea Only',
    } = payload || {};

    if (!String(idea || '').trim() || !String(location || '').trim()) {
      return res.status(400).json({
        error: 'Please enter at least your business idea and location.',
      });
    }

    if (!ai) {
      return res.status(503).json({
        error: 'AI guidance is currently unavailable because GEMINI_API_KEY is not configured on the backend server.',
        code: 'AI_NOT_CONFIGURED',
      });
    }

    const langMeta = SUPPORTED_LANGUAGES[language] || SUPPORTED_LANGUAGES.en;
    const prompt = [
      `You are Udyora's senior small-business analyst helping a first-time Indian entrepreneur validate a business idea.`,
      `Understand colloquial descriptions, spelling mistakes, phonetic regional terms (Tanglish/Hinglish/Tenglish/Kanglish), and informal wording accurately.`,
      `Respond ONLY with valid JSON (no markdown fences) written in ${langMeta.name} (${langMeta.nativeName}) while keeping numeric fields as plain numbers.`,
      ``,
      `Founder input:`,
      `- Idea: ${String(idea).trim()}`,
      `- Category: ${String(category).trim()}`,
      `- Target customers: ${String(targetCustomers || 'Local households & small shops').trim()}`,
      `- Location: ${String(location).trim()}`,
      `- Budget: ${String(budget || 'Not specified').trim()}`,
      `- Stage: ${String(stage || 'Idea Only').trim()}`,
      ``,
      `Return JSON with EXACTLY these keys:`,
      `{`,
      `  "verdict": "Go | Fix First | Rethink (be honest — do NOT blindly approve unrealistic ideas)",`,
      `  "verdict_summary": "concise honest reason for the verdict and biggest viability factor",`,
      `  "business_name": "concise memorable brand name",`,
      `  "idea_summary": "2-3 sentence clear summary of the business and value proposition",`,
      `  "category": "clean business category string",`,
      `  "target_market": "concise target market statement",`,
      `  "business_model": "how the business generates revenue (e.g., B2C direct + local retail supply)",`,
      `  "estimated_investment": 50000,`,
      `  "cost_per_product": 45,`,
      `  "selling_price": 80,`,
      `  "profit_per_product": 35,`,
      `  "profit_margin": 44,`,
      `  "operating_expenses_note": "estimated monthly fixed & variable operating expenses [Estimate]",`,
      `  "break_even_estimate": "practical monthly break-even estimate sentence [Estimate]",`,
      `  "target_customers": ["segment 1", "segment 2", "segment 3"],`,
      `  "potential_demand": "local demand assessment clearly separating observation vs assumption",`,
      `  "competitor_research": "key competitors and differentiation",`,
      `  "growth_opportunities": ["opportunity 1", "opportunity 2"],`,
      `  "risks": ["risk 1", "risk 2", "risk 3"],`,
      `  "recommendations": ["improvement 1", "improvement 2", "improvement 3"],`,
      `  "verified_inputs": ["facts directly supplied by the founder"],`,
      `  "assumptions_note": "clear distinction between founder inputs, assumptions, and AI-generated [Estimate] figures",`,
      `  "tomorrow_actions": ["step 1", "step 2", "step 3"]`,
      `}`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        temperature: 0.3,
        responseMimeType: 'application/json',
      },
    });

    const rawText = String(response?.text || '')
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/, '')
      .trim();

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return res.status(502).json({
        error: 'AI returned malformed analysis output. Please try again.',
      });
    }

    const estInv = Math.max(0, Number(parsed.estimated_investment) || 0);
    const costPerUnit = Math.max(0, Number(parsed.cost_per_product) || 0);
    const sellingPrice = Math.max(0, Number(parsed.selling_price) || 0);
    const profitPerUnit = Number.isFinite(Number(parsed.profit_per_product))
      ? Number(parsed.profit_per_product)
      : sellingPrice - costPerUnit;
    const profitMargin = Number.isFinite(Number(parsed.profit_margin))
      ? Math.round(Number(parsed.profit_margin))
      : sellingPrice > 0
      ? Math.round((profitPerUnit / sellingPrice) * 100)
      : 0;

    return res.json({
      providerUsed: 'gemini',
      modelUsed: GEMINI_MODEL,
      fallbackUsed: false,
      data: {
        ...parsed,
        verdict: ['Go', 'Fix First', 'Rethink'].includes(parsed.verdict) ? parsed.verdict : 'Fix First',
        verdict_summary: String(parsed.verdict_summary || '').trim(),
        operating_expenses_note: String(parsed.operating_expenses_note || '').trim(),
        business_name: String(parsed.business_name || String(idea).trim().slice(0, 60)).trim(),
        idea_summary: String(parsed.idea_summary || String(idea).trim()).trim(),
        category: String(parsed.category || category || 'Other').trim(),
        target_market: String(parsed.target_market || targetCustomers || '').trim(),
        business_model: String(parsed.business_model || '').trim(),
        estimated_investment: estInv,
        cost_per_product: costPerUnit,
        selling_price: sellingPrice,
        profit_per_product: profitPerUnit,
        profit_margin: profitMargin,
        target_customers: Array.isArray(parsed.target_customers) ? parsed.target_customers : [],
        growth_opportunities: Array.isArray(parsed.growth_opportunities) ? parsed.growth_opportunities : [],
        verified_inputs: Array.isArray(parsed.verified_inputs) ? parsed.verified_inputs : [],
        risks: Array.isArray(parsed.risks) ? parsed.risks : [],
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
        tomorrow_actions: Array.isArray(parsed.tomorrow_actions) ? parsed.tomorrow_actions : [],
      },
    });
  } catch (err) {
    console.error('[ai/business/analyze] error:', err?.message || err);
    return formatAiErrorResponse(
      res,
      err,
      'Unable to analyze business idea right now. Please try again.'
    );
  }
});

// POST /api/ai/config (AI Guidance uses only the Gemini API)
router.post('/config', requireAuth, (req, res) => {
  const requested = String(req.body?.primaryProvider || 'gemini').trim().toLowerCase();
  if (requested !== 'gemini') {
    return res.status(400).json({
      ok: false,
      error: 'AI Guidance is configured to use only the Gemini API. Add GEMINI_API_KEY in backend/.env.',
      code: 'GEMINI_ONLY',
    });
  }
  res.json({
    ok: Boolean(ai),
    anyLlmConfigured: Boolean(ai),
    primaryProvider: 'gemini',
    secondaryProvider: 'gemini',
    model: GEMINI_MODEL,
    autoLanguageDetection: true,
    providers: {
      gemini: { configured: Boolean(ai), model: GEMINI_MODEL },
    },
    voice: { sttConfigured: false, ttsConfigured: false, mode: 'browser' },
  });
});

// POST /api/ai/business/plan
router.post('/business/plan', requireAuth, requireRole('founder', 'admin'), async (req, res) => {
  try {
    const { language = 'en', payload = {} } = req.body || {};
    const {
      businessName = '',
      idea = '',
      category = '',
      location = '',
      targetCustomers = '',
      budget = '',
      offerings = '',
      pricingModel = '',
    } = payload || {};

    if (!String(idea || '').trim()) {
      return res.status(400).json({ error: 'Please describe your business idea to generate a plan.' });
    }
    if (!ai) {
      return res.status(503).json({
        error: 'AI guidance is currently unavailable because GEMINI_API_KEY is not configured on the backend server.',
        code: 'AI_NOT_CONFIGURED',
      });
    }

    const langMeta = SUPPORTED_LANGUAGES[language] || SUPPORTED_LANGUAGES.en;
    const prompt = [
      `You are Udyora's small-business advisor helping a first-time Indian entrepreneur prepare a one-page business plan and bank loan application draft (MUDRA / PMEGP / NEEDS / UYEGP).`,
      `Understand colloquial inputs, spelling mistakes, and regional transliterated phrasing accurately.`,
      `Respond ONLY with valid JSON (no markdown fences) written in natural ${langMeta.name} (${langMeta.nativeName}).`,
      ``,
      `Inputs:`,
      `- Business / Brand Name: ${String(businessName || 'New Venture').trim()}`,
      `- Core Idea: ${String(idea).trim()}`,
      `- Category: ${String(category || 'Small Business').trim()}`,
      `- Location: ${String(location || 'India').trim()}`,
      `- Target Market: ${String(targetCustomers || 'Local customers').trim()}`,
      `- Starting Budget: ${String(budget || 'Not specified').trim()}`,
      `- Products & Pricing Notes: ${String(pricingModel || offerings || 'Not specified').trim()}`,
      ``,
      `Return JSON with EXACTLY these keys:`,
      `{`,
      `  "title": "concise title including business name",`,
      `  "executive_summary": "sharp 2-3 sentence executive summary",`,
      `  "business_overview": "clear overview paragraph",`,
      `  "products_and_services": "offerings, packs, and pricing summary",`,
      `  "target_market": "target segments and demand note",`,
      `  "competitor_analysis": "direct and indirect alternatives and competitive advantage",`,
      `  "marketing_approach": "practical local & digital customer acquisition plan",`,
      `  "operational_requirements": "equipment, suppliers, staff, licences & daily operations",`,
      `  "investment_plan": "estimated startup project cost breakdown in INR [Estimate]",`,
      `  "estimated_expenses": "estimated monthly operating expenses in INR [Estimate]",`,
      `  "revenue_assumptions": "realistic monthly sales & margin assumptions in INR [Estimate]",`,
      `  "risk_analysis": "top practical risks and concrete mitigations",`,
      `  "growth_strategy": "6 to 12 month growth roadmap",`,
      `  "implementation_roadmap": "30-day, 60-day, and 90-day implementation milestones",`,
      `  "loan_application_draft": "ready-to-use bank loan application summary paragraph with purpose, project cost, own contribution, and suitable scheme note (never guarantee approval)",`,
      `  "assumptions_note": "brief note clarifying estimates vs verified local quotes",`,
      `  "tomorrow_actions": ["action 1", "action 2", "action 3"]`,
      `}`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: { temperature: 0.3, responseMimeType: 'application/json' },
    });

    const parsed = parseJsonResponse(response?.text);
    return res.json({
      providerUsed: 'gemini',
      modelUsed: GEMINI_MODEL,
      fallbackUsed: false,
      data: {
        ...parsed,
        tomorrow_actions: Array.isArray(parsed.tomorrow_actions) ? parsed.tomorrow_actions : [],
      },
    });
  } catch (err) {
    console.error('[ai/business/plan] error:', err?.message || err);
    return formatAiErrorResponse(res, err, 'Unable to generate business plan right now. Please try again.');
  }
});

// POST /api/ai/business/checklist
router.post('/business/checklist', requireAuth, requireRole('founder', 'admin'), async (req, res) => {
  try {
    const { language = 'en', payload = {} } = req.body || {};
    const { businessName = '', idea = '', category = '', location = '' } = payload || {};
    if (!String(idea || '').trim() && !String(category || '').trim()) {
      return res.status(400).json({ error: 'Enter your business idea first to generate an action checklist.' });
    }
    if (!ai) {
      return res.status(503).json({
        error: 'AI guidance is currently unavailable because GEMINI_API_KEY is not configured on the backend server.',
        code: 'AI_NOT_CONFIGURED',
      });
    }

    const langMeta = SUPPORTED_LANGUAGES[language] || SUPPORTED_LANGUAGES.en;
    const prompt = [
      `You are Udyora's startup execution advisor in India.`,
      `Generate a practical 6-step startup action checklist for the business below. Respond ONLY with valid JSON in ${langMeta.name} (${langMeta.nativeName}).`,
      `Only use official government portal URLs when certain (e.g. https://udyamregistration.gov.in/, https://foscos.fssai.gov.in/, https://www.gst.gov.in/, https://www.jansamarth.in/), otherwise use "".`,
      ``,
      `Business: ${String(businessName || '').trim()}`,
      `Idea: ${String(idea).trim()}`,
      `Category: ${String(category).trim()}`,
      `Location: ${String(location || 'Tamil Nadu, India').trim()}`,
      ``,
      `Return JSON:`,
      `{`,
      `  "tasks": [`,
      `    {`,
      `      "task": "short step title",`,
      `      "description": "exact practical instruction",`,
      `      "where_to_do": "office or portal name",`,
      `      "documents_required": ["doc 1", "doc 2"],`,
      `      "official_link": "",`,
      `      "status": "pending"`,
      `    }`,
      `  ]`,
      `}`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: { temperature: 0.25, responseMimeType: 'application/json' },
    });

    const parsed = parseJsonResponse(response?.text);
    const tasks = Array.isArray(parsed.tasks)
      ? parsed.tasks.map((t) => ({
          task: String(t.task || '').trim(),
          description: String(t.description || '').trim(),
          where_to_do: String(t.where_to_do || '').trim(),
          documents_required: Array.isArray(t.documents_required) ? t.documents_required : [],
          official_link: String(t.official_link || '').trim(),
          status: 'pending',
        }))
      : [];

    return res.json({
      providerUsed: 'gemini',
      modelUsed: GEMINI_MODEL,
      fallbackUsed: false,
      data: { tasks },
    });
  } catch (err) {
    console.error('[ai/business/checklist] error:', err?.message || err);
    return formatAiErrorResponse(res, err, 'Unable to generate action checklist right now. Please try again.');
  }
});

// GET /api/ai/schemes
router.get('/schemes', requireAuth, (_req, res) => {
  res.json({ schemes: loadVerifiedSchemes() });
});

// GET /api/ai/schemes/search
router.get('/schemes/search', requireAuth, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const schemes = loadVerifiedSchemes();
  if (!q) {
    return res.json({ results: schemes, retrievalMethod: 'All Verified Schemes' });
  }
  const aliasMap = {
    fssi: 'fssai',
    fasai: 'fssai',
    udam: 'udyam',
    udhyam: 'udyam',
    mudraa: 'mudra',
    pmgp: 'pmegp',
    kadai: 'retail',
    thozhil: 'msme',
    loaan: 'loan',
    vyapar: 'business',
    dukan: 'shop',
  };
  const terms = q
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => aliasMap[t] || t);
  const scored = schemes
    .map((s) => {
      const hay = [
        s.scheme_name,
        s.scheme_name_ta,
        s.jurisdiction,
        s.description,
        s.eligibility,
        s.benefits,
        s.tamil_keywords,
        s.tanglish_keywords,
        (s.category || []).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      const hayWords = hay.split(/[^a-z0-9\u0900-\u0CFF]+/).filter((w) => w.length >= 4);
      const score = terms.reduce((acc, term) => {
        if (hay.includes(term)) return acc + 2;
        if (term.length >= 4 && hayWords.some((w) => editDistanceWithinTwo(term, w))) {
          return acc + 1;
        }
        return acc;
      }, 0);
      return { scheme: s, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.scheme);

  return res.json({ results: scored, retrievalMethod: 'Fuzzy + Regional Match' });
});

// POST /api/ai/schemes/recommend
router.post('/schemes/recommend', requireAuth, async (req, res) => {
  try {
    const { language = 'en', payload = {} } = req.body || {};
    const {
      businessType = '',
      location = 'Tamil Nadu',
      investment = '',
      stage = '',
      registrationStatus = '',
      genderOrCategory = '',
    } = payload || {};

    if (!String(businessType || '').trim()) {
      return res.status(400).json({ error: 'Please enter your business type.' });
    }

    const matched = matchVerifiedSchemes({
      businessType,
      location,
      investment,
      stage,
      category: `${businessType} ${genderOrCategory}`,
      limit: 4,
    });
    const schemes = matched.length > 0 ? matched : loadVerifiedSchemes().slice(0, 3);
    if (!ai || schemes.length === 0) {
      return res.json({
        providerUsed: 'rag',
        modelUsed: 'verified-schemes-kb',
        retrievalMethod: 'Domain-Filtered Verified Schemes Knowledge Base',
        data: {
          schemes,
          disclaimer: 'Informational matching only. Eligibility and approval are decided solely by the implementing agency or bank. Always verify on official portals.',
          tomorrow_actions: [
            'Check eligibility on jansamarth.in with your KYC and project estimate.',
            'Complete Udyam Registration on udyamregistration.gov.in if not registered yet.',
          ],
        },
      });
    }

    const langMeta = SUPPORTED_LANGUAGES[language] || SUPPORTED_LANGUAGES.en;
    const compactKb = schemes.map((s) => ({
      id: s.id,
      scheme_name: s.scheme_name,
      jurisdiction: s.jurisdiction,
      eligibility: s.eligibility,
      benefits: s.benefits,
      required_documents: s.required_documents,
      application_steps: s.application_steps,
      official_source: s.official_source,
      verification_note: s.verification_note,
    }));

    const prompt = [
      `You are Udyora's scheme matching assistant.`,
      `Pick the 2 to 4 MOST suitable schemes strictly from the VERIFIED KNOWLEDGE BASE below (never invent schemes, limits, or URLs).`,
      `Respond ONLY with valid JSON written in ${langMeta.name} (${langMeta.nativeName}), preserving official URLs exactly.`,
      ``,
      `Applicant profile:`,
      `- Business Type: ${businessType}`,
      `- Location: ${location}`,
      `- Est. Investment: ${investment || 'Not specified'}`,
      `- Stage: ${stage}`,
      `- Registration Status: ${registrationStatus}`,
      `- Category: ${genderOrCategory}`,
      ``,
      `VERIFIED KNOWLEDGE BASE:`,
      JSON.stringify(compactKb),
      ``,
      `Return JSON:`,
      `{`,
      `  "schemes": [`,
      `    {`,
      `      "scheme_name": "exact scheme name",`,
      `      "why_suitable": "1 concise sentence tailored to this business",`,
      `      "eligibility": "grounded eligibility",`,
      `      "benefits": "grounded benefits",`,
      `      "required_documents": ["doc 1"],`,
      `      "application_steps": ["step 1"],`,
      `      "verification_note": "from knowledge base",`,
      `      "official_source": "exact official URL from knowledge base"`,
      `    }`,
      `  ],`,
      `  "tomorrow_actions": ["step 1", "step 2", "step 3"]`,
      `}`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: { temperature: 0.2, responseMimeType: 'application/json' },
    });

    const parsed = parseJsonResponse(response?.text);
    return res.json({
      providerUsed: 'gemini',
      modelUsed: GEMINI_MODEL,
      fallbackUsed: false,
      retrievalMethod: 'Verified Schemes RAG + Gemini',
      data: {
        schemes: Array.isArray(parsed.schemes) ? parsed.schemes : [],
        tomorrow_actions: Array.isArray(parsed.tomorrow_actions) ? parsed.tomorrow_actions : [],
      },
    });
  } catch (err) {
    console.error('[ai/schemes/recommend] error:', err?.message || err);
    return formatAiErrorResponse(res, err, 'Unable to match schemes right now. Please try again.');
  }
});

export default router;
