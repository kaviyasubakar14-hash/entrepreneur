import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { ensureMentorProfile } from '../services/mentorProfileService.js';

const router = express.Router();

// Protect EVERY admin endpoint strictly on the backend (database-backed role check)
router.use(requireAuth, requireRole('admin'));

function isMissingColumnError(err) {
  return err && (err.code === '42703' || err.code === 'PGRST204');
}

function isMissingTableError(err) {
  return err && (err.code === '42P01' || err.code === 'PGRST205');
}

function normalizeStatus(raw, role = 'founder') {
  const s = String(raw || '').toLowerCase();
  if (s === 'verified' || s === 'approved') return 'approved';
  if (s === 'rejected') return 'rejected';
  if (s === 'pending') return 'pending';
  return role === 'founder' || role === 'admin' ? 'approved' : 'pending';
}

async function logAdminAction({
  adminId,
  action,
  targetUserId = null,
  targetRole = '',
  targetEntityId = null,
  reason = '',
  metadata = {},
}) {
  try {
    const { error } = await supabaseAdmin.from('admin_audit_logs').insert({
      admin_id: adminId,
      action,
      target_user_id: targetUserId,
      target_role: targetRole,
      target_entity_id: targetEntityId,
      reason: String(reason || '').trim(),
      metadata,
    });
    if (error && !isMissingTableError(error)) {
      console.warn('[admin audit] warning:', error.message);
    }
  } catch (err) {
    console.warn('[admin audit] skip:', err?.message || err);
  }
}

async function notifyUser(userId, title, message, type = 'admin_review') {
  try {
    const payload = {
      user_id: userId,
      title,
      message,
      is_read: false,
      notification_type: type,
    };
    let res = await supabaseAdmin.from('notifications').insert(payload);
    if (isMissingColumnError(res.error)) {
      res = await supabaseAdmin.from('notifications').insert({
        user_id: userId,
        title,
        message,
        is_read: false,
      });
    }
  } catch (err) {
    console.warn('[admin notify] warning:', err?.message || err);
  }
}

// GET /api/admin/overview — live counts from Supabase
router.get('/overview', async (_req, res) => {
  try {
    const [profRes, mentorRes, distRes, bizRes, auditRes] = await Promise.all([
      supabaseAdmin.from('profiles').select('id, full_name, email, phone, role, city, state, verification_status, created_at').order('created_at', { ascending: false }),
      supabaseAdmin.from('mentors').select('id, user_id, verification_status'),
      supabaseAdmin.from('distributors').select('id, user_id, verification_status'),
      supabaseAdmin.from('businesses').select('business_id, founder_id, business_name, category, confirmation_status, is_active'),
      supabaseAdmin.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(8),
    ]);

    if (profRes.error) return res.status(400).json({ error: profRes.error.message });
    const profiles = profRes.data || [];
    const mentorsByUid = new Map((mentorRes.data || []).map((m) => [m.user_id, m]));
    const distsByUid = new Map((distRes.data || []).map((d) => [d.user_id, d]));

    const founders = profiles.filter((p) => p.role === 'founder');
    const mentors = profiles.filter((p) => p.role === 'mentor');
    const distributors = profiles.filter((p) => p.role === 'distributor');

    let pendingMentors = 0;
    let approvedMentors = 0;
    let rejectedMentors = 0;
    for (const p of mentors) {
      const m = mentorsByUid.get(p.id);
      const st = normalizeStatus(m?.verification_status || p.verification_status, 'mentor');
      if (st === 'approved') approvedMentors += 1;
      else if (st === 'rejected') rejectedMentors += 1;
      else pendingMentors += 1;
    }

    let pendingDistributors = 0;
    let approvedDistributors = 0;
    let rejectedDistributors = 0;
    for (const p of distributors) {
      const d = distsByUid.get(p.id);
      const st = normalizeStatus(d?.verification_status || p.verification_status, 'distributor');
      if (st === 'approved') approvedDistributors += 1;
      else if (st === 'rejected') rejectedDistributors += 1;
      else pendingDistributors += 1;
    }

    return res.json({
      stats: {
        totalUsers: profiles.length,
        totalFounders: founders.length,
        totalMentors: mentors.length,
        totalDistributors: distributors.length,
        pendingMentors,
        approvedMentors,
        rejectedMentors,
        pendingDistributors,
        approvedDistributors,
        rejectedDistributors,
        confirmedBusinesses: (bizRes.data || []).filter((b) => b.confirmation_status === 'confirmed' && b.is_active).length,
      },
      recentRegistrations: profiles.slice(0, 8).map((p) => ({
        id: p.id,
        fullName: p.full_name,
        email: p.email,
        phone: p.phone || '',
        role: p.role,
        location: [p.city, p.state].filter(Boolean).join(', '),
        status: normalizeStatus(p.verification_status, p.role),
        createdAt: p.created_at,
      })),
      recentActions: isMissingTableError(auditRes.error) ? [] : auditRes.data || [],
      auditSchemaReady: !isMissingTableError(auditRes.error),
    });
  } catch (err) {
    console.error('[admin/overview GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load admin overview.' });
  }
});

