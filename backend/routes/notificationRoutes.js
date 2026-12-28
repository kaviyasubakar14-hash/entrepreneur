import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { getActiveConfirmedBusiness } from './businessesRoutes.js';
import {
  LOW_STOCK_THRESHOLD,
  evaluateProductLowStock,
  formatNotificationRow,
} from '../services/stockAlertService.js';

const router = express.Router();

// GET /api/notifications
// Fetches notifications strictly for the authenticated founder.
// Low-stock alerts are scoped to the founder's currently confirmed active business.
router.get('/', requireAuth, async (req, res) => {
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    const { data, error } = await supabaseAdmin
      .from('notifications')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) return res.status(400).json({ error: error.message });

    const filtered = (data || []).filter((row) => {
      if (row.notification_type === 'low_stock') {
        if (activeBusiness) {
          return row.business_id === activeBusiness.business_id || row.business_id === null;
        }
        return row.business_id === null;
      }
      return true;
    });

    const formatted = filtered.map(formatNotificationRow);
    const unreadCount = formatted.filter((n) => !n.is_read).length;

    return res.json({
      notifications: formatted,
      unreadCount,
      threshold: LOW_STOCK_THRESHOLD,
      activeBusinessId: activeBusiness?.business_id || null,
    });
  } catch (err) {
    console.error('[notifications GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

// POST /api/notifications/check-stock
// Checks one product or a list of products against the 5-unit threshold and creates/updates/resets alerts.
router.post('/check-stock', requireAuth, async (req, res) => {
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    const businessId = activeBusiness?.business_id || null;

    const rawItems = Array.isArray(req.body?.items)
      ? req.body.items
      : req.body?.productId !== undefined
      ? [req.body]
      : [];

    if (rawItems.length === 0) {
      return res.status(400).json({ error: 'Provide productId/currentStock or an items array.' });
    }

    const results = [];
    for (const item of rawItems) {
      const outcome = await evaluateProductLowStock(supabaseAdmin, {
        founderId: req.user.id,
        businessId,
        productId: item.productId || item.id,
        productName: item.productName || item.name || 'Product',
        currentStock: item.currentStock ?? item.quantity ?? 0,
      });
      results.push(outcome);
    }

    return res.json({
      ok: true,
      threshold: LOW_STOCK_THRESHOLD,
      businessId,
      results,
    });
  } catch (err) {
    console.error('[notifications/check-stock] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to evaluate stock alerts.' });
  }
});

// PUT /api/notifications/read-all
router.put('/read-all', requireAuth, async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', req.user.id)
      .eq('is_read', false);

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Unable to mark notifications as read.' });
  }
});

// PUT /api/notifications/:id/read
router.put('/:id/read', requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('notifications')
      .update({ is_read: true })
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ notification: formatNotificationRow(data) });
  } catch {
    return res.status(500).json({ error: 'Unable to mark notification as read.' });
  }
});

export default router;
