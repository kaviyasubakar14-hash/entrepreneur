import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import {
  BUSINESS_ACTIVITY_OPTIONS,
  BUSINESS_DOMAINS,
  LEGAL_STRUCTURES,
  TURNOVER_BANDS,
  evaluateCompliance,
  findDomainByIdOrLabel,
} from '../../shared/complianceEngine.js';

const router = express.Router();

const ALLOWED_APP_STATUSES = [
  'not_started',
  'preparing',
  'submitted',
  'in_review',
  'approved',
  'renewal_due',
  'expired',
];

const ALLOWED_DOC_VERIFICATION = [
  'pending_review',
  'verified',
  'rejected',
  'expired',
];

// GET /api/compliance/domains (public taxonomy reference)
router.get('/domains', (_req, res) => {
  res.json({
    domains: BUSINESS_DOMAINS,
    legalStructures: LEGAL_STRUCTURES,
    turnoverBands: TURNOVER_BANDS,
    activities: BUSINESS_ACTIVITY_OPTIONS,
  });
});

// GET /api/compliance (authenticated founder's domain-specific compliance evaluation)
router.get('/', requireAuth, requireRole('founder', 'admin'), async (req, res) => {
  try {
    const userId = req.user.id;
    const [fpRes, recRes, docRes] = await Promise.all([
      supabaseAdmin.from('founder_profiles').select('*').eq('user_id', userId).maybeSingle(),
      supabaseAdmin.from('compliance_records').select('*').eq('user_id', userId),
      supabaseAdmin
        .from('compliance_documents')
        .select('*')
        .eq('user_id', userId)
        .order('uploaded_at', { ascending: false }),
    ]);

    if (fpRes.error) return res.status(400).json({ error: fpRes.error.message });

    const founderProfile = fpRes.data || {};
    const combinedProfile = {
      ...founderProfile,
      state: req.profile?.state || '',
      city: req.profile?.city || '',
    };

    const recordsByReqId = {};
    for (const row of recRes.data || []) {
      recordsByReqId[row.requirement_id] = row;
    }

    const evaluation = evaluateCompliance({
      profile: combinedProfile,
      recordsByReqId,
      documents: docRes.data || [],
    });

    return res.json({
      profile: founderProfile,
      ...evaluation,
      domains: BUSINESS_DOMAINS,
    });
  } catch (err) {
    console.error('[compliance GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to evaluate compliance requirements.' });
  }
});

// PUT /api/compliance/profile (persist business domain, subdomain, legal structure & activity profile)
router.put('/profile', requireAuth, requireRole('founder', 'admin'), async (req, res) => {
  try {
    const body = req.body || {};
    const domainMeta = findDomainByIdOrLabel(
      body.businessDomain || body.business_domain || body.businessCategory || body.industry
    );

    const payload = {
      user_id: req.user.id,
      business_name: String(body.businessName ?? body.business_name ?? '').trim(),
      business_category: domainMeta?.label || String(body.businessCategory || '').trim(),
      business_domain: domainMeta?.id || String(body.businessDomain || '').trim(),
      business_subdomain: String(body.businessSubdomain ?? body.business_subdomain ?? '').trim(),
      secondary_domains: Array.isArray(body.secondaryDomains)
        ? body.secondaryDomains
        : Array.isArray(body.secondary_domains)
        ? body.secondary_domains
        : [],
      legal_structure: String(body.legalStructure ?? body.legal_structure ?? 'Sole Proprietorship').trim(),
      business_activities: Array.isArray(body.businessActivities)
        ? body.businessActivities
        : Array.isArray(body.business_activities)
        ? body.business_activities
        : [],
      annual_turnover_band: String(body.annualTurnoverBand ?? body.annual_turnover_band ?? 'Under ₹12L').trim(),
      employee_count: Math.max(0, Number(body.employeeCount ?? body.employee_count ?? 0) || 0),
      has_physical_premises: Boolean(body.hasPhysicalPremises ?? body.has_physical_premises ?? false),
      interstate_sales: Boolean(body.interstateSales ?? body.interstate_sales ?? false),
      sells_online: Boolean(body.sellsOnline ?? body.sells_online ?? false),
      exports_goods_or_services: Boolean(
        body.exportsGoodsOrServices ?? body.exports_goods_or_services ?? false
      ),
      business_location: String(body.businessLocation ?? body.business_location ?? body.location ?? '').trim(),
    };

    const { data, error } = await supabaseAdmin
      .from('founder_profiles')
      .upsert(payload, { onConflict: 'user_id' })
      .select()
      .single();

    if (error) {
      if (error.code === '42703') {
        const fallbackPayload = {
          user_id: req.user.id,
          business_name: payload.business_name,
          business_category: payload.business_category,
          business_location: payload.business_location,
        };
        const fb = await supabaseAdmin
          .from('founder_profiles')
          .upsert(fallbackPayload, { onConflict: 'user_id' })
          .select()
          .single();
        if (fb.error) return res.status(400).json({ error: fb.error.message });
        return res.json({ profile: fb.data, migrationPending: true });
      }
      return res.status(400).json({ error: error.message });
    }

    return res.json({ profile: data });
  } catch (err) {
    console.error('[compliance PUT /profile] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to update compliance business profile.' });
  }
});

