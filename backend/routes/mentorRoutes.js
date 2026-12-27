import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { createLocalizedNotification } from '../services/languageService.js';

const router = express.Router();

// GET /api/mentors
router.get('/', requireAuth, async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('mentors')
    .select('*, profiles(id, full_name, email, phone, city, state, preferred_language, verification_status)')
    .order('created_at', { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ mentors: data || [] });
});

// GET /api/mentor-requests (mounted under /api in server.js)
router.get('/requests', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const role = req.profile?.role;

  if (role === 'mentor') {
    const { data: myMentor } = await supabaseAdmin
      .from('mentors')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    if (!myMentor) return res.json({ requests: [] });

    const { data, error } = await supabaseAdmin
      .from('mentor_requests')
      .select('*, founder:profiles!mentor_requests_founder_id_fkey(id, full_name, email, city, state)')
      .eq('mentor_id', myMentor.id)
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ requests: data || [] });
  }

  const { data, error } = await supabaseAdmin
    .from('mentor_requests')
    .select('*, mentor:mentors(id, expertise, experience, availability, profiles(id, full_name, city, state))')
    .eq('founder_id', userId)
    .order('created_at', { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ requests: data || [] });
});

// POST /api/mentor-requests
router.post('/requests', requireAuth, async (req, res) => {
  const { mentorId, message = '' } = req.body || {};
  if (!mentorId) {
    return res.status(400).json({ error: 'mentorId is required.' });
  }

  const { data, error } = await supabaseAdmin
    .from('mentor_requests')
    .insert({
      founder_id: req.user.id,
      mentor_id: mentorId,
      message: String(message).trim(),
      request_status: 'pending',
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  // Notify mentor
  const { data: mentorRow } = await supabaseAdmin
    .from('mentors')
    .select('user_id')
    .eq('id', mentorId)
    .maybeSingle();

  if (mentorRow?.user_id) {
    await createLocalizedNotification(supabaseAdmin, {
      userId: mentorRow.user_id,
      templateKey: 'mentorRequest',
      params: { name: req.profile?.full_name || 'A founder' },
    });
  }

  return res.status(201).json({ request: data });
});

// PUT /api/mentor-requests/:id
router.put('/requests/:id', requireAuth, async (req, res) => {
  const { status } = req.body || {};
  const allowed = ['pending', 'accepted', 'rejected', 'completed', 'cancelled'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid request status.' });
  }

  const { data, error } = await supabaseAdmin
    .from('mentor_requests')
    .update({ request_status: status })
    .eq('id', req.params.id)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  return res.json({ request: data });
});

export default router;
