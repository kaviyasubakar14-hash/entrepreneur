import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { createLocalizedNotification } from '../services/languageService.js';

const router = express.Router();

// GET /api/business-plans
router.get('/', requireAuth, async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('business_plans')
    .select('*')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ businessPlans: data || [] });
});

// POST /api/business-plans
router.post('/', requireAuth, async (req, res) => {
  const { businessIdea, targetMarket = '', businessModel = '', estimatedCost = 0, status = 'draft' } = req.body || {};
  if (!String(businessIdea || '').trim()) {
    return res.status(400).json({ error: 'Business idea is required.' });
  }

  const allowedStatuses = ['draft', 'active', 'completed', 'archived'];
  const { data, error } = await supabaseAdmin
    .from('business_plans')
    .insert({
      user_id: req.user.id,
      business_idea: String(businessIdea).trim(),
      target_market: String(targetMarket).trim(),
      business_model: String(businessModel).trim(),
      estimated_cost: Math.max(0, Number(estimatedCost) || 0),
      status: allowedStatuses.includes(status) ? status : 'draft',
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  await createLocalizedNotification(supabaseAdmin, {
    userId: req.user.id,
    templateKey: 'businessPlanUpdated',
  });
  return res.status(201).json({ businessPlan: data });
});

// PUT /api/business-plans/:id
router.put('/:id', requireAuth, async (req, res) => {
  const { businessIdea, targetMarket, businessModel, estimatedCost, status } = req.body || {};
  const updates = {};
  if (businessIdea !== undefined) updates.business_idea = String(businessIdea).trim();
  if (targetMarket !== undefined) updates.target_market = String(targetMarket).trim();
  if (businessModel !== undefined) updates.business_model = String(businessModel).trim();
  if (estimatedCost !== undefined) updates.estimated_cost = Math.max(0, Number(estimatedCost) || 0);
  if (status !== undefined) updates.status = status;

  const { data, error } = await supabaseAdmin
    .from('business_plans')
    .update(updates)
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ businessPlan: data });
});

// DELETE /api/business-plans/:id
router.delete('/:id', requireAuth, async (req, res) => {
  const { error } = await supabaseAdmin
    .from('business_plans')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user.id);

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ ok: true });
});

export default router;
