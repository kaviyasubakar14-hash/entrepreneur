import express from 'express';
import { createAuthClient, isSupabaseConfigured, supabaseAdmin } from '../config/supabase.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { createLocalizedNotification } from '../services/languageService.js';
import { findDomainByIdOrLabel } from '../../shared/complianceEngine.js';

const router = express.Router();
const SUPPORTED_LANG_CODES = ['en', 'ta', 'te', 'kn', 'hi'];
const ALLOWED_ROLES = ['founder', 'mentor', 'distributor', 'admin'];

function normalizeLangCode(input) {
  const map = {
    english: 'en',
    tamil: 'ta',
    telugu: 'te',
    kannada: 'kn',
    hindi: 'hi',
  };
  const v = String(input || 'en').trim().toLowerCase();
  if (SUPPORTED_LANG_CODES.includes(v)) return v;
  return map[v] || 'en';
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    if (!isSupabaseConfigured() || !supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase is not configured on the backend.' });
    }

    const {
      fullName,
      email,
      phone,
      mobile,
      password,
      role = 'founder',
      preferredLanguage = 'en',
      state = '',
      district = '',
      city = '',
      details = {},
    } = req.body || {};

    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || mobile || '').replace(/\D/g, '').slice(-10);
    const cleanName = String(fullName || '').trim();
    const cleanRole = ALLOWED_ROLES.includes(role) ? role : 'founder';
    const langCode = normalizeLangCode(preferredLanguage);

    if (!cleanName) {
      return res.status(400).json({ error: 'Full name is required.', errorCode: 'fullNameRequired' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Enter a valid email address.', errorCode: 'emailInvalid' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.', errorCode: 'passwordShort' });
    }

    // Create Supabase Auth user (password is hashed and managed solely by Supabase Auth)
    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: cleanEmail,
      password: String(password),
      email_confirm: true,
      user_metadata: {
        full_name: cleanName,
        role: cleanRole,
        phone: cleanPhone,
        preferred_language: langCode,
      },
    });

    if (createError) {
      const msg = createError.message || 'Unable to register account.';
      if (/already/i.test(msg)) {
        return res.status(409).json({
          error: 'An account with this email address already exists.',
          errorCode: 'duplicateEmail',
        });
      }
      return res.status(400).json({ error: msg });
    }

    const userId = created.user.id;
    const verificationStatus = cleanRole === 'founder' ? 'verified' : 'pending';

    // Create profile row in public.profiles
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .insert({
        id: userId,
        full_name: cleanName,
        email: cleanEmail,
        phone: cleanPhone || null,
        role: cleanRole,
        preferred_language: langCode,
        state: state || null,
        district: district || null,
        city: city || null,
        verification_status: verificationStatus,
      })
      .select()
      .single();

    if (profileError) {
      console.error('[register] profile insert error:', profileError.message);
      // Roll back auth user if profile table is missing/errored? Return clear message.
      if (profileError.code === '42P01') {
        return res.status(503).json({
          error: 'Database tables are not created yet. Run supabase/schema.sql in Supabase SQL Editor.',
        });
      }
      return res.status(500).json({ error: `Profile creation failed: ${profileError.message}` });
    }

    // Create role-specific profile record
    if (cleanRole === 'founder') {
      const domainMeta = findDomainByIdOrLabel(
        details.businessDomain || details.industry || details.businessCategory || ''
      );
      const founderPayload = {
        user_id: userId,
        business_name: details.businessName || '',
        business_category: domainMeta?.label || details.industry || details.businessCategory || '',
        business_domain: domainMeta?.id || details.businessDomain || '',
        business_subdomain: details.businessSubdomain || details.subdomain || '',
        secondary_domains: Array.isArray(details.secondaryDomains) ? details.secondaryDomains : [],
        legal_structure: details.legalStructure || 'Sole Proprietorship',
        business_activities: Array.isArray(details.businessActivities) ? details.businessActivities : [],
        annual_turnover_band: details.annualTurnoverBand || 'Under ₹12L',
        employee_count: Math.max(0, Number(details.employeeCount) || 0),
        has_physical_premises: Boolean(details.hasPhysicalPremises),
        interstate_sales: Boolean(details.interstateSales),
        sells_online: Boolean(details.sellsOnline),
        exports_goods_or_services: Boolean(details.exportsGoodsOrServices),
        business_location: [city, state].filter(Boolean).join(', '),
        business_description: details.businessDescription || '',
        business_stage: details.businessStage || 'Idea',
        funding_range: details.fundingRange || 'Under ₹5L',
      };
      const { error: fpErr } = await supabaseAdmin.from('founder_profiles').insert(founderPayload);
      if (fpErr && fpErr.code === '42703') {
        await supabaseAdmin.from('founder_profiles').insert({
          user_id: userId,
          business_name: founderPayload.business_name,
          business_category: founderPayload.business_category,
          business_location: founderPayload.business_location,
          business_description: founderPayload.business_description,
          business_stage: founderPayload.business_stage,
          funding_range: founderPayload.funding_range,
        });
      }
    } else if (cleanRole === 'mentor') {
      await supabaseAdmin.from('mentors').insert({
        user_id: userId,
        expertise: details.expertise || '',
        experience: Number(details.experienceYears) || 0,
        description: details.description || '',
        organization: details.organization || '',
        availability: details.availability || 'Weekends (2–4 hrs/week)',
      });
    } else if (cleanRole === 'distributor') {
      await supabaseAdmin.from('distributors').insert({
        user_id: userId,
        business_name: details.companyName || details.businessName || '',
        location: details.region || [city, state].filter(Boolean).join(', '),
        product_category: details.categories || details.productCategory || '',
        network_size: details.networkSize || '',
        contact_details: cleanPhone || cleanEmail,
      });
    }

    // Welcome notification strictly in user's preferred language
    await createLocalizedNotification(supabaseAdmin, {
      userId,
      templateKey: 'welcome',
      params: { role: cleanRole },
      fallbackLang: langCode,
    });

    // Sign in using a stateless client so supabaseAdmin never switches off service_role
    const authClient = createAuthClient();
    const { data: sessionData, error: signInError } =
      await authClient.auth.signInWithPassword({
        email: cleanEmail,
        password: String(password),
      });

    if (signInError) {
      return res.status(201).json({
        user: profile,
        session: null,
        message: 'Account created. Please sign in.',
      });
    }

    return res.status(201).json({
      user: profile,
      session: {
        access_token: sessionData.session.access_token,
        refresh_token: sessionData.session.refresh_token,
        expires_at: sessionData.session.expires_at,
      },
    });
  } catch (err) {
    console.error('[auth/register] error:', err?.message || err);
    return res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    if (!isSupabaseConfigured() || !supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase is not configured on the backend.' });
    }

    const { email, identifier, password } = req.body || {};
    const rawId = String(email || identifier || '').trim();
    if (!rawId || !password) {
      return res.status(400).json({
        error: 'Email address (or mobile number) and password are required.',
        errorCode: 'identifierRequired',
      });
    }

    let resolvedEmail = rawId.toLowerCase();

    // Allow logging in with registered 10-digit phone number by resolving email server-side
    if (!rawId.includes('@')) {
      const digits = rawId.replace(/\D/g, '').slice(-10);
      const { data: found, error: lookupErr } = await supabaseAdmin
        .from('profiles')
        .select('email')
        .eq('phone', digits)
        .maybeSingle();

      if (lookupErr && lookupErr.code === '42P01') {
        return res.status(503).json({
          error: 'Database tables are not created yet. Run supabase/schema.sql in Supabase SQL Editor.',
        });
      }
      if (!found?.email) {
        return res.status(401).json({
          error: 'No account found with that mobile number or email address.',
          errorCode: 'accountNotFound',
        });
      }
      resolvedEmail = found.email;
    }

    const authClient = createAuthClient();
    const { data, error } = await authClient.auth.signInWithPassword({
      email: resolvedEmail,
      password: String(password),
    });

    if (error || !data?.session) {
      return res.status(401).json({
        error: 'Invalid email address or password.',
        errorCode: 'wrongPassword',
      });
    }

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();

    return res.json({
      user: profile || {
        id: data.user.id,
        email: data.user.email,
        full_name: data.user.user_metadata?.full_name || 'Entrepreneur',
        role: data.user.user_metadata?.role || 'founder',
        preferred_language: data.user.user_metadata?.preferred_language || 'en',
      },
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
      },
    });
  } catch (err) {
    console.error('[auth/login] error:', err?.message || err);
    return res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

// POST /api/auth/refresh
router.post('/refresh', async (req, res) => {
  try {
    if (!isSupabaseConfigured()) {
      return res.status(503).json({ error: 'Supabase is not configured.' });
    }
    const refreshToken = String(req.body?.refreshToken || req.body?.refresh_token || '').trim();
    if (!refreshToken) {
      return res.status(400).json({ error: 'refreshToken is required.' });
    }
    const authClient = createAuthClient();
    const { data, error } = await authClient.auth.refreshSession({
      refresh_token: refreshToken,
    });
    if (error || !data?.session) {
      return res.status(401).json({
        error: 'Session expired. Please log in again.',
        errorCode: 'invalidRefreshToken',
      });
    }
    return res.json({
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
      },
    });
  } catch (err) {
    console.error('[auth/refresh] error:', err?.message || err);
    return res.status(503).json({ error: 'Unable to refresh session right now.' });
  }
});