// GET /api/admin/mentors — all mentor accounts (auto-ensures linked mentor row by user_id)
router.get('/mentors', async (req, res) => {
  try {
    const statusFilter = String(req.query.status || 'all').toLowerCase();
    const search = String(req.query.search || '').trim().toLowerCase();

    const [profRes, mentorRes] = await Promise.all([
      supabaseAdmin.from('profiles').select('*').eq('role', 'mentor').order('created_at', { ascending: false }),
      supabaseAdmin.from('mentors').select('*'),
    ]);
    if (profRes.error) return res.status(400).json({ error: profRes.error.message });

    const mentorsByUid = new Map((mentorRes.data || []).map((m) => [m.user_id, m]));
    const rows = [];

    for (const p of profRes.data || []) {
      let m = mentorsByUid.get(p.id) || null;
      if (!m) {
        m = await ensureMentorProfile(p.id, p);
      }
      const status = normalizeStatus(m?.verification_status || p.verification_status, 'mentor');
      const item = {
        userId: p.id,
        mentorProfileId: m?.id || null,
        fullName: m?.display_name || p.full_name || 'Mentor',
        email: p.email || '',
        phone: p.phone || '',
        location: m?.location || [p.city, p.district, p.state].filter(Boolean).join(', ') || 'India',
        expertise: m?.expertise || 'Business Advisory',
        experience: Number(m?.experience || 0),
        businessCategory: m?.business_domain || 'other',
        organization: m?.organization || '',
        availability: m?.availability || '',
        description: m?.description || p.bio || '',
        qualifications: Array.isArray(m?.qualifications) ? m.qualifications : [],
        languages: Array.isArray(m?.languages) ? m.languages : ['English'],
        sessionPrice: Number(m?.session_price ?? 0),
        availableSlots: Array.isArray(m?.available_slots) ? m.available_slots : [],
        rejectionReason: m?.rejection_reason || '',
        reviewedAt: m?.reviewed_at || null,
        reviewedBy: m?.reviewed_by || null,
        applicationStatus: status,
        registrationDate: p.created_at,
      };
      if (statusFilter !== 'all' && item.applicationStatus !== statusFilter) continue;
      if (search) {
        const hay = `${item.fullName} ${item.email} ${item.phone} ${item.expertise} ${item.location} ${item.businessCategory}`.toLowerCase();
        if (!hay.includes(search)) continue;
      }
      rows.push(item);
    }

    return res.json({ mentors: rows });
  } catch (err) {
    console.error('[admin/mentors GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load mentor applications.' });
  }
});

// POST /api/admin/mentors/:userId/approve
router.post('/mentors/:userId/approve', async (req, res) => {
  try {
    const adminId = req.user.id;
    const targetUserId = req.params.userId;

    const { data: profile, error: profErr } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', targetUserId)
      .maybeSingle();

    if (profErr) return res.status(400).json({ error: profErr.message });
    if (!profile || profile.role !== 'mentor') {
      return res.status(404).json({ error: 'Mentor account not found.' });
    }

    // Ensure mentor profile exists and is mapped strictly by user_id
    const mentorRow = await ensureMentorProfile(targetUserId, profile);

    const { data: updatedProfile, error: upProfErr } = await supabaseAdmin
      .from('profiles')
      .update({ verification_status: 'verified' })
      .eq('id', targetUserId)
      .select()
      .single();
    if (upProfErr) return res.status(400).json({ error: upProfErr.message });

    if (mentorRow?.id) {
      let upMentor = await supabaseAdmin
        .from('mentors')
        .update({
          verification_status: 'approved',
          rejection_reason: '',
          reviewed_by: adminId,
          reviewed_at: new Date().toISOString(),
        })
        .eq('user_id', targetUserId);
      if (isMissingColumnError(upMentor.error)) {
        const retryMentor = await supabaseAdmin
          .from('mentors')
          .update({ verification_status: 'approved' })
          .eq('user_id', targetUserId);
        if (retryMentor.error && !isMissingColumnError(retryMentor.error)) {
          console.warn('[admin/mentors approve] mentor sync:', retryMentor.error.message);
        }
      }
    }

    await logAdminAction({
      adminId,
      action: 'mentor_approved',
      targetUserId,
      targetRole: 'mentor',
      targetEntityId: mentorRow?.id || null,
      metadata: { mentorName: profile.full_name, mentorEmail: profile.email },
    });

    await notifyUser(
      targetUserId,
      'Mentor Application Approved',
      'Congratulations! Your mentor profile has been approved by Udyora Admin. You are now visible in Mentor Discovery and can access bookings, sessions, and feedback.',
      'mentor_approved'
    );

    return res.json({
      ok: true,
      user: updatedProfile,
      mentorProfileId: mentorRow?.id || null,
      applicationStatus: 'approved',
    });
  } catch (err) {
    console.error('[admin/mentors approve] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to approve mentor.' });
  }
});

