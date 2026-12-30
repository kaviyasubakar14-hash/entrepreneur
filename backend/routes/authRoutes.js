import express from 'express';
import { createAuthClient, isSupabaseConfigured, supabaseAdmin } from '../config/supabase.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { createLocalizedNotification } from '../services/languageService.js';
import { ensureMentorProfile } from '../services/mentorProfileService.js';
import { findDomainByIdOrLabel } from '../../shared/complianceEngine.js';
import {
  normalizeSecondaryDomains,
  resolveExplicitDomainId,
  syncMentorDomains,
} from './mentorRoutes.js';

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

function futureDateISO(daysAhead) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysAhead);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildInitialMentorSlots(availabilityLabel = '') {
  const avail = String(availabilityLabel || '').toLowerCase();
  if (avail.includes('evening')) {
    return [
      { id: `s-${Date.now()}-1`, date: futureDateISO(1), time: '06:00 PM', isBooked: false },
      { id: `s-${Date.now()}-2`, date: futureDateISO(2), time: '07:00 PM', isBooked: false },
      { id: `s-${Date.now()}-3`, date: futureDateISO(4), time: '06:30 PM', isBooked: false },
      { id: `s-${Date.now()}-4`, date: futureDateISO(6), time: '07:30 PM', isBooked: false },
    ];
  }
  return [
    { id: `s-${Date.now()}-1`, date: futureDateISO(1), time: '10:30 AM', isBooked: false },
    { id: `s-${Date.now()}-2`, date: futureDateISO(2), time: '03:00 PM', isBooked: false },
    { id: `s-${Date.now()}-3`, date: futureDateISO(4), time: '11:00 AM', isBooked: false },
    { id: `s-${Date.now()}-4`, date: futureDateISO(6), time: '04:30 PM', isBooked: false },
  ];
}