// POST /api/auth/logout
router.post('/logout', async (req, res) => {
  try {
    return res.json({ ok: true, message: 'Signed out.' });
  } catch {
    return res.json({ ok: true });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    let roleDetails = null;

    if (req.profile?.role === 'founder') {
      const { data } = await supabaseAdmin
        .from('founder_profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      roleDetails = data;
    } else if (req.profile?.role === 'mentor') {
      const { data } = await supabaseAdmin
        .from('mentors')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      roleDetails = data;
    } else if (req.profile?.role === 'distributor') {
      const { data } = await supabaseAdmin
        .from('distributors')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      roleDetails = data;
    }

    return res.json({
      user: req.profile || {
        id: req.user.id,
        email: req.user.email,
        full_name: req.user.user_metadata?.full_name || 'Entrepreneur',
        role: req.user.user_metadata?.role || 'founder',
        preferred_language: req.user.user_metadata?.preferred_language || 'en',
      },
      roleDetails,
    });
  } catch (err) {
    console.error('[auth/me] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load current user.' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  try {
    if (!isSupabaseConfigured() || !supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase is not configured.' });
    }
    const { email } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Enter a valid registered email address.' });
    }
    const redirectTo = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/login`;
    const { error } = await supabaseAdmin.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo,
    });
    if (error) {
      return res.status(400).json({ error: error.message });
    }
    return res.json({
      ok: true,
      message: 'Password reset instructions have been sent to your email address.',
    });
  } catch (err) {
    console.error('[auth/reset-password] error:', err?.message || err);
    return res.status(500).json({ error: 'Password reset failed.' });
  }
});

export default router;
