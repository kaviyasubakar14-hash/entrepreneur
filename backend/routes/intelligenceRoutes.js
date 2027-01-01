import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { buildFounderBusinessContext } from '../services/businessIntelligenceService.js';
import { createLocalizedNotification } from '../services/languageService.js';

const router = express.Router();

// Strictly authenticated & founder/admin only
router.use(requireAuth, requireRole('founder', 'admin'));

// GET /api/intelligence/context — unified deterministic snapshot across all business modules
router.get('/context', async (req, res) => {
  try {
    const context = await buildFounderBusinessContext(req.user.id, req.profile);
    return res.json(context);
  } catch (err) {
    console.error('[intelligence/context GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load business intelligence context.' });
  }
});

// GET /api/intelligence/insights — proactive, non-repeated recommendations
router.get('/insights', async (req, res) => {
  try {
    const context = await buildFounderBusinessContext(req.user.id, req.profile);
    return res.json({
      insights: context.insights,
      dismissedOrCompletedCount: context.dismissedOrCompletedCount,
      missingData: context.missingData,
      financials: context.financials,
      inventory: context.inventory,
      compliance: context.compliance,
      business: context.business,
      generatedAt: context.generatedAt,
    });
  } catch (err) {
    console.error('[intelligence/insights GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to compute business insights.' });
  }
});

// GET /api/intelligence/matches — ranked approved mentors, distributors & verified schemes
router.get('/matches', async (req, res) => {
  try {
    const context = await buildFounderBusinessContext(req.user.id, req.profile);
    return res.json({
      business: context.business,
      matches: context.matches,
    });
  } catch (err) {
    console.error('[intelligence/matches GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load ecosystem matches.' });
  }
});

// POST /api/intelligence/insights/:insightKey/status — persist dismiss/complete state per user
router.post('/insights/:insightKey/status', async (req, res) => {
  try {
    const insightKey = String(req.params.insightKey || '').trim().slice(0, 120);
    const status = String(req.body?.status || '').trim().toLowerCase();
    if (!insightKey) {
      return res.status(400).json({ error: 'Insight key is required.' });
    }
    if (!['active', 'dismissed', 'completed'].includes(status)) {
      return res.status(400).json({ error: 'Status must be active, dismissed, or completed.' });
    }

    const { data, error } = await supabaseAdmin
      .from('ai_insight_states')
      .upsert(
        {
          user_id: req.user.id,
          business_id: req.body?.businessId || null,
          insight_key: insightKey,
          status,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,insight_key' }
      )
      .select()
      .maybeSingle();

    if (error) {
      if (['42P01', 'PGRST205'].includes(error.code)) {
        return res.json({
          ok: true,
          persisted: false,
          insightKey,
          status,
          migrationRequired: 'supabase/business_intelligence_migration.sql',
        });
      }
      return res.status(400).json({ error: error.message });
    }

    return res.json({ ok: true, persisted: true, state: data || { insight_key: insightKey, status } });
  } catch (err) {
    console.error('[intelligence/insights status POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to update insight status.' });
  }
});

// POST /api/intelligence/actions/execute — explicit confirmed AI-assisted actions
// NEVER mutates records unless caller sends confirmed: true.
router.post('/actions/execute', async (req, res) => {
  try {
    const { actionType, confirmed, payload = {} } = req.body || {};

    if (confirmed !== true) {
      return res.status(400).json({
        error: 'Explicit founder confirmation (confirmed: true) is required before executing this action.',
        errorCode: 'confirmationRequired',
      });
    }

    const userId = req.user.id;

    if (actionType === 'create_task_reminder') {
      const title = String(payload.title || '').trim().slice(0, 120);
      const message = String(payload.message || '').trim().slice(0, 500);
      if (!title || !message) {
        return res.status(400).json({ error: 'Task title and description are required.' });
      }
      const { data, error } = await supabaseAdmin
        .from('notifications')
        .insert({
          user_id: userId,
          notification_type: 'ai_task',
          title,
          message,
          is_read: false,
        })
        .select()
        .single();
      if (error) return res.status(400).json({ error: error.message });
      return res.status(201).json({ ok: true, actionType, result: data });
    }

    if (actionType === 'save_business_plan') {
      const businessIdea = String(payload.businessIdea || '').trim();
      if (!businessIdea) {
        return res.status(400).json({ error: 'Business idea/summary is required to save a plan.' });
      }
      const { data, error } = await supabaseAdmin
        .from('business_plans')
        .insert({
          user_id: userId,
          business_idea: businessIdea,
          target_market: String(payload.targetMarket || '').trim(),
          business_model: String(payload.businessModel || '').trim(),
          estimated_cost: Math.max(0, Number(payload.estimatedCost) || 0),
          status: ['draft', 'active'].includes(payload.status) ? payload.status : 'draft',
        })
        .select()
        .single();
      if (error) return res.status(400).json({ error: error.message });
      await createLocalizedNotification(supabaseAdmin, {
        userId,
        templateKey: 'businessPlanUpdated',
      }).catch(() => {});
      return res.status(201).json({ ok: true, actionType, result: data });
    }

    if (actionType === 'mark_compliance_preparing') {
      const requirementId = String(payload.requirementId || '').trim();
      if (!requirementId) {
        return res.status(400).json({ error: 'requirementId is required.' });
      }
      const { data, error } = await supabaseAdmin
        .from('compliance_records')
        .upsert(
          {
            user_id: userId,
            requirement_id: requirementId,
            application_status: 'preparing',
            notes: String(payload.notes || 'Started via AI Co-Founder checklist').trim(),
          },
          { onConflict: 'user_id,requirement_id' }
        )
        .select()
        .single();
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ ok: true, actionType, result: data });
    }

    return res.status(400).json({ error: `Unsupported actionType: ${String(actionType || '')}` });
  } catch (err) {
    console.error('[intelligence/actions/execute POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to execute confirmed action.' });
  }
});

export default router;