// POST /api/admin/mentors/:userId/reject
router.post('/mentors/:userId/reject', async (req, res) => {
  try {
    const adminId = req.user.id;
    const targetUserId = req.params.userId;
    const reason = String(req.body?.reason || '').trim();

    if (!reason || reason.length < 5) {
      return res.status(400).json({ error: 'Please provide a clear rejection reason (at least 5 characters).' });
    }

    const { data: profile, error: profErr } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', targetUserId)
      .maybeSingle();

    if (profErr) return res.status(400).json({ error: profErr.message });
    if (!profile || profile.role !== 'mentor') {
      return res.status(404).json({ error: 'Mentor account not found.' });
    }

    const mentorRow = await ensureMentorProfile(targetUserId, profile);

    const { data: updatedProfile, error: upProfErr } = await supabaseAdmin
      .from('profiles')
      .update({ verification_status: 'rejected' })
      .eq('id', targetUserId)
      .select()
      .single();
    if (upProfErr) return res.status(400).json({ error: upProfErr.message });

    if (mentorRow?.id) {
      let upMentor = await supabaseAdmin
        .from('mentors')
        .update({
          verification_status: 'rejected',
          rejection_reason: reason,
          reviewed_by: adminId,
          reviewed_at: new Date().toISOString(),
        })
        .eq('user_id', targetUserId);
      if (isMissingColumnError(upMentor.error)) {
        const retryMentor = await supabaseAdmin
          .from('mentors')
          .update({ verification_status: 'rejected' })
          .eq('user_id', targetUserId);
        if (retryMentor.error && !isMissingColumnError(retryMentor.error)) {
          console.warn('[admin/mentors reject] mentor sync:', retryMentor.error.message);
        }
      }
    }

    await logAdminAction({
      adminId,
      action: 'mentor_rejected',
      targetUserId,
      targetRole: 'mentor',
      targetEntityId: mentorRow?.id || null,
      reason,
      metadata: { mentorName: profile.full_name, mentorEmail: profile.email },
    });

    await notifyUser(
      targetUserId,
      'Mentor Application Rejected',
      `Your mentor application was not approved. Reason: ${reason}`,
      'mentor_rejected'
    );

    return res.json({
      ok: true,
      user: updatedProfile,
      mentorProfileId: mentorRow?.id || null,
      applicationStatus: 'rejected',
      rejectionReason: reason,
    });
  } catch (err) {
    console.error('[admin/mentors reject] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to reject mentor.' });
  }
});

