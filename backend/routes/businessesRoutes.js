import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { createLocalizedNotification } from '../services/languageService.js';
import { findDomainByIdOrLabel } from '../../shared/complianceEngine.js';

const router = express.Router();

function normalizeText(value) {
  return String(value || '').trim();
}

// Helper: fetch the currently confirmed & active business for a founder
export async function getActiveConfirmedBusiness(founderId) {
  const { data, error } = await supabaseAdmin
    .from('businesses')
    .select('*')
    .eq('founder_id', founderId)
    .eq('confirmation_status', 'confirmed')
    .eq('is_active', true)
    .order('confirmed_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

// Helper: find an existing business by identity (case-insensitive trimmed name + category) to prevent duplicates
async function findExistingBusinessByIdentity(founderId, businessName, category) {
  const { data, error } = await supabaseAdmin
    .from('businesses')
    .select('*')
    .eq('founder_id', founderId);

  if (error) throw error;
  const targetName = normalizeText(businessName).toLowerCase();
  const targetCategory = normalizeText(category).toLowerCase();
  return (data || []).find(
    (row) =>
      normalizeText(row.business_name).toLowerCase() === targetName &&
      normalizeText(row.category).toLowerCase() === targetCategory
  ) || null;
}

// GET /api/businesses — list all businesses owned by authenticated founder
router.get('/', requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('businesses')
      .select('*')
      .eq('founder_id', req.user.id)
      .order('is_active', { ascending: false })
      .order('updated_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ businesses: data || [] });
  } catch (err) {
    console.error('[businesses] list error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load businesses.' });
  }
});

// GET /api/businesses/active — retrieve only the currently confirmed & active business
router.get('/active', requireAuth, async (req, res) => {
  try {
    const business = await getActiveConfirmedBusiness(req.user.id);
    return res.json({ business });
  } catch (err) {
    console.error('[businesses/active] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load active business.' });
  }
});

// POST /api/businesses — save a draft business (never activates before confirmation)
router.post('/', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const {
      businessName,
      category = '',
      description = '',
      targetMarket = '',
      businessModel = '',
      estimatedInvestment = 0,
    } = req.body || {};

    const cleanName = normalizeText(businessName);
    const cleanCategory = normalizeText(category);
    if (!cleanName) {
      return res.status(400).json({ error: 'Business name is required.' });
    }

    const existing = await findExistingBusinessByIdentity(founderId, cleanName, cleanCategory);
    if (existing) {
      // Update existing draft/business details without creating a duplicate or changing activation
      const { data, error } = await supabaseAdmin
        .from('businesses')
        .update({
          business_name: cleanName,
          category: cleanCategory,
          description: normalizeText(description) || existing.description,
          target_market: normalizeText(targetMarket) || existing.target_market,
          business_model: normalizeText(businessModel) || existing.business_model,
          estimated_investment: Number.isFinite(Number(estimatedInvestment))
            ? Math.max(0, Number(estimatedInvestment))
            : existing.estimated_investment,
        })
        .eq('business_id', existing.business_id)
        .eq('founder_id', founderId)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ business: data, duplicateAvoided: true });
    }

    const { data, error } = await supabaseAdmin
      .from('businesses')
      .insert({
        founder_id: founderId,
        business_name: cleanName,
        category: cleanCategory,
        description: normalizeText(description),
        target_market: normalizeText(targetMarket),
        business_model: normalizeText(businessModel),
        estimated_investment: Math.max(0, Number(estimatedInvestment) || 0),
        confirmation_status: 'draft',
        is_active: false,
      })
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ business: data });
  } catch (err) {
    console.error('[businesses] create draft error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to save business draft.' });
  }
});

