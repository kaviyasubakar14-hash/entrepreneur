import express from 'express';
import crypto from 'node:crypto';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { createLocalizedNotification } from '../services/languageService.js';
import { BUSINESS_DOMAINS, findDomainByIdOrLabel, getDomainMeta } from '../../shared/complianceEngine.js';
import { processBookingRefund } from './paymentRoutes.js';

const router = express.Router();

export function resolveExplicitDomainId(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();
  const exact = BUSINESS_DOMAINS.find(
    (d) => d.id === lower || d.label.toLowerCase() === lower
  );
  if (exact) return exact.id;
  const meta = findDomainByIdOrLabel(raw);
  return meta?.id || null;
}

export function normalizeSecondaryDomains(rawList, primaryDomainId) {
  const list = Array.isArray(rawList) ? rawList : [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const id = resolveExplicitDomainId(item);
    if (id && id !== primaryDomainId && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export async function syncMentorDomains(client, mentorId, primaryDomainId, secondaryDomainIds = []) {
  if (!client || !mentorId || !primaryDomainId) return;
  const cleanSecondary = normalizeSecondaryDomains(secondaryDomainIds, primaryDomainId);
  const rows = [
    { mentor_id: mentorId, domain_id: primaryDomainId, is_primary: true },
    ...cleanSecondary.map((domId) => ({
      mentor_id: mentorId,
      domain_id: domId,
      is_primary: false,
    })),
  ];

  const delRes = await client.from('mentor_domains').delete().eq('mentor_id', mentorId);
  if (delRes?.error && ['42P01', 'PGRST205'].includes(delRes.error.code)) {
    return;
  }
  const insRes = await client.from('mentor_domains').insert(rows);
  if (insRes?.error && !['42P01', 'PGRST205'].includes(insRes.error.code)) {
    console.warn('[mentor_domains sync] warning:', insRes.error.message);
  }
}

const ACTIVE_SLOT_STATUSES = [
  'pending',
  'accepted',
  'accepted_awaiting_payment',
  'confirmed',
  'reschedule_requested',
];

const DEFAULT_CANCELLATION_POLICY =
  'Free cancellation or reschedule at least 24 hours before the scheduled session. Paid bookings cancelled before session completion are automatically refunded to source.';

function normalizeSlotKey(date, time) {
  return `${String(date || '').trim()}|${String(time || '').trim().toLowerCase()}`;
}

function parseSlotDateTime(dateStr, timeStr) {
  if (!dateStr) return null;
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [y, m, d] = parts;
  let hours = 23;
  let minutes = 59;
  if (timeStr && typeof timeStr === 'string') {
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (match) {
      hours = Number(match[1]);
      minutes = Number(match[2]);
      const mer = (match[3] || '').toUpperCase();
      if (mer === 'PM' && hours < 12) hours += 12;
      if (mer === 'AM' && hours === 12) hours = 0;
    }
  }
  return new Date(y, m - 1, d, hours, minutes, 0, 0);
}

function isSlotInFuture(dateStr, timeStr) {
  const dt = parseSlotDateTime(dateStr, timeStr);
  return Boolean(dt && !Number.isNaN(dt.getTime()) && dt.getTime() > Date.now());
}

function mapVerification(rawStatus) {
  if (rawStatus === 'verified' || rawStatus === 'approved') return 'approved';
  if (rawStatus === 'rejected') return 'rejected';
  return 'pending';
}

function getInitials(name = 'MN') {
  return (
    String(name || 'MN')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'MN'
  );
}

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(String(value || '').trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateMeetingPayload(body = {}) {
  const mode = String(body.meetingMode || body.meeting_mode || '').trim();
  if (mode !== 'online' && mode !== 'in_person') {
    return {
      ok: false,
      error: 'Meeting mode must be either Online or In-person when accepting a booking.',
    };
  }

  const instructions = String(body.meetingInstructions ?? body.meeting_instructions ?? '').trim();

  if (mode === 'online') {
    const platform = String(body.meetingPlatform ?? body.meeting_platform ?? '').trim();
    const url = String(body.meetingUrl ?? body.meeting_url ?? '').trim();
    if (!platform) {
      return { ok: false, error: 'Select a video conferencing platform for online sessions.' };
    }
    if (!isValidHttpUrl(url)) {
      return {
        ok: false,
        error: 'Provide a valid meeting URL starting with https:// or http://.',
      };
    }
    return {
      ok: true,
      fields: {
        meeting_mode: 'online',
        meeting_platform: platform,
        meeting_url: url,
        meeting_venue_name: '',
        meeting_address: '',
        meeting_city: '',
        meeting_instructions: instructions,
      },
    };
  }

  const venueName = String(body.meetingVenueName ?? body.meeting_venue_name ?? '').trim();
  const address = String(body.meetingAddress ?? body.meeting_address ?? '').trim();
  const city = String(body.meetingCity ?? body.meeting_city ?? '').trim();
  if (!venueName || !address || !city) {
    return {
      ok: false,
      error: 'Venue name, complete address, and city are required for in-person sessions.',
    };
  }
  return {
    ok: true,
    fields: {
      meeting_mode: 'in_person',
      meeting_platform: '',
      meeting_url: '',
      meeting_venue_name: venueName,
      meeting_address: address,
      meeting_city: city,
      meeting_instructions: instructions,
    },
  };
}

function mapMentorRow(row, activeBookings = [], { includePrivate = false } = {}) {
  const prof = row.profiles || {};
  const relationDomains = Array.isArray(row.mentor_domains) ? row.mentor_domains : [];

  const primaryRel = relationDomains.find((d) => d.is_primary);
  const domainId =
    resolveExplicitDomainId(primaryRel?.domain_id) ||
    resolveExplicitDomainId(row.business_domain) ||
    'other';

  const secondaryFromRel = relationDomains
    .filter((d) => !d.is_primary)
    .map((d) => d.domain_id);
  const secondaryDomains = normalizeSecondaryDomains(
    secondaryFromRel.length > 0 ? secondaryFromRel : row.secondary_domains,
    domainId
  );
  const domainIds = [domainId, ...secondaryDomains];
  const domains = domainIds.map((id, idx) => ({
    id,
    label: getDomainMeta(id)?.label || 'Other',
    isPrimary: idx === 0,
  }));

  const rawSlots = Array.isArray(row.available_slots) ? row.available_slots : [];

  const reservedKeys = new Set(
    activeBookings
      .filter((b) => b.mentor_id === row.id && ACTIVE_SLOT_STATUSES.includes(b.request_status))
      .map((b) => normalizeSlotKey(b.session_date, b.session_time))
  );

  const slotsWithStatus = rawSlots.map((s) => ({
    ...s,
    isBooked: Boolean(s.isBooked) || reservedKeys.has(normalizeSlotKey(s.date, s.time)),
  }));

  const fullName = String(row.display_name || prof.full_name || 'Mentor').trim() || 'Mentor';
  const verificationStatus = mapVerification(row.verification_status || prof.verification_status);

  return {
    id: row.id,
    ...(includePrivate ? { ownerUserId: row.user_id, email: prof.email || '', phone: prof.phone || '' } : {}),
    name: fullName,
    initials: getInitials(fullName),
    businessDomain: domainId,
    businessDomainLabel: getDomainMeta(domainId)?.label || 'Other',
    secondaryDomains,
    domainIds,
    domains,
    roleTitle:
      row.role_title ||
      (row.organization ? `${row.expertise || 'Mentor'} · ${row.organization}` : row.expertise || 'Business Mentor'),
    expertise: row.expertise || 'General Business Advisory',
    experienceYears: Number(row.experience) || 0,
    organization: row.organization || '',
    languages: Array.isArray(row.languages) && row.languages.length ? row.languages : ['English'],
    location: row.location || [prof.city, prof.state].filter(Boolean).join(', ') || 'India',
    sessionPrice: Number(row.session_price ?? 1200) || 1200,
    rating: Number(row.rating ?? 5.0) || 5.0,
    reviewCount: Number(row.review_count ?? 0) || 0,
    verificationStatus,
    isVerified: verificationStatus === 'approved',
    rejectionReason: row.rejection_reason || '',
    reviewedAt: row.reviewed_at || null,
    availabilityStatus: row.availability || 'Available this week',
    availableSlots: slotsWithStatus,
    background: row.description || prof.bio || '',
    qualifications: Array.isArray(row.qualifications) ? row.qualifications : [],
    areasOfGuidance: Array.isArray(row.areas_of_guidance) ? row.areas_of_guidance : [],
    createdAt: row.created_at,
  };
}

function mapBookingRow(row, mentorsById = {}) {
  const mentorInfo = row.mentor || mentorsById[row.mentor_id] || {};
  const mentorProf = mentorInfo.profiles || {};
  const founderProf = row.founder || {};

  let status = row.request_status || 'pending';
  if (status === 'accepted') {
    status = row.payment_status === 'paid' ? 'confirmed' : 'accepted_awaiting_payment';
  }

  return {
    id: row.id,
    bookingId: row.booking_code || `BK-${String(row.id).slice(0, 6).toUpperCase()}`,
    mentorId: row.mentor_id,
    mentorUserId: row.mentor_user_id || mentorInfo.user_id || null,
    mentorName: row.mentor_name || mentorProf.full_name || 'Mentor',
    mentorProfile: {
      expertise: mentorInfo.expertise || '',
      roleTitle: mentorInfo.role_title || '',
      organization: mentorInfo.organization || '',
      experienceYears: Number(mentorInfo.experience || 0),
      location: mentorInfo.location || [mentorProf.city, mentorProf.state].filter(Boolean).join(', '),
      businessDomainLabel: getDomainMeta(mentorInfo.business_domain || '').label,
      email: mentorProf.email || '',
    },
    founderId: row.founder_id,
    founderName: row.founder_name || founderProf.full_name || 'Founder',
    founderBusiness: row.founder_business || 'Venture Partner',
    founderProfile: {
      email: founderProf.email || '',
      city: founderProf.city || '',
      state: founderProf.state || '',
    },
    date: row.session_date || '',
    time: row.session_time || '',
    sessionDurationMinutes: Number(row.session_duration_minutes || 45),
    topic: row.topic || row.message || '',
    notes: row.notes || '',
    sessionPrice: Number(row.session_price ?? mentorInfo.session_price ?? 0) || 0,
    platformFee: 0,
    status,
    meetingMode: row.meeting_mode || '',
    meetingPlatform: row.meeting_platform || '',
    meetingUrl: row.meeting_url || '',
    meetingVenueName: row.meeting_venue_name || '',
    meetingAddress: row.meeting_address || '',
    meetingCity: row.meeting_city || '',
    meetingInstructions: row.meeting_instructions || '',
    paymentId: row.payment_id || null,
    paymentStatus: row.payment_status || 'pending',
    paymentTransactionId: row.payment_transaction_id || '',
    paidAt: row.paid_at || null,
    cancellationPolicy: row.cancellation_policy || DEFAULT_CANCELLATION_POLICY,
    rescheduleInfo: row.reschedule_info || null,
    history: Array.isArray(row.history) ? row.history : [],
    review: row.review || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function releaseMentorSlot(mentorId, date, time) {
  if (!mentorId || !date || !time) return;
  const { data: mentorRow } = await supabaseAdmin
    .from('mentors')
    .select('available_slots')
    .eq('id', mentorId)
    .maybeSingle();
  if (Array.isArray(mentorRow?.available_slots)) {
    const key = normalizeSlotKey(date, time);
    const updated = mentorRow.available_slots.map((s) =>
      normalizeSlotKey(s.date, s.time) === key ? { ...s, isBooked: false } : s
    );
    await supabaseAdmin.from('mentors').update({ available_slots: updated }).eq('id', mentorId);
  }
}

async function reserveMentorSlot(mentorId, date, time) {
  if (!mentorId || !date || !time) return;
  const { data: mentorRow } = await supabaseAdmin
    .from('mentors')
    .select('available_slots')
    .eq('id', mentorId)
    .maybeSingle();
  if (Array.isArray(mentorRow?.available_slots)) {
    const key = normalizeSlotKey(date, time);
    const updated = mentorRow.available_slots.map((s) =>
      normalizeSlotKey(s.date, s.time) === key ? { ...s, isBooked: true } : s
    );
    await supabaseAdmin.from('mentors').update({ available_slots: updated }).eq('id', mentorId);
  }
}

async function emitUpcomingSessionReminders(rows = []) {
  const nowMs = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;

  for (const row of rows) {
    if (row.request_status !== 'confirmed' || row.reminder_sent) continue;
    const dt = parseSlotDateTime(row.session_date, row.session_time);
    if (!dt) continue;
    const diff = dt.getTime() - nowMs;
    if (diff > 0 && diff <= oneDayMs) {
      await supabaseAdmin
        .from('mentor_requests')
        .update({ reminder_sent: true })
        .eq('id', row.id);
      row.reminder_sent = true;

      const params = {
        bookingCode: row.booking_code || row.id,
        date: row.session_date,
        time: row.session_time,
      };
      if (row.founder_id) {
        await createLocalizedNotification(supabaseAdmin, {
          userId: row.founder_id,
          templateKey: 'sessionApproaching',
          params,
        });
      }
      if (row.mentor_user_id) {
        await createLocalizedNotification(supabaseAdmin, {
          userId: row.mentor_user_id,
          templateKey: 'sessionApproaching',
          params,
        });
      }
    }
  }
}

// GET /api/mentors (Discovery: all registered non-rejected mentors via Supabase + mentor_domains RLS)
router.get('/', requireAuth, async (req, res) => {
  try {
    const {
      domain = '',
      includeAllDomains = 'false',
      verificationStatus = 'all',
      search = '',
      q = '',
      expertise = '',
      language = '',
      location = '',
    } = req.query || {};

    const dbClient = req.db || supabaseAdmin;

    let mentorsRes = await dbClient
      .from('mentors')
      .select('*, mentor_domains(id, domain_id, is_primary)')
      .order('created_at', { ascending: false });

    // Graceful fallback if mentor_domains migration hasn't been executed on remote Supabase yet
    if (mentorsRes.error && ['42P01', 'PGRST200', 'PGRST205', '42703'].includes(mentorsRes.error.code)) {
      mentorsRes = await dbClient
        .from('mentors')
        .select('*')
        .order('created_at', { ascending: false });
    }

    if (mentorsRes.error) return res.status(400).json({ error: mentorsRes.error.message });

    const { data: bookingsData } = await supabaseAdmin
      .from('mentor_requests')
      .select('id, mentor_id, session_date, session_time, request_status');

    const activeBookings = bookingsData || [];
    const rawMentors = mentorsRes.data || [];

    // Backfill only non-private display_name & verification_status if any legacy row lacked migration backfill
    const needsPublicMeta = rawMentors.some((m) => !m.display_name || !m.verification_status);
    if (needsPublicMeta && rawMentors.length > 0) {
      const uids = rawMentors.map((m) => m.user_id).filter(Boolean);
      const { data: safeProfs } = await supabaseAdmin
        .from('profiles')
        .select('id, full_name, verification_status')
        .in('id', uids);
      const byUid = new Map((safeProfs || []).map((p) => [p.id, p]));
      for (const m of rawMentors) {
        const p = byUid.get(m.user_id);
        if (p) {
          if (!m.display_name) m.display_name = p.full_name;
          if (!m.verification_status) m.verification_status = p.verification_status;
        }
      }
    }

    // Strictly show only approved mentors in discovery, while letting an owning mentor
    // see their own pending/rejected profile & status (and admins see all).
    const callerRole = req.profile?.role || req.user?.user_metadata?.role || '';
    const uniqueById = new Map();
    for (const row of rawMentors) {
      const mapped = mapMentorRow(row, activeBookings, {
        includePrivate: row.user_id === req.user.id || callerRole === 'admin',
      });
      const isOwner = row.user_id === req.user.id;
      const isVisible =
        callerRole === 'admin' || isOwner || mapped.verificationStatus === 'approved';
      if (isVisible && !uniqueById.has(mapped.id)) {
        uniqueById.set(mapped.id, mapped);
      }
    }
    const allEligible = Array.from(uniqueById.values());

    // Domain counts computed strictly from eligible mentor_domains database relationships
    const domainCounts = {};
    for (const dom of BUSINESS_DOMAINS) {
      domainCounts[dom.id] = 0;
    }
    for (const m of allEligible) {
      const seenForMentor = new Set(m.domainIds || [m.businessDomain]);
      for (const dId of seenForMentor) {
        if (dId in domainCounts) {
          domainCounts[dId] += 1;
        } else if (dId) {
          domainCounts[dId] = (domainCounts[dId] || 0) + 1;
        }
      }
    }

    let list = [...allEligible];

    if (verificationStatus === 'verified' || verificationStatus === 'approved') {
      list = list.filter((m) => m.verificationStatus === 'approved');
    } else if (verificationStatus === 'pending') {
      list = list.filter((m) => m.verificationStatus === 'pending');
    }

    const requestedDomain = String(domain || '').trim();
    if (
      requestedDomain &&
      requestedDomain.toLowerCase() !== 'all' &&
      includeAllDomains !== 'true'
    ) {
      const targetId = resolveExplicitDomainId(requestedDomain) || requestedDomain;
      list = list.filter((m) => (m.domainIds || [m.businessDomain]).includes(targetId));
    }

    const searchNeedle = String(search || q || '').trim().toLowerCase();
    if (searchNeedle) {
      list = list.filter((m) => {
        const domainText = (m.domains || []).map((d) => d.label).join(' ');
        return (
          m.name.toLowerCase().includes(searchNeedle) ||
          m.expertise.toLowerCase().includes(searchNeedle) ||
          (m.roleTitle || '').toLowerCase().includes(searchNeedle) ||
          (m.background || '').toLowerCase().includes(searchNeedle) ||
          (m.organization || '').toLowerCase().includes(searchNeedle) ||
          domainText.toLowerCase().includes(searchNeedle)
        );
      });
    }

    const expFilter = String(expertise || '').trim();
    if (expFilter && expFilter.toLowerCase() !== 'all') {
      list = list.filter((m) => m.expertise === expFilter);
    }

    const langFilter = String(language || '').trim();
    if (langFilter && langFilter.toLowerCase() !== 'all') {
      list = list.filter((m) => (m.languages || []).includes(langFilter));
    }

    const locFilter = String(location || '').trim();
    if (locFilter && locFilter.toLowerCase() !== 'all') {
      list = list.filter((m) => m.location === locFilter);
    }

    list.sort((a, b) => {
      if (a.verificationStatus !== b.verificationStatus) {
        return a.verificationStatus === 'approved' ? -1 : 1;
      }
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });

    return res.json({
      mentors: list,
      domainCounts,
      totalEligible: allEligible.length,
    });
  } catch (err) {
    console.error('[mentors GET /] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load mentors.' });
  }
});

// GET /api/mentors/me (mentor role only)
router.get('/me', requireAuth, requireRole('mentor', 'admin'), async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('mentors')
    .select('*, mentor_domains(id, domain_id, is_primary), profiles!mentors_user_id_fkey(id, full_name, email, phone, city, state, district, bio, preferred_language, verification_status)')
    .eq('user_id', req.user.id)
    .maybeSingle();

  if (error) return res.status(400).json({ error: error.message });
  if (!data) return res.json({ mentor: null });
  const { data: reqs } = await supabaseAdmin
    .from('mentor_requests')
    .select('id, mentor_id, session_date, session_time, request_status')
    .eq('mentor_id', data.id);
  return res.json({ mentor: mapMentorRow(data, reqs || [], { includePrivate: true }) });
});

// PUT /api/mentors/me (mentor updates their own profile & expertise)
router.put('/me', requireAuth, requireRole('mentor', 'admin'), async (req, res) => {
  try {
    const b = req.body || {};
    const { data: existingMentor } = await supabaseAdmin
      .from('mentors')
      .select('id, business_domain, secondary_domains')
      .eq('user_id', req.user.id)
      .maybeSingle();

    const resolvedPrimaryId = b.businessDomain !== undefined
      ? resolveExplicitDomainId(b.businessDomain) || 'other'
      : resolveExplicitDomainId(existingMentor?.business_domain) || 'other';

    const cleanSecondary =
      b.secondaryDomains !== undefined
        ? normalizeSecondaryDomains(b.secondaryDomains, resolvedPrimaryId)
        : normalizeSecondaryDomains(existingMentor?.secondary_domains, resolvedPrimaryId);

    let updatedDisplayName;
    if (b.name) {
      updatedDisplayName = String(b.name).trim();
      await supabaseAdmin
        .from('profiles')
        .update({ full_name: updatedDisplayName })
        .eq('id', req.user.id);
    }

    const payload = {
      user_id: req.user.id,
      ...(updatedDisplayName ? { display_name: updatedDisplayName } : {}),
      ...(b.businessDomain !== undefined ? { business_domain: resolvedPrimaryId } : {}),
      ...(b.secondaryDomains !== undefined || b.businessDomain !== undefined
        ? { secondary_domains: cleanSecondary }
        : {}),
      ...(b.roleTitle !== undefined ? { role_title: String(b.roleTitle).trim() } : {}),
      ...(b.expertise !== undefined ? { expertise: String(b.expertise).trim() } : {}),
      ...(b.experience !== undefined || b.experienceYears !== undefined
        ? { experience: Math.max(0, Number(b.experience ?? b.experienceYears) || 0) }
        : {}),
      ...(b.description !== undefined || b.background !== undefined
        ? { description: String(b.description ?? b.background).trim() }
        : {}),
      ...(b.organization !== undefined ? { organization: String(b.organization).trim() } : {}),
      ...(b.availability !== undefined || b.availabilityStatus !== undefined
        ? { availability: String(b.availability ?? b.availabilityStatus).trim() }
        : {}),
      ...(b.location !== undefined ? { location: String(b.location).trim() } : {}),
      ...(b.languages !== undefined ? { languages: Array.isArray(b.languages) ? b.languages : ['English'] } : {}),
      ...(b.sessionPrice !== undefined ? { session_price: Math.max(100, Number(b.sessionPrice) || 1200) } : {}),
      ...(b.qualifications !== undefined ? { qualifications: Array.isArray(b.qualifications) ? b.qualifications : [] } : {}),
      ...(b.areasOfGuidance !== undefined ? { areas_of_guidance: Array.isArray(b.areasOfGuidance) ? b.areasOfGuidance : [] } : {}),
    };

    const { data, error } = await supabaseAdmin
      .from('mentors')
      .upsert(payload, { onConflict: 'user_id' })
      .select('*, mentor_domains(id, domain_id, is_primary), profiles!mentors_user_id_fkey(id, full_name, email, phone, city, state, district, bio, preferred_language, verification_status)')
      .single();

    if (error) return res.status(400).json({ error: error.message });

    await syncMentorDomains(supabaseAdmin, data.id, resolvedPrimaryId, cleanSecondary);
    const { data: refreshed } = await supabaseAdmin
      .from('mentors')
      .select('*, mentor_domains(id, domain_id, is_primary), profiles!mentors_user_id_fkey(id, full_name, email, phone, city, state, district, bio, preferred_language, verification_status)')
      .eq('id', data.id)
      .single();

    return res.json({ mentor: mapMentorRow(refreshed || data, [], { includePrivate: true }) });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Unable to update mentor profile.' });
  }
});

// POST /api/mentors/me/slots
router.post('/me/slots', requireAuth, requireRole('mentor', 'admin'), async (req, res) => {
  try {
    const { date, time } = req.body || {};
    if (!isSlotInFuture(date, time)) {
      return res.status(400).json({ error: 'Availability slots must be in the future.' });
    }
    const { data: myMentor, error: fetchErr } = await supabaseAdmin
      .from('mentors')
      .select('*, profiles!mentors_user_id_fkey(id, full_name, email, phone, city, state, district, bio, preferred_language, verification_status)')
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (fetchErr || !myMentor) {
      return res.status(404).json({ error: 'Mentor profile not found.' });
    }

    const existingSlots = Array.isArray(myMentor.available_slots) ? myMentor.available_slots : [];
    const targetKey = normalizeSlotKey(date, time);
    if (existingSlots.some((s) => normalizeSlotKey(s.date, s.time) === targetKey)) {
      return res.status(409).json({ error: 'This date and time slot already exists.' });
    }

    const nextSlots = [
      ...existingSlots,
      {
        id: `s-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        date: String(date).trim(),
        time: String(time).trim(),
        isBooked: false,
      },
    ];

    const { data: updated, error: updErr } = await supabaseAdmin
      .from('mentors')
      .update({ available_slots: nextSlots })
      .eq('id', myMentor.id)
      .select('*, profiles!mentors_user_id_fkey(id, full_name, email, phone, city, state, district, bio, preferred_language, verification_status)')
      .single();

    if (updErr) return res.status(400).json({ error: updErr.message });
    return res.status(201).json({ mentor: mapMentorRow(updated, [], { includePrivate: true }) });
  } catch {
    return res.status(500).json({ error: 'Unable to add availability slot.' });
  }
});

// DELETE /api/mentors/me/slots/:slotId
router.delete('/me/slots/:slotId', requireAuth, requireRole('mentor', 'admin'), async (req, res) => {
  try {
    const { data: myMentor } = await supabaseAdmin
      .from('mentors')
      .select('*')
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (!myMentor) return res.status(404).json({ error: 'Mentor profile not found.' });
    const existingSlots = Array.isArray(myMentor.available_slots) ? myMentor.available_slots : [];
    const target = existingSlots.find((s) => s.id === req.params.slotId);
    if (!target) return res.status(404).json({ error: 'Slot not found.' });

    const { data: activeBookings } = await supabaseAdmin
      .from('mentor_requests')
      .select('id, session_date, session_time, request_status')
      .eq('mentor_id', myMentor.id);

    const isReserved =
      target.isBooked ||
      (activeBookings || []).some(
        (b) =>
          ACTIVE_SLOT_STATUSES.includes(b.request_status) &&
          normalizeSlotKey(b.session_date, b.session_time) === normalizeSlotKey(target.date, target.time)
      );
    if (isReserved) {
      return res.status(409).json({ error: 'Cannot remove a slot that has an active booking.' });
    }

    const nextSlots = existingSlots.filter((s) => s.id !== req.params.slotId);
    const { data: updated, error } = await supabaseAdmin
      .from('mentors')
      .update({ available_slots: nextSlots })
      .eq('id', myMentor.id)
      .select('*, profiles!mentors_user_id_fkey(id, full_name, email, phone, city, state, district, bio, preferred_language, verification_status)')
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ mentor: mapMentorRow(updated, [], { includePrivate: true }) });
  } catch {
    return res.status(500).json({ error: 'Unable to remove slot.' });
  }
});

// GET /api/mentor-requests (mounted under /api in server.js)
router.get('/requests', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const role = req.profile?.role;

    if (role === 'mentor') {
      const { data: myMentor } = await supabaseAdmin
        .from('mentors')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle();

      if (!myMentor) return res.json({ requests: [], bookings: [] });

      const { data, error } = await supabaseAdmin
        .from('mentor_requests')
        .select('*, founder:profiles!mentor_requests_founder_id_fkey(id, full_name, email, city, state)')
        .eq('mentor_id', myMentor.id)
        .order('created_at', { ascending: false });

      if (error) return res.status(400).json({ error: error.message });
      await emitUpcomingSessionReminders(data || []);
      const bookings = (data || []).map((r) => mapBookingRow(r));
      return res.json({ requests: data || [], bookings });
    }

    const { data, error } = await supabaseAdmin
      .from('mentor_requests')
      .select('*, mentor:mentors(id, user_id, business_domain, role_title, organization, expertise, experience, availability, location, session_price, profiles!mentors_user_id_fkey(id, full_name, email, city, state))')
      .eq('founder_id', userId)
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    await emitUpcomingSessionReminders(data || []);
    const bookings = (data || []).map((r) => mapBookingRow(r));
    return res.json({ requests: data || [], bookings });
  } catch (err) {
    console.error('[mentor-requests GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to fetch mentor bookings.' });
  }
});

// POST /api/mentor-requests (founders only: book a mentor slot)
router.post('/requests', requireAuth, requireRole('founder', 'admin'), async (req, res) => {
  try {
    const {
      mentorId,
      date,
      time,
      topic = '',
      notes = '',
      message = '',
      sessionDurationMinutes = 45,
    } = req.body || {};

    if (!mentorId) {
      return res.status(400).json({ error: 'mentorId is required.' });
    }
    const cleanTopic = String(topic || message || '').trim();
    if (cleanTopic.length < 5) {
      return res.status(400).json({ error: 'Provide a session topic (at least 5 characters).' });
    }
    if (!date || !time || !isSlotInFuture(date, time)) {
      return res.status(400).json({ error: 'Choose an available future date and time slot.' });
    }

    const { data: mentorRow, error: mErr } = await supabaseAdmin
      .from('mentors')
      .select('*, profiles!mentors_user_id_fkey(id, full_name, verification_status)')
      .eq('id', mentorId)
      .maybeSingle();

    if (mErr || !mentorRow) {
      return res.status(404).json({ error: 'Selected mentor was not found.' });
    }
    if (mentorRow.profiles?.verification_status === 'rejected') {
      return res.status(403).json({ error: 'Rejected mentors cannot accept bookings.' });
    }

    const targetKey = normalizeSlotKey(date, time);
    const { data: existingBookings } = await supabaseAdmin
      .from('mentor_requests')
      .select('id, session_date, session_time, request_status')
      .eq('mentor_id', mentorId);

    const hasConflict = (existingBookings || []).some(
      (b) =>
        ACTIVE_SLOT_STATUSES.includes(b.request_status) &&
        normalizeSlotKey(b.session_date, b.session_time) === targetKey
    );

    const slots = Array.isArray(mentorRow.available_slots) ? mentorRow.available_slots : [];
    const matchingSlot = slots.find((s) => normalizeSlotKey(s.date, s.time) === targetKey);
    if (hasConflict || (matchingSlot && matchingSlot.isBooked)) {
      return res.status(409).json({
        error: 'This date and time slot is already booked. Please choose another available slot.',
      });
    }

    const { data: founderProf } = await supabaseAdmin
      .from('founder_profiles')
      .select('business_name')
      .eq('user_id', req.user.id)
      .maybeSingle();

    const bookingCode = `BK-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date().toISOString();
    const insertPayload = {
      id: crypto.randomUUID(),
      booking_code: bookingCode,
      founder_id: req.user.id,
      mentor_id: mentorId,
      mentor_user_id: mentorRow.user_id,
      session_date: String(date).trim(),
      session_time: String(time).trim(),
      session_duration_minutes: Math.max(15, Math.min(180, Number(sessionDurationMinutes) || 45)),
      topic: cleanTopic,
      message: cleanTopic,
      notes: String(notes || '').trim(),
      session_price: Number(mentorRow.session_price ?? 1200) || 1200,
      founder_name: req.profile?.full_name || 'Founder',
      founder_business: founderProf?.business_name || req.profile?.full_name || 'Founder Venture',
      mentor_name: mentorRow.profiles?.full_name || 'Mentor',
      meeting_mode: '',
      meeting_platform: '',
      meeting_url: '',
      meeting_venue_name: '',
      meeting_address: '',
      meeting_city: '',
      meeting_instructions: '',
      payment_id: null,
      payment_status: 'pending',
      payment_transaction_id: '',
      paid_at: null,
      cancellation_policy: DEFAULT_CANCELLATION_POLICY,
      reschedule_info: null,
      reminder_sent: false,
      history: [
        {
          status: 'pending',
          by: req.profile?.full_name || 'Founder',
          note: `Session requested for ${date} at ${time} (${cleanTopic})`,
          at: now,
        },
      ],
      request_status: 'pending',
    };

    const { data, error } = await supabaseAdmin
      .from('mentor_requests')
      .insert(insertPayload)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });

    if (matchingSlot) {
      await reserveMentorSlot(mentorId, date, time);
    }

    if (mentorRow.user_id) {
      await createLocalizedNotification(supabaseAdmin, {
        userId: mentorRow.user_id,
        templateKey: 'mentorRequest',
        params: {
          name: req.profile?.full_name || 'A founder',
          topic: cleanTopic,
        },
      });
    }

    return res.status(201).json({ request: data, booking: mapBookingRow(data) });
  } catch (err) {
    console.error('[mentor-requests POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to create booking request.' });
  }
});

// PUT /api/mentor-requests/:id (Accept with required meeting info, Reject, Complete, Cancel with refund)
router.put('/requests/:id', requireAuth, requireRole('founder', 'mentor', 'admin'), async (req, res) => {
  try {
    const rawStatus = req.body?.status;
    let status = rawStatus;
    if (rawStatus === 'accepted') status = 'accepted_awaiting_payment';

    const allowed = [
      'pending',
      'accepted_awaiting_payment',
      'confirmed',
      'rejected',
      'completed',
      'cancelled',
    ];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid request status.' });
    }

    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from('mentor_requests')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchErr) return res.status(400).json({ error: fetchErr.message });
    if (!existing) return res.status(404).json({ error: 'Mentor booking request not found.' });

    const role = req.profile?.role;
    if (role === 'founder') {
      if (existing.founder_id !== req.user.id || status !== 'cancelled') {
        return res.status(403).json({ error: 'Founders can only cancel their own mentor bookings.' });
      }
    } else if (role === 'mentor') {
      const { data: myMentor } = await supabaseAdmin
        .from('mentors')
        .select('id')
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (!myMentor || existing.mentor_id !== myMentor.id) {
        return res.status(403).json({ error: 'You can only update bookings assigned to your mentor profile.' });
      }
    }

    const now = new Date().toISOString();
    const updatePatch = {};

    if (status === 'accepted_awaiting_payment') {
      if (existing.request_status !== 'pending') {
        return res.status(400).json({ error: 'Only pending booking requests can be accepted.' });
      }
      const meetingCheck = validateMeetingPayload(req.body);
      if (!meetingCheck.ok) {
        return res.status(400).json({ error: meetingCheck.error });
      }
      Object.assign(updatePatch, meetingCheck.fields, {
        request_status: 'accepted_awaiting_payment',
        payment_status: existing.payment_status === 'paid' ? 'paid' : 'pending',
        history: [
          ...(Array.isArray(existing.history) ? existing.history : []),
          {
            status: 'accepted_awaiting_payment',
            by: req.profile?.full_name || 'Mentor',
            note:
              meetingCheck.fields.meeting_mode === 'online'
                ? `Accepted (${meetingCheck.fields.meeting_platform} Online) — awaiting founder payment.`
                : `Accepted (In-person at ${meetingCheck.fields.meeting_venue_name}, ${meetingCheck.fields.meeting_city}) — awaiting founder payment.`,
            at: now,
          },
        ],
      });
    } else if (status === 'confirmed') {
      // Strictly disallow manually setting 'confirmed' unless payment is verified on the server
      if (existing.payment_status !== 'paid') {
        return res.status(400).json({
          error:
            'Bookings cannot become Confirmed until mentor meeting details are added and Razorpay payment is verified by the backend.',
        });
      }
      updatePatch.request_status = 'confirmed';
    } else if (status === 'completed') {
      if (existing.request_status !== 'confirmed') {
        return res.status(400).json({
          error: 'Only confirmed (paid) mentorship sessions can be marked completed.',
        });
      }
      updatePatch.request_status = 'completed';
      updatePatch.history = [
        ...(Array.isArray(existing.history) ? existing.history : []),
        {
          status: 'completed',
          by: req.profile?.full_name || 'Mentor',
          note: 'Mentorship session marked completed.',
          at: now,
        },
      ];
    } else if (status === 'rejected') {
      if (existing.request_status !== 'pending') {
        return res.status(400).json({ error: 'Only pending requests can be rejected.' });
      }
      updatePatch.request_status = 'rejected';
      updatePatch.history = [
        ...(Array.isArray(existing.history) ? existing.history : []),
        {
          status: 'rejected',
          by: req.profile?.full_name || 'Mentor',
          note: String(req.body?.reason || 'Booking request declined by mentor.').trim(),
          at: now,
        },
      ];
    } else if (status === 'cancelled') {
      if (['completed', 'rejected', 'cancelled'].includes(existing.request_status)) {
        return res.status(400).json({ error: 'This booking can no longer be cancelled.' });
      }
      const cancelReason = String(req.body?.reason || 'Cancelled by participant').trim();
      updatePatch.request_status = 'cancelled';
      updatePatch.history = [
        ...(Array.isArray(existing.history) ? existing.history : []),
        {
          status: 'cancelled',
          by: req.profile?.full_name || role,
          note: cancelReason,
          at: now,
        },
      ];
    }

    const { data, error } = await supabaseAdmin
      .from('mentor_requests')
      .update(updatePatch)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });

    if (status === 'rejected' || status === 'cancelled') {
      await releaseMentorSlot(existing.mentor_id, existing.session_date, existing.session_time);
    }

    // Notifications & auto-refund on paid cancellation
    if (status === 'accepted_awaiting_payment' && existing.founder_id) {
      await createLocalizedNotification(supabaseAdmin, {
        userId: existing.founder_id,
        templateKey: 'bookingAccepted',
        params: {
          mentorName: existing.mentor_name || req.profile?.full_name || 'Mentor',
          bookingCode: existing.booking_code || existing.id,
          mode: updatePatch.meeting_mode === 'online' ? 'Online' : 'In-person',
          amount: existing.session_price || 0,
        },
      });
    } else if (status === 'rejected' && existing.founder_id) {
      await createLocalizedNotification(supabaseAdmin, {
        userId: existing.founder_id,
        templateKey: 'bookingRejected',
        params: {
          mentorName: existing.mentor_name || 'Mentor',
          bookingCode: existing.booking_code || existing.id,
        },
      });
    } else if (status === 'cancelled') {
      let refundNote = '';
      if (existing.payment_status === 'paid') {
        const refRes = await processBookingRefund(data, 'Booking cancelled');
        if (refRes.refunded) {
          refundNote = `Refund initiated (${refRes.refundId}).`;
          data.payment_status = 'refunded';
        }
      }
      const otherUserId = role === 'founder' ? existing.mentor_user_id : existing.founder_id;
      if (otherUserId) {
        await createLocalizedNotification(supabaseAdmin, {
          userId: otherUserId,
          templateKey: 'bookingCancelled',
          params: {
            bookingCode: existing.booking_code || existing.id,
            actor: req.profile?.full_name || role,
            refundNote,
          },
        });
      }
    }

    return res.json({ request: data, booking: mapBookingRow(data) });
  } catch (err) {
    console.error('[mentor-requests PUT] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to update mentor booking.' });
  }
});