// GET /api/admin/founders — never exposes private AI chats
router.get('/founders', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || 'all').toLowerCase();
    const fromDate = String(req.query.from || '').slice(0, 10);
    const toDate = String(req.query.to || '').slice(0, 10);

    const [profRes, fpRes, bizRes] = await Promise.all([
      supabaseAdmin.from('profiles').select('id, full_name, email, phone, state, district, city, bio, verification_status, created_at').eq('role', 'founder').order('created_at', { ascending: false }),
      supabaseAdmin.from('founder_profiles').select('*'),
      supabaseAdmin.from('businesses').select('business_id, founder_id, business_name, category, description, target_market, business_model, estimated_investment, confirmation_status, is_active, confirmed_at'),
    ]);
    if (profRes.error) return res.status(400).json({ error: profRes.error.message });

    const fpByUid = new Map((fpRes.data || []).map((f) => [f.user_id, f]));
    const activeBizByUid = new Map();
    for (const b of bizRes.data || []) {
      if (b.is_active && b.confirmation_status === 'confirmed') {
        activeBizByUid.set(b.founder_id, b);
      } else if (!activeBizByUid.has(b.founder_id)) {
        activeBizByUid.set(b.founder_id, b);
      }
    }

    const founders = (profRes.data || [])
      .map((p) => {
        const fp = fpByUid.get(p.id) || {};
        const biz = activeBizByUid.get(p.id) || null;
        return {
          userId: p.id,
          fullName: p.full_name || 'Founder',
          email: p.email || '',
          phone: p.phone || '',
          location: [p.city, p.district, p.state].filter(Boolean).join(', ') || fp.business_location || 'India',
          businessName: biz?.business_name || fp.business_name || '',
          businessCategory: biz?.category || fp.business_category || '',
          businessStage: fp.business_stage || '',
          businessDescription: biz?.description || fp.business_description || '',
          businessVerificationStatus: biz?.confirmation_status === 'confirmed' ? 'confirmed' : 'not_confirmed',
          accountStatus: normalizeStatus(p.verification_status, 'founder'),
          registrationDate: p.created_at,
        };
      })
      .filter((f) => {
        if (statusFilter !== 'all' && f.accountStatus !== statusFilter && f.businessVerificationStatus !== statusFilter) {
          return false;
        }
        const regDate = String(f.registrationDate || '').slice(0, 10);
        if (fromDate && regDate < fromDate) return false;
        if (toDate && regDate > toDate) return false;
        if (search) {
          const hay = `${f.fullName} ${f.email} ${f.phone} ${f.businessName} ${f.businessCategory} ${f.location}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

    return res.json({ founders });
  } catch (err) {
    console.error('[admin/founders GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load founders.' });
  }
});

// GET /api/admin/distributors
router.get('/distributors', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || 'all').toLowerCase();

    const [profRes, distRes] = await Promise.all([
      supabaseAdmin.from('profiles').select('id, full_name, email, phone, state, district, city, bio, verification_status, created_at').eq('role', 'distributor').order('created_at', { ascending: false }),
      supabaseAdmin.from('distributors').select('*'),
    ]);
    if (profRes.error) return res.status(400).json({ error: profRes.error.message });

    const distByUid = new Map((distRes.data || []).map((d) => [d.user_id, d]));

    const distributors = (profRes.data || [])
      .map((p) => {
        const d = distByUid.get(p.id) || {};
        return {
          userId: p.id,
          distributorProfileId: d.id || null,
          fullName: p.full_name || 'Distributor',
          email: p.email || '',
          phone: p.phone || '',
          companyName: d.business_name || '',
          businessDomain: d.business_domain || 'other',
          location: d.location || [p.city, p.district, p.state].filter(Boolean).join(', ') || 'India',
          productCategories:
            d.product_category ||
            (Array.isArray(d.categories) ? d.categories.filter(Boolean).join(', ') : ''),
          productsDistributed: Array.isArray(d.products_distributed)
            ? d.products_distributed.filter(Boolean).join(', ')
            : '',
          serviceAreas:
            Array.isArray(d.service_locations) && d.service_locations.length > 0
              ? d.service_locations.filter(Boolean).join(', ')
              : d.location || '',
          networkSize: d.network_size || d.capacity || '',
          contactDetails: d.contact_details || p.phone || p.email || '',
          rejectionReason: d.rejection_reason || '',
          approvalStatus: normalizeStatus(d.verification_status || p.verification_status, 'distributor'),
          registrationDate: p.created_at,
        };
      })
      .filter((d) => {
        if (statusFilter !== 'all' && d.approvalStatus !== statusFilter) return false;
        if (search) {
          const hay = `${d.fullName} ${d.companyName} ${d.email} ${d.phone} ${d.productCategories} ${d.location} ${d.serviceAreas}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

    return res.json({ distributors });
  } catch (err) {
    console.error('[admin/distributors GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load distributors.' });
  }
});