// POST /api/businesses/confirm — Confirm My Business & set as the founder's single active business
router.post('/confirm', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const {
      businessId,
      businessName,
      category = '',
      description = '',
      targetMarket = '',
      businessModel = '',
      estimatedInvestment = 0,
    } = req.body || {};

    const cleanName = normalizeText(businessName);
    const cleanCategory = normalizeText(category);
    if (!cleanName) {
      return res.status(400).json({ error: 'Business name is required to confirm your business.' });
    }

    // Resolve existing business by ID (verified owner) or identity to prevent duplicates
    let existing = null;
    if (businessId) {
      const { data: byId } = await supabaseAdmin
        .from('businesses')
        .select('*')
        .eq('business_id', businessId)
        .eq('founder_id', founderId)
        .maybeSingle();
      existing = byId || null;
    }
    if (!existing) {
      existing = await findExistingBusinessByIdentity(founderId, cleanName, cleanCategory);
    }

    const nowIso = new Date().toISOString();

    // Deactivate any previously active business for this founder first (unique partial index allows max 1)
    const { error: deactError } = await supabaseAdmin
      .from('businesses')
      .update({ is_active: false })
      .eq('founder_id', founderId)
      .eq('is_active', true);

    if (deactError) return res.status(400).json({ error: deactError.message });

    let savedBusiness = null;
    let duplicateAvoided = false;

    const commonFields = {
      business_name: cleanName,
      category: cleanCategory,
      description: normalizeText(description),
      target_market: normalizeText(targetMarket),
      business_model: normalizeText(businessModel),
      estimated_investment: Math.max(0, Number(estimatedInvestment) || 0),
      confirmation_status: 'confirmed',
      is_active: true,
      confirmed_at: nowIso,
    };

    if (existing) {
      duplicateAvoided = true;
      const { data, error } = await supabaseAdmin
        .from('businesses')
        .update({
          ...commonFields,
          description: commonFields.description || existing.description,
          target_market: commonFields.target_market || existing.target_market,
          business_model: commonFields.business_model || existing.business_model,
          estimated_investment:
            Number(estimatedInvestment) > 0
              ? commonFields.estimated_investment
              : existing.estimated_investment,
        })
        .eq('business_id', existing.business_id)
        .eq('founder_id', founderId)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });
      savedBusiness = data;
    } else {
      const { data, error } = await supabaseAdmin
        .from('businesses')
        .insert({
          founder_id: founderId,
          ...commonFields,
        })
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });
      savedBusiness = data;
    }

    // Keep founder_profiles synchronized for profile/compliance views
    const domainMeta = findDomainByIdOrLabel(cleanCategory);
    await supabaseAdmin
      .from('founder_profiles')
      .upsert(
        {
          user_id: founderId,
          business_name: savedBusiness.business_name,
          business_category: savedBusiness.category || domainMeta?.label || '',
          business_domain: domainMeta?.id || '',
          business_description: savedBusiness.description || '',
        },
        { onConflict: 'user_id' }
      );

    await createLocalizedNotification(supabaseAdmin, {
      userId: founderId,
      templateKey: 'businessPlanUpdated',
    });

    return res.status(existing ? 200 : 201).json({
      business: savedBusiness,
      confirmed: true,
      duplicateAvoided,
    });
  } catch (err) {
    console.error('[businesses/confirm] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to confirm business right now.' });
  }
});

// PUT /api/businesses/:businessId — update a business owned by authenticated founder
router.put('/:businessId', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const {
      businessName,
      category,
      description,
      targetMarket,
      businessModel,
      estimatedInvestment,
    } = req.body || {};

    const updates = {};
    if (businessName !== undefined) {
      const cleanName = normalizeText(businessName);
      if (!cleanName) return res.status(400).json({ error: 'Business name cannot be empty.' });
      updates.business_name = cleanName;
    }
    if (category !== undefined) updates.category = normalizeText(category);
    if (description !== undefined) updates.description = normalizeText(description);
    if (targetMarket !== undefined) updates.target_market = normalizeText(targetMarket);
    if (businessModel !== undefined) updates.business_model = normalizeText(businessModel);
    if (estimatedInvestment !== undefined) {
      updates.estimated_investment = Math.max(0, Number(estimatedInvestment) || 0);
    }

    const { data, error } = await supabaseAdmin
      .from('businesses')
      .update(updates)
      .eq('business_id', req.params.businessId)
      .eq('founder_id', founderId)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'Business not found.' });

    // If this is the active business, mirror basic metadata into founder_profiles
    if (data.is_active) {
      const domainMeta = findDomainByIdOrLabel(data.category);
      await supabaseAdmin
        .from('founder_profiles')
        .upsert(
          {
            user_id: founderId,
            business_name: data.business_name,
            business_category: data.category,
            business_domain: domainMeta?.id || '',
            business_description: data.description,
          },
          { onConflict: 'user_id' }
        );
    }

    return res.json({ business: data });
  } catch (err) {
    console.error('[businesses/update] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to update business.' });
  }
});

export default router;