async function fetchRoleDetails(role, userId) {
  if (role === 'founder') {
    const { data } = await supabaseAdmin
      .from('founder_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    return data || null;
  }
  if (role === 'mentor') {
    const { data } = await supabaseAdmin
      .from('mentors')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (data) return data;
    return ensureMentorProfile(userId);
  }
  if (role === 'distributor') {
    const { data } = await supabaseAdmin
      .from('distributors')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    return data || null;
  }
  return null;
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
      language,
      state = '',
      district = '',
      city = '',
      bio = '',
      details = {},
    } = req.body || {};

    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPhoneDigits = String(phone || mobile || '').replace(/\D/g, '');
    if (
      rawPhoneDigits &&
      rawPhoneDigits.length !== 10 &&
      !(rawPhoneDigits.length === 12 && rawPhoneDigits.startsWith('91'))
    ) {
      return res.status(400).json({
        error: 'Enter a valid 10-digit mobile number.',
        errorCode: 'mobileInvalid',
      });
    }
    const cleanPhone = rawPhoneDigits.slice(-10);
    const cleanName = String(fullName || '').trim();
    const cleanRole = ALLOWED_ROLES.includes(role) ? role : 'founder';
    const langCode = normalizeLangCode(preferredLanguage || language);

    if (!cleanName) {
      return res.status(400).json({ error: 'Full name is required.', errorCode: 'fullNameRequired' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Enter a valid email address.', errorCode: 'emailInvalid' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.', errorCode: 'passwordShort' });
    }

    if (cleanPhone.length === 10) {
      const { data: phoneDup } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('phone', cleanPhone)
        .maybeSingle();
      if (phoneDup?.id) {
        return res.status(409).json({
          error: 'An account with this mobile number already exists.',
          errorCode: 'duplicateMobile',
        });
      }
    }

    // Create auth user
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
        bio: String(bio || '').trim(),
        verification_status: verificationStatus,
      })
      .select()
      .single();

    if (profileError) {
      console.error('[register] profile insert error:', profileError.message);
      await supabaseAdmin.auth.admin.deleteUser(userId).catch(() => {});
      if (profileError.code === '42P01') {
        return res.status(503).json({
          error: 'Database tables are not created yet. Run supabase/schema.sql in Supabase SQL Editor.',
        });
      }
      return res.status(500).json({ error: `Profile creation failed: ${profileError.message}` });
    }

    let roleDetails = null;

    if (cleanRole === 'founder') {
      const domainMeta = findDomainByIdOrLabel(
        details.businessDomain || details.industry || details.businessCategory || ''
      );
      const customDomainText = String(details.customDomain || '').trim();
      const effectiveCategory =
        (domainMeta?.id === 'other' && customDomainText) ||
        domainMeta?.label ||
        details.industry ||
        details.businessCategory ||
        '';
      const founderPayload = {
        user_id: userId,
        business_name: details.businessName || '',
        business_category: effectiveCategory,
        business_domain: domainMeta?.id || details.businessDomain || '',
        business_subdomain: details.businessSubdomain || details.subdomain || customDomainText || '',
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
      const { data: fpRow, error: fpErr } = await supabaseAdmin
        .from('founder_profiles')
        .insert(founderPayload)
        .select()
        .single();
      if (fpErr && (fpErr.code === '42703' || fpErr.code === 'PGRST204')) {
        const fb = await supabaseAdmin
          .from('founder_profiles')
          .insert({
            user_id: userId,
            business_name: founderPayload.business_name,
            business_category: founderPayload.business_category,
            business_location: founderPayload.business_location,
            business_description: founderPayload.business_description,
            business_stage: founderPayload.business_stage,
            funding_range: founderPayload.funding_range,
          })
          .select()
          .single();
        if (fb.error) {
          console.error('[register] founder_profiles fallback error:', fb.error.code, fb.error.message);
        }
        roleDetails = fb.data || null;
      } else {
        if (fpErr) console.error('[register] founder_profiles insert error:', fpErr.code, fpErr.message);
        roleDetails = fpRow || null;
      }
    } else if (cleanRole === 'mentor') {
      const primaryDomainId =
        resolveExplicitDomainId(details.businessDomain || details.domain) || 'other';
      const domainMeta = findDomainByIdOrLabel(primaryDomainId);
      const customDomainText = String(details.customDomain || '').trim();
      const effectiveDomainLabel =
        primaryDomainId === 'other' && customDomainText
          ? customDomainText
          : domainMeta?.label || 'Business';
      const cleanSecondary = normalizeSecondaryDomains(details.secondaryDomains, primaryDomainId);
      const langNameMap = { en: 'English', ta: 'Tamil', te: 'Telugu', kn: 'Kannada', hi: 'Hindi' };
      const primaryLang = langNameMap[langCode] || 'English';
      const languages = primaryLang === 'English' ? ['English'] : [primaryLang, 'English'];
      const expertiseText = String(details.expertise || domainMeta?.label || 'Business Advisory').trim();
      const orgText = String(details.organization || '').trim();
      const availabilityText = String(details.availability || 'Weekends (2–4 hrs/week)').trim();
      const initialSlots = Array.isArray(details.availableSlots) && details.availableSlots.length > 0
        ? details.availableSlots
        : buildInitialMentorSlots(availabilityText);

      const mentorPayload = {
        user_id: userId,
        display_name: cleanName,
        verification_status: verificationStatus,
        business_domain: primaryDomainId,
        secondary_domains: cleanSecondary,
        role_title: orgText ? `${expertiseText} · ${orgText}` : `${expertiseText} Mentor`,
        expertise: expertiseText,
        experience: Math.max(0, Number(details.experienceYears ?? details.experience) || 0),
        description:
          String(details.description || bio || '').trim() ||
          `Supports ${effectiveDomainLabel} founders with ${expertiseText}.`,
        organization: orgText,
        availability: availabilityText,
        location: [city, state].filter(Boolean).join(', ') || 'India',
        languages,
        session_price: Math.max(0, Number(details.sessionPrice) || 1200),
        rating: 5.0,
        review_count: 0,
        qualifications: orgText ? [orgText] : [`${effectiveDomainLabel} Domain Mentor`],
        areas_of_guidance: [expertiseText, effectiveDomainLabel].filter(Boolean),
        available_slots: initialSlots,
      };

      let { data: mRow, error: mErr } = await supabaseAdmin
        .from('mentors')
        .insert(mentorPayload)
        .select()
        .single();
      const isMissingCol = (e) => e && (e.code === '42703' || e.code === 'PGRST204');
      if (isMissingCol(mErr)) {
        const legacyPayload = { ...mentorPayload };
        delete legacyPayload.display_name;
        delete legacyPayload.verification_status;
        const fb = await supabaseAdmin
          .from('mentors')
          .insert(legacyPayload)
          .select()
          .single();
        mRow = fb.data || null;
        mErr = fb.error;
      }
      if (isMissingCol(mErr)) {
        const fb = await supabaseAdmin
          .from('mentors')
          .insert({
            user_id: userId,
            expertise: mentorPayload.expertise,
            experience: mentorPayload.experience,
            description: mentorPayload.description,
            organization: mentorPayload.organization,
            availability: mentorPayload.availability,
          })
          .select()
          .single();
        roleDetails = fb.data || null;
      } else {
        roleDetails = mRow || (await ensureMentorProfile(userId, profile, details));
      }
      if (roleDetails?.id) {
        await syncMentorDomains(supabaseAdmin, roleDetails.id, primaryDomainId, cleanSecondary);
      }
    } else if (cleanRole === 'distributor') {
      const domainMeta = findDomainByIdOrLabel(
        details.businessDomain || details.domain || details.categories || ''
      );
      const customDomainText = String(details.customDomain || '').trim();
      const effectiveDomainLabel =
        domainMeta?.id === 'other' && customDomainText
          ? customDomainText
          : domainMeta?.label || 'General Trade';
      const companyName = String(details.companyName || details.businessName || cleanName).trim();
      const rawLocations = String(details.region || [city, district].filter(Boolean).join(', ')).trim();
      const serviceLocations = rawLocations
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const rawCategories = String(
        details.categories || details.productCategory || effectiveDomainLabel || 'General Trade'
      ).trim();
      const categories = rawCategories
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const rawProducts = String(details.products || details.productsDistributed || '').trim();
      const productList = rawProducts
        ? rawProducts
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [`${effectiveDomainLabel || categories[0] || 'Core'} Supply Line`];

      const distPayload = {
        user_id: userId,
        business_name: companyName,
        business_domain: domainMeta?.id || details.businessDomain || 'other',
        secondary_domains: Array.isArray(details.secondaryDomains) ? details.secondaryDomains : [],
        tagline: details.tagline || (details.networkSize ? `Retail network: ${details.networkSize}` : 'Regional distribution partner'),
        location: rawLocations || [city, state].filter(Boolean).join(', '),
        service_locations: serviceLocations.length ? serviceLocations : [district || city || 'Regional'],
        product_category: rawCategories,
        categories: categories.length ? categories : [domainMeta?.label || 'General Trade'],
        products_distributed: productList,
        network_size: String(details.networkSize || 'Growing retail network').trim(),
        capacity: String(details.networkSize || 'Growing regional distribution network').trim(),
        warehouse_area: String(details.warehouseArea || 'Regional warehouse hub').trim(),
        fleet_size: String(details.fleetSize || 'Regional delivery fleet').trim(),
        years_in_business: Math.max(1, Number(details.yearsInBusiness) || 3),
        payment_terms: String(details.paymentTerms || 'Net 15 / Advance').trim(),
        contact_name: cleanName,
        contact_email: cleanEmail,
        contact_details: cleanPhone || cleanEmail,
        gst_number: String(details.gstNumber || '').trim(),
      };

      const isMissingColDist = (e) => e && (e.code === '42703' || e.code === 'PGRST204');
      let { data: dRow, error: dErr } = await supabaseAdmin
        .from('distributors')
        .insert(distPayload)
        .select()
        .single();

      let createdDist = dRow || null;
      if (isMissingColDist(dErr)) {
        // Fallback 1: exact live distributor schema columns (preserves company, categories, service_locations, network_size)
        const fb1 = await supabaseAdmin
          .from('distributors')
          .insert({
            user_id: userId,
            business_name: distPayload.business_name,
            location: distPayload.location,
            service_locations: distPayload.service_locations,
            product_category: distPayload.product_category,
            categories: distPayload.categories,
            network_size: distPayload.network_size,
            contact_details: distPayload.contact_details,
            verification_status: 'pending',
          })
          .select()
          .single();
        createdDist = fb1.data || null;
        dErr = fb1.error;
      }
      if (isMissingColDist(dErr)) {
        // Fallback 2: minimal legacy schema columns
        const fb2 = await supabaseAdmin
          .from('distributors')
          .insert({
            user_id: userId,
            business_name: distPayload.business_name,
            location: distPayload.location,
            product_category: distPayload.product_category,
            network_size: distPayload.network_size,
            contact_details: distPayload.contact_details,
          })
          .select()
          .single();
        createdDist = fb2.data || null;
        dErr = fb2.error;
      }
      if (dErr) {
        console.error('[register] distributors insert error:', dErr.code, dErr.message);
      }
      roleDetails = createdDist || null;

      // Seed starter SKU entries in distributor_products so founders can inspect & order products immediately
      if (createdDist?.id && productList.length > 0) {
        const prefix = companyName.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || 'DST';
        const starterProducts = productList.map((prodName, idx) => ({
          distributor_id: createdDist.id,
          user_id: userId,
          sku: `${prefix}-${String(idx + 1).padStart(3, '0')}`,
          name: prodName,
          category: categories[0] || domainMeta?.label || 'General Trade',
          business_domain: domainMeta?.id || 'other',
          unit_price: 150 + idx * 45,
          moq: 20,
          unit_label: 'units',
          stock_available: 250,
        }));
        await supabaseAdmin.from('distributor_products').insert(starterProducts);
      }
    }

    // Welcome notification in user's preferred language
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
        roleDetails,
        session: null,
        message: 'Account created. Please sign in.',
      });
    }

    return res.status(201).json({
      user: profile,
      roleDetails,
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

    const { email, identifier, password, role } = req.body || {};
    const expectedRole = String(role || '').trim().toLowerCase();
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
    } else {
      const { data: foundEmail } = await supabaseAdmin
        .from('profiles')
        .select('email')
        .eq('email', resolvedEmail)
        .maybeSingle();
      if (!foundEmail?.email) {
        return res.status(401).json({
          error: 'No account found with that email address or mobile number.',
          errorCode: 'accountNotFound',
        });
      }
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

    const effectiveProfile = profile || {
      id: data.user.id,
      email: data.user.email,
      full_name: data.user.user_metadata?.full_name || 'Entrepreneur',
      role: data.user.user_metadata?.role || 'founder',
      preferred_language: data.user.user_metadata?.preferred_language || 'en',
    };

    if (expectedRole && ALLOWED_ROLES.includes(expectedRole) && effectiveProfile.role !== expectedRole) {
      const roleLabels = {
        founder: 'Founder',
        mentor: 'Mentor',
        distributor: 'Distributor',
        admin: 'Admin',
      };
      const registeredLabel = roleLabels[effectiveProfile.role] || effectiveProfile.role;
      const selectedLabel = roleLabels[expectedRole] || expectedRole;
      return res.status(403).json({
        error:
          effectiveProfile.role === 'admin'
            ? 'This is an Admin account. Please use Administrator Login below.'
            : `This account is registered as a ${registeredLabel}, not a ${selectedLabel}. Please select "${registeredLabel}" above to sign in.`,
        errorCode: 'roleMismatch',
        registeredRole: effectiveProfile.role,
      });
    }

    const roleDetails = await fetchRoleDetails(effectiveProfile.role, data.user.id);

    return res.json({
      user: effectiveProfile,
      roleDetails,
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
router.post('/logout', async (_req, res) => {
  return res.json({ ok: true, message: 'Signed out.' });
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const role = req.profile?.role || req.user.user_metadata?.role || 'founder';
    const roleDetails = await fetchRoleDetails(role, userId);

    return res.json({
      user: req.profile || {
        id: req.user.id,
        email: req.user.email,
        full_name: req.user.user_metadata?.full_name || 'Entrepreneur',
        role,
        preferred_language: req.user.user_metadata?.preferred_language || 'en',
      },
      roleDetails,
    });
  } catch (err) {
    console.error('[auth/me] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load current user.' });
  }
});

// POST /api/auth/change-password
router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }
    const verify = await supabaseAdmin.auth.signInWithPassword({
      email: req.profile?.email || req.user.email,
      password: String(currentPassword || ''),
    });
    if (verify.error) {
      return res.status(400).json({ error: 'Current password does not match.' });
    }
    const upd = await supabaseAdmin.auth.admin.updateUserById(req.user.id, {
      password: String(newPassword),
    });
    if (upd.error) return res.status(400).json({ error: upd.error.message });
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Unable to update password.' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  try {
    if (!isSupabaseConfigured() || !supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase is not configured.' });
    }
    const { email, mobile, newPassword } = req.body || {};
    if (mobile && newPassword) {
      const digits = String(mobile).replace(/\D/g, '').slice(0, 10);
      const { data: found } = await supabaseAdmin
        .from('profiles')
        .select('id, email')
        .eq('phone', digits)
        .maybeSingle();
      if (!found?.id) {
        return res.status(404).json({
          error: 'No registered account matches this mobile number.',
          errorCode: 'notFound',
        });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters.' });
      }
      const upd = await supabaseAdmin.auth.admin.updateUserById(found.id, {
        password: String(newPassword),
      });
      if (upd.error) return res.status(400).json({ error: upd.error.message });
      return res.json({ ok: true, message: 'Password updated successfully.' });
    }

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