// PUT /api/mentor-requests/:id/meeting (mentor saves/updates Online or In-person meeting details)
router.put('/requests/:id/meeting', requireAuth, requireRole('mentor', 'admin'), async (req, res) => {
  try {
    const { data: existing } = await supabaseAdmin
      .from('mentor_requests')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!existing) return res.status(404).json({ error: 'Booking not found.' });
    if (['rejected', 'cancelled', 'completed'].includes(existing.request_status)) {
      return res.status(400).json({ error: 'Meeting details cannot be edited for closed bookings.' });
    }

    if (req.profile?.role === 'mentor') {
      const { data: myMentor } = await supabaseAdmin
        .from('mentors')
        .select('id')
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (!myMentor || existing.mentor_id !== myMentor.id) {
        return res.status(403).json({ error: 'You can only edit meeting details for your own sessions.' });
      }
    }

    const meetingCheck = validateMeetingPayload(req.body);
    if (!meetingCheck.ok) {
      return res.status(400).json({ error: meetingCheck.error });
    }

    const now = new Date().toISOString();
    const nextHistory = [
      ...(Array.isArray(existing.history) ? existing.history : []),
      {
        status: existing.request_status,
        by: req.profile?.full_name || 'Mentor',
        note:
          meetingCheck.fields.meeting_mode === 'online'
            ? `Updated Online meeting (${meetingCheck.fields.meeting_platform})`
            : `Updated In-person venue (${meetingCheck.fields.meeting_venue_name}, ${meetingCheck.fields.meeting_city})`,
        at: now,
      },
    ];

    const { data, error } = await supabaseAdmin
      .from('mentor_requests')
      .update({
        ...meetingCheck.fields,
        history: nextHistory,
      })
      .eq('id', existing.id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });

    if (existing.founder_id) {
      await createLocalizedNotification(supabaseAdmin, {
        userId: existing.founder_id,
        templateKey: 'meetingUpdated',
        params: {
          mentorName: existing.mentor_name || req.profile?.full_name || 'Mentor',
          bookingCode: existing.booking_code || existing.id,
        },
      });
    }

    return res.json({ booking: mapBookingRow(data) });
  } catch {
    return res.status(500).json({ error: 'Unable to update meeting details.' });
  }
});

