import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { createLocalizedNotification } from '../services/languageService.js';

const router = express.Router();
const LANG_CODES = ['en', 'ta', 'te', 'kn', 'hi'];

function normalizeLang(input) {
  const map = { english: 'en', tamil: 'ta', telugu: 'te', kannada: 'kn', hindi: 'hi' };
  const val = String(input || '').trim().toLowerCase();
  if (LANG_CODES.includes(val)) return val;
  return map[val] || null;
}

// GET /api/users/admin (Admin Console: list all registered accounts across roles)
router.get('/admin', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const [profRes, fRes, mRes, dRes] = await Promise.all([
      supabaseAdmin.from('profiles').select('*').order('created_at', { ascending: false }),
      supabaseAdmin.from('founder_profiles').select('*'),
      supabaseAdmin.from('mentors').select('*'),
      supabaseAdmin.from('distributors').select('*'),
    ]);
    if (profRes.error) return res.status(400).json({ error: profRes.error.message });

    const foundersByUid = Object.fromEntries((fRes.data || []).map((r) => [r.user_id, r]));
    const mentorsByUid = Object.fromEntries((mRes.data || []).map((r) => [r.user_id, r]));
    const distsByUid = Object.fromEntries((dRes.data || []).map((r) => [r.user_id, r]));

    const users = (profRes.data || []).map((p) => ({
      ...p,
      roleDetails:
        p.role === 'founder'
          ? foundersByUid[p.id] || null
          : p.role === 'mentor'
          ? mentorsByUid[p.id] || null
          : p.role === 'distributor'
          ? distsByUid[p.id] || null
          : null,
    }));
    return res.json({ users });
  } catch {
    return res.status(500).json({ error: 'Unable to list platform users.' });
  }
});

// PUT /api/users/admin/:userId/verification (Admin verify/reject/pending a user)
router.put('/admin/:userId/verification', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const status = String(req.body?.status || '').trim();
    if (!['verified', 'pending', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Verification status must be verified, pending, or rejected.' });
    }
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({ verification_status: status })
      .eq('id', req.params.userId)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    if (data?.role === 'mentor') {
      await supabaseAdmin
        .from('mentors')
        .update({ verification_status: status })
        .eq('user_id', req.params.userId);
    }
    return res.json({ user: data });
  } catch {
    return res.status(500).json({ error: 'Unable to update verification status.' });
  }
});

// GET /api/users/profile
router.get('/profile', requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', req.user.id)
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ profile: data });
  } catch {
    return res.status(500).json({ error: 'Unable to fetch profile.' });
  }
});

// PUT /api/users/profile
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const { fullName, phone, state, district, city, bio, preferredLanguage, email } = req.body || {};
    const updates = {};
    if (fullName !== undefined) updates.full_name = String(fullName).trim();
    if (phone !== undefined) updates.phone = String(phone).replace(/\D/g, '').slice(0, 10) || null;
    if (email !== undefined) updates.email = String(email).trim().toLowerCase();
    if (state !== undefined) updates.state = String(state).trim() || null;
    if (district !== undefined) updates.district = String(district).trim() || null;
    if (city !== undefined) updates.city = String(city).trim() || null;
    if (bio !== undefined) updates.bio = String(bio).trim();
    if (preferredLanguage !== undefined) {
      const code = normalizeLang(preferredLanguage);
      if (code) updates.preferred_language = code;
    }

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update(updates)
      .eq('id', req.user.id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    if (data?.role === 'mentor' && updates.full_name) {
      await supabaseAdmin
        .from('mentors')
        .update({ display_name: updates.full_name })
        .eq('user_id', req.user.id);
    }
    await createLocalizedNotification(supabaseAdmin, {
      userId: req.user.id,
      templateKey: 'profileUpdated',
      fallbackLang: data?.preferred_language || 'en',
    });
    return res.json({ profile: data });
  } catch {
    return res.status(500).json({ error: 'Unable to update profile.' });
  }
});

// GET /api/users/preferences
router.get('/preferences', requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('preferred_language')
      .eq('id', req.user.id)
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ preferredLanguage: data?.preferred_language || 'en' });
  } catch {
    return res.status(500).json({ error: 'Unable to fetch preferences.' });
  }
});

// PUT /api/users/preferences
router.put('/preferences', requireAuth, async (req, res) => {
  try {
    const code = normalizeLang(req.body?.preferredLanguage || req.body?.language);
    if (!code) {
      return res.status(400).json({
        error: 'Unsupported language. Allowed values: en, ta, te, kn, hi.',
      });
    }

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({ preferred_language: code })
      .eq('id', req.user.id)
      .select('id, preferred_language')
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ preferredLanguage: data.preferred_language });
  } catch {
    return res.status(500).json({ error: 'Unable to update language preference.' });
  }
});

export default router;
