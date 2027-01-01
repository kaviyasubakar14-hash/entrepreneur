import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { createLocalizedNotification } from '../services/languageService.js';
import { getActiveConfirmedBusiness } from './businessesRoutes.js';

const router = express.Router();
router.use(requireAuth, requireRole('founder', 'admin'));

// GET /api/business-plans
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('business_plans')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ businessPlans: data || [] });
  } catch (err) {
    console.error('[business-plans GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load business plans.' });
  }
});

// POST /api/business-plans
router.post('/', async (req, res) => {
  try {
    const {
      businessIdea,
      targetMarket = '',
      businessModel = '',
      estimatedCost = 0,
      status = 'draft',
    } = req.body || {};
    if (!String(businessIdea || '').trim()) {
      return res.status(400).json({ error: 'Business idea is required.' });
    }

    const activeBusiness = await getActiveConfirmedBusiness(req.user.id).catch(() => null);
    const allowedStatuses = ['draft', 'active', 'completed', 'archived'];
    const payload = {
      user_id: req.user.id,
      business_idea: String(businessIdea).trim(),
      target_market: String(targetMarket).trim(),
      business_model: String(businessModel).trim(),
      estimated_cost: Math.max(0, Number(estimatedCost) || 0),
      status: allowedStatuses.includes(status) ? status : 'draft',
    };
    if (activeBusiness?.business_id) {
      payload.business_id = activeBusiness.business_id;
    }

    let { data, error } = await supabaseAdmin
      .from('business_plans')
      .insert(payload)
      .select()
      .single();

    if (error && (error.code === '42703' || error.code === 'PGRST204') && payload.business_id) {
      delete payload.business_id;
      ({ data, error } = await supabaseAdmin
        .from('business_plans')
        .insert(payload)
        .select()
        .single());
    }

    if (error) return res.status(400).json({ error: error.message });
    await createLocalizedNotification(supabaseAdmin, {
      userId: req.user.id,
      templateKey: 'businessPlanUpdated',
    });
    return res.status(201).json({ businessPlan: data });
  } catch (err) {
    console.error('[business-plans POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to save business plan.' });
  }
});

// PUT /api/business-plans/:id
router.put('/:id', async (req, res) => {
  try {
    const { businessIdea, targetMarket, businessModel, estimatedCost, status } = req.body || {};
    const updates = {};
    if (businessIdea !== undefined) {
      if (!String(businessIdea).trim()) {
        return res.status(400).json({ error: 'Business idea cannot be empty.' });
      }
      updates.business_idea = String(businessIdea).trim();
    }
    if (targetMarket !== undefined) updates.target_market = String(targetMarket).trim();
    if (businessModel !== undefined) updates.business_model = String(businessModel).trim();
    if (estimatedCost !== undefined) updates.estimated_cost = Math.max(0, Number(estimatedCost) || 0);
    if (status !== undefined) {
      const allowedStatuses = ['draft', 'active', 'completed', 'archived'];
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status.' });
      }
      updates.status = status;
    }

    const { data, error } = await supabaseAdmin
      .from('business_plans')
      .update(updates)
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'Business plan not found.' });
    return res.json({ businessPlan: data });
  } catch (err) {
    console.error('[business-plans PUT] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to update business plan.' });
  }
});

// DELETE /api/business-plans/:id
router.delete('/:id', async (req, res) => {
  try {
    const { data: existing } = await supabaseAdmin
      .from('business_plans')
      .select('id, user_id')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!existing) return res.status(404).json({ error: 'Business plan not found.' });
    if (req.profile?.role !== 'admin' && existing.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have permission to delete this business plan.' });
    }

    const { error } = await supabaseAdmin
      .from('business_plans')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', existing.user_id);

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[business-plans DELETE] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to delete business plan.' });
  }
});

export default router;