// POST /api/mentor-requests/:id/reschedule (founder or mentor proposes a new future slot)
router.post('/requests/:id/reschedule', requireAuth, requireRole('founder', 'mentor', 'admin'), async (req, res) => {
  try {
    const { date, time, reason = '' } = req.body || {};
    if (!date || !time || !isSlotInFuture(date, time)) {
      return res.status(400).json({ error: 'Choose a valid future date and time to reschedule.' });
    }

    const { data: existing } = await supabaseAdmin
      .from('mentor_requests')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!existing) return res.status(404).json({ error: 'Booking not found.' });
    const role = req.profile?.role;

    if (role === 'founder' && existing.founder_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to reschedule this booking.' });
    }
    if (role === 'mentor') {
      const { data: myMentor } = await supabaseAdmin
        .from('mentors')
        .select('id')
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (!myMentor || existing.mentor_id !== myMentor.id) {
        return res.status(403).json({ error: 'Not authorized to reschedule this booking.' });
      }
    }

    if (['completed', 'rejected', 'cancelled', 'reschedule_requested'].includes(existing.request_status)) {
      return res.status(400).json({ error: 'Booking is not eligible for rescheduling right now.' });
    }

    const targetKey = normalizeSlotKey(date, time);
    const { data: otherBookings } = await supabaseAdmin
      .from('mentor_requests')
      .select('id, session_date, session_time, request_status')
      .eq('mentor_id', existing.mentor_id);

    const conflict = (otherBookings || []).some(
      (b) =>
        b.id !== existing.id &&
        ACTIVE_SLOT_STATUSES.includes(b.request_status) &&
        normalizeSlotKey(b.session_date, b.session_time) === targetKey
    );
    if (conflict) {
      return res.status(409).json({
        error: 'The requested date and time slot is already booked.',
      });
    }

    const now = new Date().toISOString();
    const rescheduleInfo = {
      previousDate: existing.session_date,
      previousTime: existing.session_time,
      requestedDate: String(date).trim(),
      requestedTime: String(time).trim(),
      reason: String(reason || 'Schedule adjustment requested').trim(),
      requestedBy: role,
      previousStatus: existing.request_status,
      status: 'pending',
      requestedAt: now,
    };

    const nextHistory = [
      ...(Array.isArray(existing.history) ? existing.history : []),
      {
        status: 'reschedule_requested',
        by: req.profile?.full_name || role,
        note: `Requested reschedule from ${existing.session_date} ${existing.session_time} to ${date} ${time}. ${rescheduleInfo.reason}`,
        at: now,
      },
    ];

    const { data, error } = await supabaseAdmin
      .from('mentor_requests')
      .update({
        request_status: 'reschedule_requested',
        reschedule_info: rescheduleInfo,
        history: nextHistory,
      })
      .eq('id', existing.id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });

    const recipientId = role === 'founder' ? existing.mentor_user_id : existing.founder_id;
    if (recipientId) {
      await createLocalizedNotification(supabaseAdmin, {
        userId: recipientId,
        templateKey: 'rescheduleRequested',
        params: {
          bookingCode: existing.booking_code || existing.id,
          actor: req.profile?.full_name || role,
          date,
          time,
        },
      });
    }

    return res.json({ booking: mapBookingRow(data) });
  } catch {
    return res.status(500).json({ error: 'Unable to submit reschedule request.' });
  }
});

