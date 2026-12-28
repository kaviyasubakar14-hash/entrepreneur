import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { createLocalizedNotification } from '../services/languageService.js';
import { getActiveConfirmedBusiness } from './businessesRoutes.js';
import { evaluateProductLowStock } from '../services/stockAlertService.js';

const router = express.Router();

// GET /api/distributors
router.get('/', requireAuth, async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('distributors')
    .select('*, profiles(id, full_name, email, phone, city, state, preferred_language, verification_status)')
    .order('created_at', { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ distributors: data || [] });
});

// GET /api/distributor-requests
router.get('/requests', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const role = req.profile?.role;

  if (role === 'distributor') {
    const { data: myDist } = await supabaseAdmin
      .from('distributors')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    if (!myDist) return res.json({ requests: [] });

    const { data, error } = await supabaseAdmin
      .from('distributor_requests')
      .select('*, founder:profiles!distributor_requests_founder_id_fkey(id, full_name, email, city, state)')
      .eq('distributor_id', myDist.id)
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ requests: data || [] });
  }

  const { data, error } = await supabaseAdmin
    .from('distributor_requests')
    .select('*, distributor:distributors(id, business_name, location, product_category, contact_details)')
    .eq('founder_id', userId)
    .order('created_at', { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ requests: data || [] });
});

// POST /api/distributor-requests
router.post('/requests', requireAuth, async (req, res) => {
  const { distributorId, message = '' } = req.body || {};
  if (!distributorId) {
    return res.status(400).json({ error: 'distributorId is required.' });
  }

  const { data, error } = await supabaseAdmin
    .from('distributor_requests')
    .insert({
      founder_id: req.user.id,
      distributor_id: distributorId,
      message: String(message).trim(),
      request_status: 'pending',
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  const { data: distRow } = await supabaseAdmin
    .from('distributors')
    .select('user_id')
    .eq('id', distributorId)
    .maybeSingle();

  if (distRow?.user_id) {
    await createLocalizedNotification(supabaseAdmin, {
      userId: distRow.user_id,
      templateKey: 'distributorRequest',
      params: { name: req.profile?.full_name || 'A founder' },
    });
  }

  return res.status(201).json({ request: data });
});

// PUT /api/distributor-requests/:id
router.put('/requests/:id', requireAuth, async (req, res) => {
  const { status } = req.body || {};
  const allowed = ['pending', 'accepted', 'rejected', 'dispatched', 'delivered', 'cancelled'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid request status.' });
  }

  const { data, error } = await supabaseAdmin
    .from('distributor_requests')
    .update({ request_status: status })
    .eq('id', req.params.id)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  // Automatically check low stock when accepting a distributor order
  if (status === 'accepted' && req.body?.productId && req.body?.remainingStock !== undefined) {
    try {
      const founderId = data.founder_id || req.user.id;
      const activeBiz = await getActiveConfirmedBusiness(founderId);
      await evaluateProductLowStock(supabaseAdmin, {
        founderId,
        businessId: activeBiz?.business_id || null,
        productId: req.body.productId,
        productName: req.body.productName || 'Product',
        currentStock: Number(req.body.remainingStock),
      });
    } catch (alertErr) {
      console.error('[distributor-requests PUT] stock alert error:', alertErr?.message || alertErr);
    }
  }

  return res.json({ request: data });
});

export default router;