// POST /api/admin/distributors/:userId/approve
router.post('/distributors/:userId/approve', async (req, res) => {
  try {
    const adminId = req.user.id;
    const targetUserId = req.params.userId;

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', targetUserId)
      .maybeSingle();
    if (!profile || profile.role !== 'distributor') {
      return res.status(404).json({ error: 'Distributor account not found.' });
    }

    const { data: updatedProfile, error } = await supabaseAdmin
      .from('profiles')
      .update({ verification_status: 'verified' })
      .eq('id', targetUserId)
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });

    await supabaseAdmin
      .from('distributors')
      .update({ verification_status: 'approved', rejection_reason: '', reviewed_by: adminId, reviewed_at: new Date().toISOString() })
      .eq('user_id', targetUserId)
      .then((r) => {
        if (isMissingColumnError(r.error)) return null;
        return r;
      });

    await logAdminAction({
      adminId,
      action: 'distributor_approved',
      targetUserId,
      targetRole: 'distributor',
      metadata: { distributorName: profile.full_name },
    });

    await notifyUser(
      targetUserId,
      'Distributor Application Approved',
      'Your distributor account has been approved by Udyora Admin.',
      'distributor_approved'
    );

    return res.json({ ok: true, user: updatedProfile, approvalStatus: 'approved' });
  } catch (err) {
    console.error('[admin/distributors approve] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to approve distributor.' });
  }
});

// POST /api/admin/distributors/:userId/reject
router.post('/distributors/:userId/reject', async (req, res) => {
  try {
    const adminId = req.user.id;
    const targetUserId = req.params.userId;
    const reason = String(req.body?.reason || '').trim();
    if (!reason || reason.length < 5) {
      return res.status(400).json({ error: 'Please provide a rejection reason (at least 5 characters).' });
    }

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', targetUserId)
      .maybeSingle();
    if (!profile || profile.role !== 'distributor') {
      return res.status(404).json({ error: 'Distributor account not found.' });
    }

    const { data: updatedProfile, error } = await supabaseAdmin
      .from('profiles')
      .update({ verification_status: 'rejected' })
      .eq('id', targetUserId)
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });

    await supabaseAdmin
      .from('distributors')
      .update({ verification_status: 'rejected', rejection_reason: reason, reviewed_by: adminId, reviewed_at: new Date().toISOString() })
      .eq('user_id', targetUserId)
      .then((r) => {
        if (isMissingColumnError(r.error)) return null;
        return r;
      });

    await logAdminAction({
      adminId,
      action: 'distributor_rejected',
      targetUserId,
      targetRole: 'distributor',
      reason,
      metadata: { distributorName: profile.full_name },
    });

    await notifyUser(
      targetUserId,
      'Distributor Application Rejected',
      `Your distributor application was not approved. Reason: ${reason}`,
      'distributor_rejected'
    );

    return res.json({ ok: true, user: updatedProfile, approvalStatus: 'rejected', rejectionReason: reason });
  } catch (err) {
    console.error('[admin/distributors reject] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to reject distributor.' });
  }
});

// GET /api/admin/users — directory of all registered users
router.get('/users', async (req, res) => {
  try {
    const roleFilter = String(req.query.role || 'all').toLowerCase();
    const statusFilter = String(req.query.status || 'all').toLowerCase();
    const search = String(req.query.search || '').trim().toLowerCase();

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, phone, role, state, district, city, verification_status, created_at')
      .order('created_at', { ascending: false });
    if (error) return res.status(400).json({ error: error.message });

    const users = (data || [])
      .map((p) => ({
        id: p.id,
        fullName: p.full_name || 'User',
        email: p.email || '',
        phone: p.phone || '',
        role: p.role,
        location: [p.city, p.district, p.state].filter(Boolean).join(', '),
        accountStatus: normalizeStatus(p.verification_status, p.role),
        createdAt: p.created_at,
      }))
      .filter((u) => {
        if (roleFilter !== 'all' && u.role !== roleFilter) return false;
        if (statusFilter !== 'all' && u.accountStatus !== statusFilter) return false;
        if (search) {
          const hay = `${u.fullName} ${u.email} ${u.phone} ${u.role} ${u.location}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

    return res.json({ users });
  } catch (err) {
    console.error('[admin/users GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load users.' });
  }
});

// GET /api/admin/notifications — admin's own notifications + audit trail
router.get('/notifications', async (req, res) => {
  try {
    const [notRes, auditRes] = await Promise.all([
      supabaseAdmin.from('notifications').select('*').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(50),
      supabaseAdmin.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(50),
    ]);
    return res.json({
      notifications: notRes.data || [],
      auditLogs: isMissingTableError(auditRes.error) ? [] : auditRes.data || [],
      auditSchemaReady: !isMissingTableError(auditRes.error),
    });
  } catch (err) {
    console.error('[admin/notifications GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load admin notifications.' });
  }
});

export default router;
