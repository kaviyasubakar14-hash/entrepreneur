import { supabaseAdmin } from '../config/supabase.js';

function isMissingColumnError(error) {
  return error && (error.code === '42703' || error.code === 'PGRST204');
}

function normalizeMentorStatus(raw) {
  const v = String(raw || '').toLowerCase();
  if (v === 'verified' || v === 'approved') return 'approved';
  if (v === 'rejected') return 'rejected';
  return 'pending';
}

/**
 * Guarantees every authenticated mentor account has a single public.mentors row
 * linked strictly by user_id (never email-only matching and never auto-approving pending mentors).
 */
export async function ensureMentorProfile(userId, profile = null, details = {}) {
  if (!supabaseAdmin || !userId) return null;

  const { data: existing, error: existingErr } = await supabaseAdmin
    .from('mentors')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (existing) return existing;
  if (existingErr && ['42P01', 'PGRST205'].includes(existingErr.code)) {
    return null;
  }

  // Fetch profile if caller didn't pass it
  let prof = profile;
  if (!prof) {
    const { data: p } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    prof = p || null;
  }

  if (!prof || prof.role !== 'mentor') return null;

  const fullName = String(prof.full_name || details.fullName || 'Mentor').trim() || 'Mentor';
  const status = normalizeMentorStatus(prof.verification_status);
  const expertise = String(details.expertise || 'Business Advisory').trim();
  const org = String(details.organization || '').trim();
  const availability = String(details.availability || 'Weekends (2–4 hrs/week)').trim();
  const location = [prof.city, prof.state].filter(Boolean).join(', ') || 'India';
  const description =
    String(details.description || prof.bio || '').trim() ||
    'Mentor profile awaiting admin review.';

  const fullPayload = {
    user_id: userId,
    display_name: fullName,
    verification_status: status,
    expertise,
    experience: Math.max(0, Number(details.experienceYears ?? details.experience) || 0),
    description,
    organization: org,
    availability,
    location,
  };

  let res = await supabaseAdmin.from('mentors').insert(fullPayload).select().single();

  // Graceful fallback when optional migration columns haven't been added yet (42703 or PGRST204)
  if (isMissingColumnError(res.error)) {
    res = await supabaseAdmin
      .from('mentors')
      .insert({
        user_id: userId,
        expertise,
        experience: fullPayload.experience,
        description,
        organization: org,
        availability,
      })
      .select()
      .single();
  }

  // Handle unique race condition (row inserted concurrently)
  if (res.error && res.error.code === '23505') {
    const { data: retry } = await supabaseAdmin
      .from('mentors')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    return retry || null;
  }

  if (res.error) {
    console.error('[ensureMentorProfile] insert failed:', res.error.code, res.error.message);
    return null;
  }

  return res.data || null;
}