// PUT /api/compliance/requirements/:requirementId
router.put('/requirements/:requirementId', requireAuth, requireRole('founder', 'admin'), async (req, res) => {
  try {
    const requirementId = String(req.params.requirementId || '').trim();
    if (!requirementId) {
      return res.status(400).json({ error: 'requirementId is required.' });
    }
    const body = req.body || {};
    const appStatus = ALLOWED_APP_STATUSES.includes(body.applicationStatus)
      ? body.applicationStatus
      : 'not_started';
    const isCompleted = Boolean(body.isCompleted) || appStatus === 'approved';

    const payload = {
      user_id: req.user.id,
      requirement_id: requirementId,
      domain_snapshot: String(body.domainSnapshot || '').trim(),
      application_status: appStatus,
      is_completed: isCompleted,
      reference_number: String(body.referenceNumber || '').trim(),
      issue_date: body.issueDate ? String(body.issueDate).slice(0, 10) : null,
      expiry_date: body.expiryDate ? String(body.expiryDate).slice(0, 10) : null,
      renewal_reminder_days: Math.max(0, Number(body.renewalReminderDays ?? 45) || 45),
      checklist_state:
        body.checklistState && typeof body.checklistState === 'object' ? body.checklistState : {},
      notes: String(body.notes || '').trim(),
      verified_at: isCompleted ? new Date().toISOString() : null,
    };

    const { data, error } = await supabaseAdmin
      .from('compliance_records')
      .upsert(payload, { onConflict: 'user_id,requirement_id' })
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ record: data });
  } catch (err) {
    console.error('[compliance PUT /requirements] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to save compliance requirement status.' });
  }
});

// POST /api/compliance/documents
router.post('/documents', requireAuth, requireRole('founder', 'admin'), async (req, res) => {
  try {
    const body = req.body || {};
    const requirementId = String(body.requirementId || '').trim();
    const documentName = String(body.documentName || '').trim();
    const fileName = String(body.fileName || '').trim();

    if (!requirementId || !documentName || !fileName) {
      return res.status(400).json({
        error: 'requirementId, documentName, and fileName are required.',
      });
    }

    const fileDataUrl = String(body.fileDataUrl || '');
    if (fileDataUrl.length > 1_800_000) {
      return res.status(413).json({
        error: 'Document exceeds maximum allowed upload size (1.2 MB).',
      });
    }

    const verificationStatus = ALLOWED_DOC_VERIFICATION.includes(body.verificationStatus)
      ? body.verificationStatus
      : 'pending_review';

    const { data, error } = await supabaseAdmin
      .from('compliance_documents')
      .insert({
        user_id: req.user.id,
        requirement_id: requirementId,
        doc_checklist_id: String(body.docChecklistId || '').trim(),
        document_name: documentName,
        file_name: fileName,
        file_type: String(body.fileType || '').trim(),
        file_size: Math.max(0, Number(body.fileSize) || 0),
        file_data_url: fileDataUrl,
        verification_status: verificationStatus,
        verification_notes: String(body.verificationNotes || '').trim(),
        issue_date: body.issueDate ? String(body.issueDate).slice(0, 10) : null,
        expiry_date: body.expiryDate ? String(body.expiryDate).slice(0, 10) : null,
        verified_at: verificationStatus === 'verified' ? new Date().toISOString() : null,
      })
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ document: data });
  } catch (err) {
    console.error('[compliance POST /documents] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to upload compliance document.' });
  }
});

// PATCH /api/compliance/documents/:docId
router.patch('/documents/:docId', requireAuth, requireRole('founder', 'admin'), async (req, res) => {
  try {
    const body = req.body || {};
    const updates = {};
    if (body.verificationStatus && ALLOWED_DOC_VERIFICATION.includes(body.verificationStatus)) {
      updates.verification_status = body.verificationStatus;
      updates.verified_at = body.verificationStatus === 'verified' ? new Date().toISOString() : null;
    }
    if (body.verificationNotes !== undefined) {
      updates.verification_notes = String(body.verificationNotes).trim();
    }
    if (body.issueDate !== undefined) {
      updates.issue_date = body.issueDate ? String(body.issueDate).slice(0, 10) : null;
    }
    if (body.expiryDate !== undefined) {
      updates.expiry_date = body.expiryDate ? String(body.expiryDate).slice(0, 10) : null;
    }

    const { data, error } = await supabaseAdmin
      .from('compliance_documents')
      .update(updates)
      .eq('id', req.params.docId)
      .eq('user_id', req.user.id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ document: data });
  } catch (err) {
    console.error('[compliance PATCH /documents] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to update document.' });
  }
});

// DELETE /api/compliance/documents/:docId
router.delete('/documents/:docId', requireAuth, requireRole('founder', 'admin'), async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('compliance_documents')
      .delete()
      .eq('id', req.params.docId)
      .eq('user_id', req.user.id);

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[compliance DELETE /documents] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to delete document.' });
  }
});

export default router;