// PUT /api/mentor-requests/:id/reschedule-decision (approve or decline reschedule proposal)
router.put('/requests/:id/reschedule-decision', requireAuth, requireRole('founder', 'mentor', 'admin'), async (req, res) => {
  try {
    const decision = String(req.body?.decision || '').trim();
    if (decision !== 'approve' && decision !== 'decline') {
      return res.status(400).json({ error: 'Decision must be approve or decline.' });
    }

    const { data: existing } = await supabaseAdmin
      .from('mentor_requests')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!existing) return res.status(404).json({ error: 'Booking not found.' });
    if (existing.request_status !== 'reschedule_requested' || !existing.reschedule_info) {
      return res.status(400).json({ error: 'No pending reschedule request found.' });
    }

    const role = req.profile?.role;
    if (role !== 'admin' && existing.reschedule_info.requestedBy === role) {
      return res.status(403).json({ error: 'The other party must approve or decline this reschedule request.' });
    }

    const info = existing.reschedule_info;
    const restoredStatus = info.previousStatus || (existing.payment_status === 'paid' ? 'confirmed' : 'accepted_awaiting_payment');
    const now = new Date().toISOString();

    let nextDate = existing.session_date;
    let nextTime = existing.session_time;

    if (decision === 'approve') {
      const targetKey = normalizeSlotKey(info.requestedDate, info.requestedTime);
      const { data: otherBookings } = await supabaseAdmin
        .from('mentor_requests')
        .select('id, session_date, session_time, request_status')
        .eq('mentor_id', existing.mentor_id);

      const conflict = (otherBookings || []).some(
        (b) =>
          b.id !== existing.id &&
          ACTIVE_SLOT_STATUSES.includes(b.request_status) &&
          normalizeSlotKey(b.session_date, b.session_time) === targetKey
      );
      if (conflict) {
        return res.status(409).json({ error: 'Requested slot is no longer available.' });
      }
      nextDate = info.requestedDate;
      nextTime = info.requestedTime;
      await releaseMentorSlot(existing.mentor_id, existing.session_date, existing.session_time);
      await reserveMentorSlot(existing.mentor_id, nextDate, nextTime);
    }

    const updatedInfo = {
      ...info,
      status: decision === 'approve' ? 'approved' : 'declined',
      decidedBy: req.profile?.full_name || role,
      decidedAt: now,
    };

    const nextHistory = [
      ...(Array.isArray(existing.history) ? existing.history : []),
      {
        status: restoredStatus,
        by: req.profile?.full_name || role,
        note:
          decision === 'approve'
            ? `Reschedule approved -> new slot ${nextDate} at ${nextTime}`
            : `Reschedule declined — keeping original slot ${existing.session_date} at ${existing.session_time}`,
        at: now,
      },
    ];

    const { data, error } = await supabaseAdmin
      .from('mentor_requests')
      .update({
        session_date: nextDate,
        session_time: nextTime,
        request_status: restoredStatus,
        reschedule_info: updatedInfo,
        reminder_sent: false,
        history: nextHistory,
      })
      .eq('id', existing.id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });

    const params = {
      bookingCode: existing.booking_code || existing.id,
      outcome: decision === 'approve' ? 'approved' : 'declined',
      date: nextDate,
      time: nextTime,
    };
    if (existing.founder_id) {
      await createLocalizedNotification(supabaseAdmin, {
        userId: existing.founder_id,
        templateKey: 'rescheduleUpdated',
        params,
      });
    }
    if (existing.mentor_user_id) {
      await createLocalizedNotification(supabaseAdmin, {
        userId: existing.mentor_user_id,
        templateKey: 'rescheduleUpdated',
        params,
      });
    }

    return res.json({ booking: mapBookingRow(data) });
  } catch {
    return res.status(500).json({ error: 'Unable to process reschedule decision.' });
  }
});

// POST /api/mentor-requests/:id/review (founder rates a completed session)
router.post('/requests/:id/review', requireAuth, requireRole('founder', 'admin'), async (req, res) => {
  try {
    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || '').trim();
    if (!Number.isFinite(rating) || rating < 1 || rating > 5 || comment.length < 5) {
      return res.status(400).json({ error: 'Provide a rating (1-5) and comment (at least 5 characters).' });
    }
    const { data: existing } = await supabaseAdmin
      .from('mentor_requests')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!existing) return res.status(404).json({ error: 'Booking not found.' });
    if (existing.founder_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only review your own completed sessions.' });
    }
    if (existing.request_status !== 'completed') {
      return res.status(400).json({ error: 'Only completed sessions can be reviewed.' });
    }
    if (existing.review) {
      return res.status(409).json({ error: 'A review has already been submitted for this session.' });
    }

    const review = { rating, comment, createdAt: new Date().toISOString() };
    const { data, error } = await supabaseAdmin
      .from('mentor_requests')
      .update({ review })
      .eq('id', existing.id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });

    const { data: mentorRow } = await supabaseAdmin
      .from('mentors')
      .select('rating, review_count')
      .eq('id', existing.mentor_id)
      .maybeSingle();
    if (mentorRow) {
      const count = Number(mentorRow.review_count || 0) + 1;
      const prevRating = Number(mentorRow.rating || 5);
      const nextRating = Number(((prevRating * (count - 1) + rating) / count).toFixed(1));
      await supabaseAdmin
        .from('mentors')
        .update({ rating: nextRating, review_count: count })
        .eq('id', existing.mentor_id);
    }

    return res.json({ booking: mapBookingRow(data) });
  } catch {
    return res.status(500).json({ error: 'Unable to submit review.' });
  }
});

export default router;
