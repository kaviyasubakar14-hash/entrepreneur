import express from 'express';
import crypto from 'node:crypto';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { createLocalizedNotification } from '../services/languageService.js';
import { findDomainByIdOrLabel, getDomainMeta } from '../../shared/complianceEngine.js';
import { processOrderRefund } from './paymentRoutes.js';
import { getActiveConfirmedBusiness } from './businessesRoutes.js';
import { evaluateProductLowStock } from '../services/stockAlertService.js';


const router = express.Router();

function mapVerification(rawStatus) {
  if (rawStatus === 'verified' || rawStatus === 'approved') return 'approved';
  if (rawStatus === 'rejected') return 'rejected';
  return 'pending';
}

function getInitials(name = 'DB') {
  return (
    String(name || 'DB')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'DB'
  );
}

export function isPrepaidPaymentTerms(terms = '') {
  const clean = String(terms || '').trim();
  if (!clean) return true;
  if (/net\s*\d+|credit|cod|cash on delivery|after delivery|post[- ]?delivery/i.test(clean)) {
    return false;
  }
  return /advance|prepaid|before dispatch|upfront|100%|50%/i.test(clean);
}

function mapProductRow(p) {
  return {
    id: p.id,
    sku: p.sku || `SKU-${String(p.id).slice(0, 5).toUpperCase()}`,
    name: p.name,
    category: p.category || 'General Trade',
    businessDomain: p.business_domain || '',
    unitPrice: Number(p.unit_price) || 0,
    moq: Math.max(1, Number(p.moq) || 1),
    unitLabel: p.unit_label || 'units',
    stockAvailable: Math.max(0, Number(p.stock_available) || 0),
    distributorIds: p.distributor_id ? [p.distributor_id] : [],
  };
}

function mapFounderSellerProductRow(p, founderBiz = {}) {
  const domainMeta = findDomainByIdOrLabel(p.business_domain || founderBiz.businessDomain || p.category || '');
  return {
    id: p.id,
    founderId: p.founder_id,
    founderProfileId: p.founder_profile_id || founderBiz.founderProfileId || null,
    founderName: founderBiz.founderName || 'Founder',
    founderBusiness: founderBiz.businessName || founderBiz.founderName || 'Founder Venture',
    sku: p.sku || `FPD-${String(p.id).slice(0, 5).toUpperCase()}`,
    name: p.name,
    description: p.description || '',
    imageUrl: p.image_url || '',
    businessDomain: p.business_domain || domainMeta?.id || 'other',
    businessDomainLabel: getDomainMeta(p.business_domain || domainMeta?.id || 'other')?.label || 'Other',
    category: p.category || domainMeta?.label || 'General Trade',
    wholesalePrice: Number(p.wholesale_price) || 0,
    unitPrice: Number(p.wholesale_price) || 0,
    moq: Math.max(1, Number(p.moq) || 1),
    unitLabel: p.unit_label || 'units',
    stockAvailable: Math.max(0, Number(p.stock_available) || 0),
    packagingInfo: p.packaging_info || '',
    deliveryInfo: p.delivery_info || '',
    paymentTerms: p.payment_terms || 'Advance Payment',
    isAvailable: p.is_available !== false,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  };
}

function mapDistributorRow(row, products = []) {
  const prof = row.profiles || {};
  const domainMeta = getDomainMeta(row.business_domain || row.product_category || '');
  const domainId = row.business_domain || domainMeta?.id || 'other';
  const secondaryDomains = Array.isArray(row.secondary_domains) ? row.secondary_domains : [];

  const serviceLocations =
    Array.isArray(row.service_locations) && row.service_locations.length
      ? row.service_locations
      : String(row.location || prof.district || prof.city || 'Regional')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

  const categories =
    Array.isArray(row.categories) && row.categories.length
      ? row.categories
      : String(row.product_category || domainMeta?.label || 'General Trade')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

  const ownProducts = products.filter((p) => p.distributor_id === row.id);
  const productsDistributed = ownProducts.length
    ? ownProducts.map((p) => p.name)
    : Array.isArray(row.products_distributed) && row.products_distributed.length
    ? row.products_distributed
    : categories;

  const companyName = row.business_name || prof.full_name || 'Distributor Partner';
  return {
    id: row.id,
    ownerUserId: row.user_id,
    companyName,
    initials: getInitials(companyName),
    businessDomain: domainId,
    businessDomainLabel: getDomainMeta(domainId)?.label || 'Other',
    secondaryDomains,
    tagline:
      row.tagline ||
      (row.network_size ? `Retail network: ${row.network_size}` : 'Verified regional distribution partner'),
    categories,
    productsDistributed,
    serviceLocations,
    capacity: row.capacity || row.network_size || 'Regional retail network',
    warehouseArea: row.warehouse_area || 'Regional warehouse',
    fleetSize: row.fleet_size || 'Regional fleet',
    yearsInBusiness: Number(row.years_in_business) || 3,
    verificationStatus: mapVerification(prof.verification_status),
    contactName: row.contact_name || prof.full_name || companyName,
    contactEmail: row.contact_email || prof.email || '',
    contactPhone: prof.phone || row.contact_details || '',
    gstPlaceholder: row.gst_number || 'Pending GSTIN update',
    paymentTerms: row.payment_terms || 'Net 15 / Advance',
    businessDetails:
      prof.bio ||
      `${companyName} distributes ${categories.join(', ')} across ${serviceLocations.join(', ')}.`,
    createdAt: row.created_at,
  };
}

function mapRequestRow(row) {
  const type = row.request_type || (Array.isArray(row.items) && row.items.length > 0 ? 'order' : 'enquiry');
  const distObj = row.distributor || {};
  const founderObj = row.founder || {};
  const code =
    row.request_code ||
    `${type === 'enquiry' ? 'ENQ' : 'ORD'}-${String(row.id).slice(0, 5).toUpperCase()}`;

  if (type === 'enquiry') {
    return {
      id: row.id,
      enquiryCode: code,
      distributorId: row.distributor_id,
      distributorName: row.distributor_name || distObj.business_name || 'Distributor',
      senderId: row.founder_id,
      senderName: row.founder_name || founderObj.full_name || 'Founder',
      senderEmail: row.founder_email || founderObj.email || '',
      senderBusiness: row.founder_business || '',
      subject: row.subject || 'Distribution Enquiry',
      message: row.message || '',
      status: row.request_status || 'open',
      history: Array.isArray(row.history) ? row.history : [],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  const fulfilmentStatus = row.fulfilment_status || row.request_status || 'submitted';
  const paymentTerms = row.payment_terms || 'Advance Payment';
  const paymentStatus = row.payment_status || 'pending';

  return {
    id: row.id,
    orderId: code,
    orderDirection: row.order_direction || 'distributor_to_founder',
    distributorId: row.distributor_id,
    distributorUserId: row.distributor_user_id || distObj.user_id || null,
    distributorName: row.distributor_name || distObj.business_name || 'Distributor',
    founderId: row.founder_id,
    founderName: row.founder_name || founderObj.full_name || 'Founder',
    founderEmail: row.founder_email || founderObj.email || '',
    founderBusiness: row.founder_business || 'Founder Venture',
    deliveryDistrict: row.delivery_district || '',
    deliveryInstructions: row.delivery_instructions || row.notes || '',
    notes: row.notes || row.message || '',
    items: Array.isArray(row.items) ? row.items : [],
    totalAmount: Number(row.total_amount) || 0,
    status: row.request_status || fulfilmentStatus,
    fulfilmentStatus,
    paymentTerms,
    paymentRequiredBeforeDispatch: isPrepaidPaymentTerms(paymentTerms),
    paymentId: row.payment_id || null,
    paymentStatus,
    paymentTransactionId: row.payment_transaction_id || '',
    paymentReference: row.payment_transaction_id || (paymentStatus === 'paid' ? 'PAID_DEMO' : 'PENDING_PAYMENT'),
    paidAt: row.paid_at || null,
    rejectionReason: row.rejection_reason || '',
    carrierName: row.carrier_name || '',
    trackingNumber: row.tracking_number || '',
    trackingUrl: row.tracking_url || '',
    dispatchedAt: row.dispatched_at || null,
    deliveredAt: row.delivered_at || null,
    stockSyncStatus: row.stock_sync_status || 'awaiting_acceptance',
    history: Array.isArray(row.history) ? row.history : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// GET /api/distributors/founders (Discover registered Founder sellers & their wholesale products)
router.get('/founders', requireAuth, async (req, res) => {
  try {
    const {
      domain = '',
      category = '',
      location = '',
      verificationStatus = 'all',
      includeAllDomains = 'false',
      q = '',
    } = req.query || {};

    const [profRes, fpRes, prodRes] = await Promise.all([
      supabaseAdmin.from('profiles').select('*').eq('role', 'founder'),
      supabaseAdmin.from('founder_profiles').select('*'),
      supabaseAdmin.from('founder_products').select('*').order('created_at', { ascending: false }),
    ]);

    if (profRes.error) return res.status(400).json({ error: profRes.error.message });

    const profById = new Map((profRes.data || []).map((p) => [p.id, p]));
    const fpByUserId = new Map((fpRes.data || []).map((fp) => [fp.user_id, fp]));
    const rawProducts = prodRes.data || [];

    const searchLower = String(q || '').trim().toLowerCase();
    const requestedDomain = String(domain || '').trim();
    const targetDomainId =
      requestedDomain && requestedDomain !== 'all' && includeAllDomains !== 'true'
        ? findDomainByIdOrLabel(requestedDomain)?.id || requestedDomain
        : '';

    let founders = [];
    for (const prof of profRes.data || []) {
      const vStatus = mapVerification(prof.verification_status);
      if (vStatus === 'rejected') continue;
      if (verificationStatus === 'verified' && vStatus !== 'approved') continue;
      if (verificationStatus === 'pending' && vStatus !== 'pending') continue;

      const fp = fpByUserId.get(prof.id) || {};
      const domainMeta = findDomainByIdOrLabel(fp.business_domain || fp.business_category || '');
      const businessDomain = fp.business_domain || domainMeta?.id || 'other';
      const secondaryDomains = Array.isArray(fp.secondary_domains) ? fp.secondary_domains : [];

      if (
        targetDomainId &&
        businessDomain !== targetDomainId &&
        !secondaryDomains.includes(targetDomainId)
      ) {
        continue;
      }

      const businessName = fp.business_name || `${prof.full_name}'s Venture`;
      const businessLocation =
        fp.business_location || [prof.district || prof.city, prof.state].filter(Boolean).join(', ') || 'India';

      if (location && location !== 'All') {
        if (!businessLocation.toLowerCase().includes(String(location).toLowerCase())) {
          continue;
        }
      }

      const founderMeta = {
        founderProfileId: fp.id || null,
        founderName: prof.full_name,
        businessName,
        businessDomain,
      };

      const ownProducts = rawProducts
        .filter((p) => p.founder_id === prof.id && p.is_available !== false)
        .map((p) => mapFounderSellerProductRow(p, founderMeta));

      if (category && category !== 'All') {
        const catLower = String(category).toLowerCase();
        const matchesCat =
          (fp.business_category || '').toLowerCase() === catLower ||
          ownProducts.some((p) => p.category.toLowerCase() === catLower);
        if (!matchesCat) continue;
      }

      if (searchLower) {
        const hit =
          businessName.toLowerCase().includes(searchLower) ||
          (prof.full_name || '').toLowerCase().includes(searchLower) ||
          (fp.business_subdomain || '').toLowerCase().includes(searchLower) ||
          (fp.business_description || '').toLowerCase().includes(searchLower) ||
          ownProducts.some(
            (p) =>
              p.name.toLowerCase().includes(searchLower) ||
              p.sku.toLowerCase().includes(searchLower) ||
              p.description.toLowerCase().includes(searchLower)
          );
        if (!hit) continue;
      }

      founders.push({
        id: prof.id, // Seller Founder user_id
        founderProfileId: fp.id || null,
        founderName: prof.full_name,
        initials: getInitials(businessName),
        businessName,
        businessDomain,
        businessDomainLabel: getDomainMeta(businessDomain)?.label || 'Other',
        businessSubdomain: fp.business_subdomain || '',
        secondaryDomains,
        businessStage: fp.business_stage || 'Early Stage',
        location: businessLocation,
        city: prof.city || '',
        district: prof.district || '',
        state: prof.state || '',
        description: fp.business_description || prof.bio || `${businessName} wholesale supplier on Udyora.`,
        contactEmail: prof.email || '',
        contactPhone: prof.phone || '',
        verificationStatus: vStatus,
        productCount: ownProducts.length,
        products: ownProducts,
      });
    }

    // Prioritize founders with listed B2B products first
    founders.sort((a, b) => b.productCount - a.productCount);

    const products = founders.flatMap((f) => f.products);
    return res.json({ founders, products });
  } catch (err) {
    console.error('[distributors/founders GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load founder sellers.' });
  }
});

// GET /api/distributors (Discovery: registered non-rejected distributor partners)
router.get('/', requireAuth, async (req, res) => {
  try {
    const {
      domain = '',
      category = '',
      district = '',
      verificationStatus = 'all',
      includeAllDomains = 'false',
    } = req.query || {};

    const [distRes, prodRes] = await Promise.all([
      supabaseAdmin
        .from('distributors')
        .select('*, profiles!distributors_user_id_fkey(id, full_name, email, phone, city, state, district, bio, preferred_language, verification_status)')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('distributor_products')
        .select('*')
        .order('created_at', { ascending: false }),
    ]);

    if (distRes.error) return res.status(400).json({ error: distRes.error.message });
    const rawProducts = prodRes.data || [];

    let list = (distRes.data || [])
      .map((row) => mapDistributorRow(row, rawProducts))
      .filter((d) => d.verificationStatus !== 'rejected');

    if (verificationStatus === 'verified' || verificationStatus === 'approved') {
      list = list.filter((d) => d.verificationStatus === 'approved');
    } else if (verificationStatus === 'pending') {
      list = list.filter((d) => d.verificationStatus === 'pending');
    }

    const requestedDomain = String(domain || '').trim();
    if (requestedDomain && requestedDomain !== 'all' && includeAllDomains !== 'true') {
      const targetMeta = findDomainByIdOrLabel(requestedDomain);
      const targetId = targetMeta?.id || requestedDomain;
      list = list.filter(
        (d) => d.businessDomain === targetId || (d.secondaryDomains || []).includes(targetId)
      );
    }

    if (category && category !== 'All') {
      const catLower = String(category).trim().toLowerCase();
      list = list.filter((d) => d.categories.some((c) => c.toLowerCase() === catLower));
    }

    if (district && district !== 'All') {
      const distLower = String(district).trim().toLowerCase();
      list = list.filter((d) =>
        d.serviceLocations.some((loc) => loc.toLowerCase().includes(distLower))
      );
    }

    list.sort((a, b) => {
      if (a.verificationStatus !== b.verificationStatus) {
        return a.verificationStatus === 'approved' ? -1 : 1;
      }
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });

    const visibleIds = new Set(list.map((d) => d.id));
    const mappedProducts = rawProducts
      .filter((p) => visibleIds.has(p.distributor_id))
      .map(mapProductRow);

    return res.json({ distributors: list, products: mappedProducts });
  } catch (err) {
    console.error('[distributors GET /] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load distributors.' });
  }
});

// GET /api/distributors/me
router.get('/me', requireAuth, requireRole('distributor', 'admin'), async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('distributors')
    .select('*, profiles!distributors_user_id_fkey(id, full_name, email, phone, city, state, district, bio, preferred_language, verification_status)')
    .eq('user_id', req.user.id)
    .maybeSingle();

  if (error) return res.status(400).json({ error: error.message });
  if (!data) return res.json({ distributor: null, products: [] });
  const { data: prods } = await supabaseAdmin
    .from('distributor_products')
    .select('*')
    .eq('distributor_id', data.id);
  return res.json({
    distributor: mapDistributorRow(data, prods || []),
    products: (prods || []).map(mapProductRow),
  });
});

// PUT /api/distributors/me
router.put('/me', requireAuth, requireRole('distributor', 'admin'), async (req, res) => {
  try {
    const b = req.body || {};
    const domainMeta = b.businessDomain ? findDomainByIdOrLabel(b.businessDomain) : null;

    if (b.businessDetails !== undefined) {
      await supabaseAdmin
        .from('profiles')
        .update({ bio: String(b.businessDetails).trim() })
        .eq('id', req.user.id);
    }

    const rawRegionInput =
      b.serviceLocations !== undefined
        ? b.serviceLocations
        : b.region !== undefined
          ? b.region
          : b.location;
    const serviceLocations =
      rawRegionInput === undefined
        ? undefined
        : Array.isArray(rawRegionInput)
          ? rawRegionInput.map((s) => String(s).trim()).filter(Boolean)
          : String(rawRegionInput || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);

    const rawCategoriesInput =
      b.categories !== undefined && b.categories !== ''
        ? b.categories
        : b.productCategory !== undefined
          ? b.productCategory
          : b.categories;
    const categories =
      rawCategoriesInput === undefined
        ? undefined
        : Array.isArray(rawCategoriesInput)
          ? rawCategoriesInput.map((s) => String(s).trim()).filter(Boolean)
          : String(rawCategoriesInput || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);

    const rawProductsInput =
      b.products !== undefined
        ? b.products
        : b.productsDistributed !== undefined
          ? b.productsDistributed
          : undefined;
    const productsList =
      rawProductsInput === undefined
        ? undefined
        : Array.isArray(rawProductsInput)
          ? rawProductsInput.map((s) => String(s).trim()).filter(Boolean)
          : String(rawProductsInput || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);

    const payload = {
      user_id: req.user.id,
      ...(b.businessName !== undefined || b.companyName !== undefined
        ? { business_name: String(b.businessName ?? b.companyName).trim() }
        : {}),
      ...(domainMeta ? { business_domain: domainMeta.id } : {}),
      ...(b.tagline !== undefined ? { tagline: String(b.tagline).trim() } : {}),
      ...(serviceLocations !== undefined
        ? {
            service_locations: serviceLocations,
            location: serviceLocations.join(', '),
          }
        : b.location !== undefined
          ? { location: String(b.location).trim() }
          : {}),
      ...(categories !== undefined
        ? {
            categories,
            product_category: categories.join(', '),
          }
        : b.productCategory !== undefined
          ? { product_category: String(b.productCategory).trim() }
          : {}),
      ...(productsList !== undefined ? { products_distributed: productsList } : {}),
      ...(b.networkSize !== undefined || b.capacity !== undefined
        ? {
            network_size: String(b.networkSize ?? b.capacity).trim(),
            capacity: String(b.capacity ?? b.networkSize).trim(),
          }
        : {}),
      ...(b.warehouseArea !== undefined ? { warehouse_area: String(b.warehouseArea).trim() } : {}),
      ...(b.fleetSize !== undefined ? { fleet_size: String(b.fleetSize).trim() } : {}),
      ...(b.paymentTerms !== undefined ? { payment_terms: String(b.paymentTerms).trim() } : {}),
      ...(b.contactDetails !== undefined ? { contact_details: String(b.contactDetails).trim() } : {}),
      ...(b.contactEmail !== undefined ? { contact_email: String(b.contactEmail).trim() } : {}),
      ...(b.contactName !== undefined ? { contact_name: String(b.contactName).trim() } : {}),
      ...(b.gstNumber !== undefined ? { gst_number: String(b.gstNumber).trim() } : {}),
    };

    let { data, error } = await supabaseAdmin
      .from('distributors')
      .upsert(payload, { onConflict: 'user_id' })
      .select('*, profiles!distributors_user_id_fkey(id, full_name, email, phone, city, state, district, bio, preferred_language, verification_status)')
      .single();

    if (error && (error.code === '42703' || error.code === 'PGRST204')) {
      const safePayload = {
        user_id: req.user.id,
        ...(payload.business_name !== undefined ? { business_name: payload.business_name } : {}),
        ...(payload.location !== undefined ? { location: payload.location } : {}),
        ...(payload.service_locations !== undefined ? { service_locations: payload.service_locations } : {}),
        ...(payload.product_category !== undefined ? { product_category: payload.product_category } : {}),
        ...(payload.categories !== undefined ? { categories: payload.categories } : {}),
        ...(payload.network_size !== undefined ? { network_size: payload.network_size } : {}),
        ...(payload.contact_details !== undefined ? { contact_details: payload.contact_details } : {}),
      };
      const fb = await supabaseAdmin
        .from('distributors')
        .upsert(safePayload, { onConflict: 'user_id' })
        .select('*, profiles!distributors_user_id_fkey(id, full_name, email, phone, city, state, district, bio, preferred_language, verification_status)')
        .single();
      data = fb.data;
      error = fb.error;
    }

    if (error) return res.status(400).json({ error: error.message });
    const { data: prods } = await supabaseAdmin
      .from('distributor_products')
      .select('*')
      .eq('distributor_id', data.id);
    const mapped = mapDistributorRow(data, prods || []);
    return res.json({
      distributor: {
        ...mapped,
        business_name: data.business_name || mapped.businessName || '',
        location: data.location || (mapped.serviceLocations || []).join(', '),
        service_locations: Array.isArray(data.service_locations) ? data.service_locations : [],
        product_category: data.product_category || (Array.isArray(data.categories) ? data.categories.filter(Boolean).join(', ') : ''),
        categories: Array.isArray(data.categories) ? data.categories : mapped.categories || [],
        products_distributed: Array.isArray(data.products_distributed) ? data.products_distributed : [],
        network_size: data.network_size || data.capacity || '',
        capacity: data.capacity || data.network_size || '',
        business_domain: data.business_domain || mapped.businessDomain || '',
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Unable to update distributor profile.' });
  }
});

// Preserved legacy catalogue endpoints for distributor profile metadata if invoked directly
router.post('/me/products', requireAuth, requireRole('distributor', 'admin'), async (req, res) => {
  try {
    const { data: myDist } = await supabaseAdmin
      .from('distributors')
      .select('id, business_domain')
      .eq('user_id', req.user.id)
      .maybeSingle();
    if (!myDist) return res.status(404).json({ error: 'Distributor profile not found.' });

    const { sku, name, category, unitPrice, moq, unitLabel, stockAvailable } = req.body || {};
    if (!String(name || '').trim()) {
      return res.status(400).json({ error: 'Product name is required.' });
    }

    const { data, error } = await supabaseAdmin
      .from('distributor_products')
      .insert({
        id: crypto.randomUUID(),
        distributor_id: myDist.id,
        user_id: req.user.id,
        sku: String(sku || `SKU-${Date.now().toString(36).toUpperCase()}`).trim(),
        name: String(name).trim(),
        category: String(category || 'General Trade').trim(),
        business_domain: myDist.business_domain || '',
        unit_price: Math.max(0, Number(unitPrice) || 0),
        moq: Math.max(1, Number(moq) || 1),
        unit_label: String(unitLabel || 'units').trim(),
        stock_available: Math.max(0, Number(stockAvailable) || 0),
      })
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ product: mapProductRow(data) });
  } catch {
    return res.status(500).json({ error: 'Unable to add product.' });
  }
});

router.put('/me/products/:productId', requireAuth, requireRole('distributor', 'admin'), async (req, res) => {
  try {
    const { sku, name, category, unitPrice, moq, unitLabel, stockAvailable } = req.body || {};
    const patch = {
      ...(sku !== undefined ? { sku: String(sku).trim() } : {}),
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(category !== undefined ? { category: String(category).trim() } : {}),
      ...(unitPrice !== undefined ? { unit_price: Math.max(0, Number(unitPrice) || 0) } : {}),
      ...(moq !== undefined ? { moq: Math.max(1, Number(moq) || 1) } : {}),
      ...(unitLabel !== undefined ? { unit_label: String(unitLabel).trim() } : {}),
      ...(stockAvailable !== undefined ? { stock_available: Math.max(0, Number(stockAvailable) || 0) } : {}),
    };

    const { data, error } = await supabaseAdmin
      .from('distributor_products')
      .update(patch)
      .eq('id', req.params.productId)
      .eq('user_id', req.user.id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ product: mapProductRow(data) });
  } catch {
    return res.status(500).json({ error: 'Unable to update product.' });
  }
});

router.delete('/me/products/:productId', requireAuth, requireRole('distributor', 'admin'), async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('distributor_products')
      .delete()
      .eq('id', req.params.productId)
      .eq('user_id', req.user.id);

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Unable to remove product.' });
  }
});

// GET /api/distributor-requests (scoped to caller: enquiries & B2B orders)
router.get('/requests', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const role = req.profile?.role;

    let rows = [];
    if (role === 'distributor') {
      const { data: myDist } = await supabaseAdmin
        .from('distributors')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle();

      if (!myDist) return res.json({ requests: [], enquiries: [], orders: [] });

      const { data, error } = await supabaseAdmin
        .from('distributor_requests')
        .select('*')
        .eq('distributor_id', myDist.id)
        .order('created_at', { ascending: false });

      if (error) return res.status(400).json({ error: error.message });
      rows = data || [];
    } else if (role === 'admin') {
      const { data, error } = await supabaseAdmin
        .from('distributor_requests')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) return res.status(400).json({ error: error.message });
      rows = data || [];
    } else {
      const { data, error } = await supabaseAdmin
        .from('distributor_requests')
        .select('*')
        .eq('founder_id', userId)
        .order('created_at', { ascending: false });

      if (error) return res.status(400).json({ error: error.message });
      rows = data || [];
    }

    const enquiries = rows
      .filter((r) => r.request_type === 'enquiry')
      .map(mapRequestRow);

    // Founder sellers see incoming orders once submitted (never unsubmitted buyer drafts)
    const orders = rows
      .filter((r) => r.request_type !== 'enquiry')
      .filter((r) => {
        if (role === 'founder') {
          return (r.fulfilment_status || r.request_status) !== 'draft';
        }
        return true;
      })
      .map(mapRequestRow);

    return res.json({ requests: rows, enquiries, orders });
  } catch {
    return res.status(500).json({ error: 'Unable to fetch distributor requests.' });
  }
});

// Validate order items against seller's founder_products in DB
async function validateAndPriceOrderItems(founderId, items = []) {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: 'Order requires at least one product item.' };
  }

  const { data: sellerProducts, error: fpErr } = await supabaseAdmin
    .from('founder_products')
    .select('*')
    .eq('founder_id', founderId);

  if (fpErr) return { error: fpErr.message };
  const byId = new Map((sellerProducts || []).map((p) => [p.id, p]));
  const validatedItems = [];
  let totalAmount = 0;
  let derivedTerms = '';

  for (const rawItem of items) {
    const product = byId.get(rawItem.productId);
    if (!product) {
      return { error: `Product (${rawItem.name || rawItem.productId}) does not belong to this founder seller.` };
    }
    if (product.is_available === false) {
      return { error: `${product.name} is currently unavailable for ordering.` };
    }
    const qty = Number(rawItem.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      return { error: `Invalid quantity for ${product.name}.` };
    }
    const moq = Math.max(1, Number(product.moq) || 1);
    if (qty < moq) {
      return { error: `Minimum order quantity for ${product.name} is ${moq} ${product.unit_label || 'units'}.` };
    }
    const stock = Math.max(0, Number(product.stock_available) || 0);
    if (qty > stock) {
      return { error: `Insufficient stock for ${product.name}: requested ${qty}, only ${stock} available.` };
    }

    const unitPrice = Math.max(0, Number(product.wholesale_price) || 0);
    totalAmount += qty * unitPrice;
    if (!derivedTerms && product.payment_terms) {
      derivedTerms = product.payment_terms;
    }

    validatedItems.push({
      productId: product.id,
      sku: product.sku || '',
      name: product.name,
      unitPrice,
      moq,
      unitLabel: product.unit_label || 'units',
      quantity: qty,
      paymentTerms: product.payment_terms || '',
    });
  }

  return { validatedItems, totalAmount, derivedTerms };
}

async function adjustSellerStockForOrder(items = [], mode = 'deduct') {
  for (const item of items) {
    const { data: prod } = await supabaseAdmin
      .from('founder_products')
      .select('id, stock_available, name')
      .eq('id', item.productId)
      .maybeSingle();
    if (!prod) continue;
    const current = Math.max(0, Number(prod.stock_available) || 0);
    const qty = Math.max(0, Number(item.quantity) || 0);
    if (mode === 'deduct' && current < qty) {
      return { error: `Insufficient stock for ${prod.name}: requested ${qty}, remaining ${current}.` };
    }
    const nextStock = mode === 'deduct' ? current - qty : current + qty;
    await supabaseAdmin
      .from('founder_products')
      .update({ stock_available: nextStock })
      .eq('id', prod.id);
  }
  return { ok: true };
}

// POST /api/distributor-requests
// - enquiry: Founder -> Distributor partnership enquiry (preserved)
// - order: Distributor (Buyer) -> Founder (Seller) wholesale product purchase order
router.post('/requests', requireAuth, async (req, res) => {
  try {
    const role = req.profile?.role;
    const body = req.body || {};
    const type = body.requestType === 'enquiry' ? 'enquiry' : 'order';

    if (type === 'enquiry') {
      if (!['founder', 'admin'].includes(role)) {
        return res.status(403).json({ error: 'Only founders can send distributor partnership enquiries.' });
      }
      const { distributorId, subject = '', message = '' } = body;
      if (!distributorId) return res.status(400).json({ error: 'distributorId is required.' });

      const { data: distRow, error: dErr } = await supabaseAdmin
        .from('distributors')
        .select('*, profiles!distributors_user_id_fkey(id, verification_status)')
        .eq('id', distributorId)
        .maybeSingle();

      if (dErr || !distRow) {
        return res.status(404).json({ error: 'Selected distributor was not found.' });
      }
      if (distRow.profiles?.verification_status === 'rejected') {
        return res.status(403).json({ error: 'Rejected distributors cannot receive requests.' });
      }
      if (String(subject).trim().length < 3 || String(message).trim().length < 5) {
        return res.status(400).json({ error: 'Enquiry requires a subject and message.' });
      }

      const { data: founderProf } = await supabaseAdmin
        .from('founder_profiles')
        .select('business_name')
        .eq('user_id', req.user.id)
        .maybeSingle();

      const code = `ENQ-${Math.floor(2000 + Math.random() * 8000)}`;
      const now = new Date().toISOString();

      const { data, error } = await supabaseAdmin
        .from('distributor_requests')
        .insert({
          id: crypto.randomUUID(),
          request_code: code,
          request_type: 'enquiry',
          order_direction: 'founder_to_distributor_enquiry',
          founder_id: req.user.id,
          distributor_id: distributorId,
          distributor_user_id: distRow.user_id || null,
          subject: String(subject).trim(),
          message: String(message).trim(),
          founder_name: req.profile?.full_name || 'Founder',
          founder_email: req.profile?.email || req.user.email || '',
          founder_business: founderProf?.business_name || req.profile?.full_name || 'Founder Venture',
          distributor_name: distRow.business_name || 'Distributor',
          request_status: 'open',
          fulfilment_status: 'submitted',
          history: [
            {
              status: 'open',
              by: req.profile?.full_name || 'Founder',
              note: String(message).trim(),
              at: now,
            },
          ],
        })
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });

      if (distRow.user_id) {
        await createLocalizedNotification(supabaseAdmin, {
          userId: distRow.user_id,
          templateKey: 'distributorRequest',
          params: { name: req.profile?.full_name || 'A founder' },
        });
      }

      return res.status(201).json({ request: data, enquiry: mapRequestRow(data) });
    }

    // Reversed Wholesale Order: DISTRIBUTOR = BUYER -> FOUNDER = SELLER
    if (!['distributor', 'admin'].includes(role)) {
      return res.status(403).json({
        error: 'Wholesale purchase orders must be submitted by a Distributor buying from a Founder seller.',
      });
    }

    const founderId = body.founderId || body.sellerFounderId;
    if (!founderId) {
      return res.status(400).json({ error: 'founderId (seller founder) is required to place an order.' });
    }

    const deliveryDistrict = String(body.deliveryDistrict || '').trim();
    if (!deliveryDistrict) {
      return res.status(400).json({ error: 'Delivery district is required.' });
    }

    const { data: myDist } = await supabaseAdmin
      .from('distributors')
      .select('id, business_name, payment_terms')
      .eq('user_id', req.user.id)
      .maybeSingle();

    const targetDistributorId = myDist?.id || body.distributorId;
    if (!targetDistributorId) {
      return res.status(404).json({ error: 'Distributor profile not found for buyer account.' });
    }

    const { data: sellerProf } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, role, verification_status')
      .eq('id', founderId)
      .maybeSingle();

    if (!sellerProf || sellerProf.role !== 'founder') {
      return res.status(404).json({ error: 'Selected founder seller account not found.' });
    }
    if (sellerProf.verification_status === 'rejected') {
      return res.status(403).json({ error: 'Rejected seller accounts cannot receive orders.' });
    }

    const { data: sellerBiz } = await supabaseAdmin
      .from('founder_profiles')
      .select('business_name')
      .eq('user_id', founderId)
      .maybeSingle();

    // Prevent duplicate submissions (by explicit idempotencyKey OR identical active order in last 15s)
    const idempotencyKey = String(body.idempotencyKey || '').trim();
    const { data: recentOrders } = await supabaseAdmin
      .from('distributor_requests')
      .select('*')
      .eq('distributor_id', targetDistributorId)
      .eq('founder_id', founderId);

    const activeRecent = (recentOrders || []).filter((o) => o.request_type === 'order');
    if (idempotencyKey && activeRecent.some((o) => o.idempotency_key === idempotencyKey)) {
      return res.status(409).json({
        error: 'Duplicate order submission prevented.',
      });
    }

    const validation = await validateAndPriceOrderItems(founderId, body.items || []);
    if (validation.error) {
      return res.status(400).json({ error: validation.error });
    }

    const isDupPayload =
      !body.saveAsDraft &&
      activeRecent.some((o) => {
        if ((o.fulfilment_status || o.request_status) === 'cancelled') return false;
        const ageMs = Date.now() - new Date(o.created_at).getTime();
        if (ageMs > 15_000) return false;
        return (
          o.delivery_district === deliveryDistrict &&
          Number(o.total_amount) === validation.totalAmount &&
          JSON.stringify(o.items?.map((i) => [i.productId, i.quantity])) ===
            JSON.stringify(validation.validatedItems.map((i) => [i.productId, i.quantity]))
        );
      });

    if (isDupPayload) {
      return res.status(409).json({
        error: 'Duplicate order detected. Please review My Orders before submitting again.',
      });
    }

    const isDraft = Boolean(body.saveAsDraft);
    const initialFulfilment = isDraft ? 'draft' : 'submitted';
    const agreedPaymentTerms =
      String(body.paymentTerms || validation.derivedTerms || myDist?.payment_terms || 'Advance Payment').trim();

    const code = `ORD-${Math.floor(2000 + Math.random() * 8000)}`;
    const now = new Date().toISOString();
    const distDisplayName = myDist?.business_name || req.profile?.full_name || 'Distributor';

    const insertPayload = {
      id: crypto.randomUUID(),
      request_code: code,
      request_type: 'order',
      order_direction: 'distributor_to_founder',
      founder_id: founderId,
      distributor_id: targetDistributorId,
      distributor_user_id: req.user.id,
      subject: `Wholesale Order ${code}`,
      message: String(body.deliveryInstructions || body.notes || '').trim(),
      delivery_district: deliveryDistrict,
      delivery_instructions: String(body.deliveryInstructions || body.notes || '').trim(),
      notes: String(body.deliveryInstructions || body.notes || '').trim(),
      items: validation.validatedItems,
      total_amount: validation.totalAmount,
      payment_terms: agreedPaymentTerms,
      payment_status: 'pending',
      fulfilment_status: initialFulfilment,
      stock_sync_status: isDraft ? 'draft' : 'awaiting_acceptance',
      idempotency_key: idempotencyKey,
      founder_name: sellerProf.full_name || 'Founder',
      founder_email: sellerProf.email || '',
      founder_business: sellerBiz?.business_name || sellerProf.full_name || 'Founder Venture',
      distributor_name: distDisplayName,
      request_status: initialFulfilment,
      history: [
        {
          status: initialFulfilment,
          by: distDisplayName,
          note: isDraft
            ? `Order draft saved for ${deliveryDistrict}`
            : `Order submitted for ${deliveryDistrict} (${agreedPaymentTerms})`,
          at: now,
        },
      ],
    };

    const { data, error } = await supabaseAdmin
      .from('distributor_requests')
      .insert(insertPayload)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });

    if (!isDraft) {
      await createLocalizedNotification(supabaseAdmin, {
        userId: founderId,
        templateKey: 'orderSubmitted',
        params: {
          distributorName: distDisplayName,
          orderCode: code,
          amount: validation.totalAmount,
        },
      });
    }

    const mapped = mapRequestRow(data);
    return res.status(201).json({ request: data, order: mapped });
  } catch (err) {
    console.error('[distributor-requests POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to submit request.' });
  }
});

// PUT /api/distributor-requests/:id
router.put('/requests/:id', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const status = String(body.status || '').trim();
    const role = req.profile?.role;

    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from('distributor_requests')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchErr) return res.status(400).json({ error: fetchErr.message });
    if (!existing) return res.status(404).json({ error: 'Record not found.' });

    // 1. Enquiry transitions (Founder -> Distributor enquiry)
    if (existing.request_type === 'enquiry') {
      const allowedEnq = ['open', 'responded', 'accepted', 'rejected', 'cancelled', 'closed'];
      if (!allowedEnq.includes(status)) {
        return res.status(400).json({ error: 'Invalid enquiry status.' });
      }
      if (role === 'founder') {
        if (existing.founder_id !== req.user.id || status !== 'cancelled') {
          return res.status(403).json({ error: 'Founders can only cancel their own enquiries.' });
        }
      } else if (role === 'distributor') {
        const { data: myDist } = await supabaseAdmin
          .from('distributors')
          .select('id')
          .eq('user_id', req.user.id)
          .maybeSingle();
        if (!myDist || existing.distributor_id !== myDist.id) {
          return res.status(403).json({ error: 'You can only respond to enquiries sent to your company.' });
        }
      } else if (role !== 'admin') {
        return res.status(403).json({ error: 'Unauthorized.' });
      }

      const nextHistory = [
        ...(Array.isArray(existing.history) ? existing.history : []),
        {
          status,
          by: req.profile?.full_name || role,
          note: String(body.responseNote || '').trim() || `Enquiry ${status}`,
          at: new Date().toISOString(),
        },
      ];

      const { data, error } = await supabaseAdmin
        .from('distributor_requests')
        .update({ request_status: status, history: nextHistory })
        .eq('id', existing.id)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ request: data, enquiry: mapRequestRow(data) });
    }

    // 2. B2B Order Lifecycle: FOUNDER = SELLER, DISTRIBUTOR = BUYER
    const now = new Date().toISOString();
    const currentFulfil = existing.fulfilment_status || existing.request_status || 'submitted';

    // Action: Distributor updates own order (submit draft OR cancel)
    if (role === 'distributor') {
      const { data: myDist } = await supabaseAdmin
        .from('distributors')
        .select('id, business_name')
        .eq('user_id', req.user.id)
        .maybeSingle();

      const ownsOrder =
        existing.distributor_user_id === req.user.id ||
        (myDist && existing.distributor_id === myDist.id);
      if (!ownsOrder) {
        return res.status(403).json({ error: 'You cannot modify another distributor\'s orders.' });
      }

      if (status === 'submitted' || status === 'submit') {
        if (currentFulfil !== 'draft') {
          return res.status(400).json({ error: 'Only draft orders can be submitted.' });
        }
        const validation = await validateAndPriceOrderItems(existing.founder_id, existing.items || []);
        if (validation.error) return res.status(400).json({ error: validation.error });

        const nextHistory = [
          ...(Array.isArray(existing.history) ? existing.history : []),
          {
            status: 'submitted',
            by: existing.distributor_name || req.profile?.full_name || 'Distributor',
            note: `Order submitted for ${existing.delivery_district}`,
            at: now,
          },
        ];

        const { data, error } = await supabaseAdmin
          .from('distributor_requests')
          .update({
            fulfilment_status: 'submitted',
            request_status: 'submitted',
            items: validation.validatedItems,
            total_amount: validation.totalAmount,
            stock_sync_status: 'awaiting_acceptance',
            history: nextHistory,
          })
          .eq('id', existing.id)
          .select()
          .single();

        if (error) return res.status(400).json({ error: error.message });

        await createLocalizedNotification(supabaseAdmin, {
          userId: existing.founder_id,
          templateKey: 'orderSubmitted',
          params: {
            distributorName: existing.distributor_name || 'Distributor',
            orderCode: existing.request_code || existing.id,
            amount: validation.totalAmount,
          },
        });
        return res.json({ request: data, order: mapRequestRow(data) });
      }

      if (status === 'cancelled') {
        if (!['draft', 'submitted', 'pending', 'accepted'].includes(currentFulfil)) {
          return res.status(400).json({ error: `Orders in ${currentFulfil} state cannot be cancelled by buyer.` });
        }
        if (currentFulfil === 'accepted') {
          await adjustSellerStockForOrder(existing.items || [], 'release');
        }
        const nextHistory = [
          ...(Array.isArray(existing.history) ? existing.history : []),
          {
            status: 'cancelled',
            by: existing.distributor_name || req.profile?.full_name || 'Distributor',
            note: String(body.responseNote || body.reason || 'Order cancelled by distributor').trim(),
            at: now,
          },
        ];

        const { data, error } = await supabaseAdmin
          .from('distributor_requests')
          .update({
            fulfilment_status: 'cancelled',
            request_status: 'cancelled',
            stock_sync_status: 'released',
            history: nextHistory,
          })
          .eq('id', existing.id)
          .select()
          .single();

        if (error) return res.status(400).json({ error: error.message });

        let refundResult = { refunded: false };
        if (existing.payment_status === 'paid') {
          refundResult = await processOrderRefund(data, body.responseNote || 'Order cancelled by buyer');
        }
        const { data: finalRow } = await supabaseAdmin
          .from('distributor_requests')
          .select('*')
          .eq('id', existing.id)
          .single();
        return res.json({ request: finalRow, order: mapRequestRow(finalRow), refund: refundResult });
      }

      return res.status(403).json({
        error: 'Distributors cannot accept, reject, dispatch, or deliver orders placed to a founder seller.',
      });
    }

    // Action: Seller Founder (or Admin) manages incoming order
    if (role !== 'founder' && role !== 'admin') {
      return res.status(403).json({ error: 'Only the seller founder can manage incoming orders.' });
    }
    if (role === 'founder' && existing.founder_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only manage incoming orders for your own business.' });
    }
    if (currentFulfil === 'draft') {
      return res.status(400).json({ error: 'Draft order has not been submitted by the distributor yet.' });
    }

    const sellerLabel = existing.founder_business || req.profile?.full_name || 'Founder Seller';

    // Confirm / update payment terms before payment
    if (status === 'update_terms') {
      if (existing.payment_status === 'paid') {
        return res.status(400).json({ error: 'Cannot change payment terms after order has been paid.' });
      }
      if (['rejected', 'cancelled', 'delivered'].includes(currentFulfil)) {
        return res.status(400).json({ error: 'Cannot update payment terms on a closed order.' });
      }
      const nextTerms = String(body.paymentTerms || '').trim();
      if (!nextTerms) return res.status(400).json({ error: 'paymentTerms is required.' });
      const needsAdvance = isPrepaidPaymentTerms(nextTerms);
      const nextPayStatus = needsAdvance ? 'awaiting_payment' : 'pending';
      const nextReqStatus = currentFulfil === 'accepted' ? (needsAdvance ? 'awaiting_payment' : 'accepted') : existing.request_status;
      const nextHistory = [
        ...(Array.isArray(existing.history) ? existing.history : []),
        {
          status: 'terms_updated',
          by: sellerLabel,
          note: `Agreed payment terms confirmed as "${nextTerms}"`,
          at: now,
        },
      ];
      const { data, error } = await supabaseAdmin
        .from('distributor_requests')
        .update({
          payment_terms: nextTerms,
          payment_status: nextPayStatus,
          request_status: nextReqStatus,
          history: nextHistory,
        })
        .eq('id', existing.id)
        .select()
        .single();
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ request: data, order: mapRequestRow(data) });
    }

    if (status === 'accepted') {
      if (!['submitted', 'pending'].includes(currentFulfil)) {
        return res.status(400).json({ error: `Cannot accept order in ${currentFulfil} state.` });
      }

      const stockRes = await adjustSellerStockForOrder(existing.items || [], 'deduct');
      if (stockRes.error) {
        return res.status(400).json({ error: stockRes.error });
      }

      const agreedTerms = String(body.paymentTerms || existing.payment_terms || 'Advance Payment').trim();
      const requiresPrepayment = isPrepaidPaymentTerms(agreedTerms);
      const nextPayStatus =
        existing.payment_status === 'paid'
          ? 'paid'
          : requiresPrepayment
          ? 'awaiting_payment'
          : 'pending';
      const nextReqStatus =
        existing.payment_status === 'paid'
          ? 'paid'
          : requiresPrepayment
          ? 'awaiting_payment'
          : 'accepted';

      const nextHistory = [
        ...(Array.isArray(existing.history) ? existing.history : []),
        {
          status: nextReqStatus,
          by: sellerLabel,
          note:
            String(body.responseNote || '').trim() ||
            `Order accepted with terms: ${agreedTerms}${requiresPrepayment ? ' (awaiting distributor payment)' : ''}`,
          at: now,
        },
      ];

      const { data, error } = await supabaseAdmin
        .from('distributor_requests')
        .update({
          fulfilment_status: 'accepted',
          request_status: nextReqStatus,
          payment_terms: agreedTerms,
          payment_status: nextPayStatus,
          stock_sync_status: 'reserved_or_deducted',
          history: nextHistory,
        })
        .eq('id', existing.id)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });

      if (existing.distributor_user_id) {
        await createLocalizedNotification(supabaseAdmin, {
          userId: existing.distributor_user_id,
          templateKey: 'orderAccepted',
          params: {
            founderBusiness: sellerLabel,
            orderCode: existing.request_code || existing.id,
            paymentTerms: agreedTerms,
          },
        });
      }

      return res.json({ request: data, order: mapRequestRow(data) });
    }

    if (status === 'rejected') {
      if (!['submitted', 'pending'].includes(currentFulfil)) {
        return res.status(400).json({ error: `Cannot reject order in ${currentFulfil} state.` });
      }
      const reason = String(body.rejectionReason || body.responseNote || body.reason || '').trim();
      if (!reason) {
        return res.status(400).json({ error: 'Please enter a reason when rejecting an order.' });
      }
      const nextHistory = [
        ...(Array.isArray(existing.history) ? existing.history : []),
        { status: 'rejected', by: sellerLabel, note: reason, at: now },
      ];

      const { data, error } = await supabaseAdmin
        .from('distributor_requests')
        .update({
          fulfilment_status: 'rejected',
          request_status: 'rejected',
          rejection_reason: reason,
          stock_sync_status: 'no_stock_deducted',
          history: nextHistory,
        })
        .eq('id', existing.id)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });

      if (existing.distributor_user_id) {
        await createLocalizedNotification(supabaseAdmin, {
          userId: existing.distributor_user_id,
          templateKey: 'orderRejected',
          params: {
            founderBusiness: sellerLabel,
            orderCode: existing.request_code || existing.id,
            reason,
          },
        });
      }

      return res.json({ request: data, order: mapRequestRow(data) });
    }

    if (status === 'processing') {
      if (!['accepted', 'processing'].includes(currentFulfil)) {
        return res.status(400).json({ error: 'Order must be accepted before moving to Processing.' });
      }
      const nextHistory = [
        ...(Array.isArray(existing.history) ? existing.history : []),
        {
          status: 'processing',
          by: sellerLabel,
          note: String(body.responseNote || 'Packing and quality check in progress').trim(),
          at: now,
        },
      ];
      const { data, error } = await supabaseAdmin
        .from('distributor_requests')
        .update({
          fulfilment_status: 'processing',
          request_status: 'processing',
          history: nextHistory,
        })
        .eq('id', existing.id)
        .select()
        .single();
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ request: data, order: mapRequestRow(data) });
    }

    if (status === 'dispatched') {
      if (!['accepted', 'processing'].includes(currentFulfil)) {
        return res.status(400).json({ error: 'Order must be accepted or processing before dispatching.' });
      }
      if (isPrepaidPaymentTerms(existing.payment_terms) && existing.payment_status !== 'paid') {
        return res.status(400).json({
          error: `Payment terms (${existing.payment_terms}) require completed payment before dispatch.`,
        });
      }

      const carrierName = String(body.carrierName || 'Regional Logistics Partner').trim();
      const trackingNumber = String(body.trackingNumber || `TRK-${Date.now().toString().slice(-6)}`).trim();
      const trackingUrl = String(body.trackingUrl || '').trim();
      const note =
        String(body.responseNote || '').trim() ||
        `Dispatched via ${carrierName} (Tracking: ${trackingNumber})`;

      const nextHistory = [
        ...(Array.isArray(existing.history) ? existing.history : []),
        { status: 'dispatched', by: sellerLabel, note, at: now },
      ];

      const { data, error } = await supabaseAdmin
        .from('distributor_requests')
        .update({
          fulfilment_status: 'dispatched',
          request_status: 'dispatched',
          carrier_name: carrierName,
          tracking_number: trackingNumber,
          tracking_url: trackingUrl,
          dispatched_at: now,
          history: nextHistory,
        })
        .eq('id', existing.id)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });

      if (existing.distributor_user_id) {
        await createLocalizedNotification(supabaseAdmin, {
          userId: existing.distributor_user_id,
          templateKey: 'orderDispatched',
          params: {
            orderCode: existing.request_code || existing.id,
            carrier: carrierName,
            tracking: trackingNumber,
          },
        });
      }

      return res.json({ request: data, order: mapRequestRow(data) });
    }

    if (status === 'delivered') {
      if (currentFulfil !== 'dispatched') {
        return res.status(400).json({ error: 'Order must be Dispatched before marking Delivered.' });
      }
      const nextHistory = [
        ...(Array.isArray(existing.history) ? existing.history : []),
        {
          status: 'delivered',
          by: sellerLabel,
          note: String(body.responseNote || 'Delivery confirmed with distributor receiver').trim(),
          at: now,
        },
      ];

      const { data, error } = await supabaseAdmin
        .from('distributor_requests')
        .update({
          fulfilment_status: 'delivered',
          request_status: 'delivered',
          delivered_at: now,
          history: nextHistory,
        })
        .eq('id', existing.id)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });

      if (existing.distributor_user_id) {
        await createLocalizedNotification(supabaseAdmin, {
          userId: existing.distributor_user_id,
          templateKey: 'orderDelivered',
          params: { orderCode: existing.request_code || existing.id },
        });
      }

      return res.json({ request: data, order: mapRequestRow(data) });
    }

    if (status === 'cancelled') {
      if (['delivered', 'rejected', 'cancelled'].includes(currentFulfil)) {
        return res.status(400).json({ error: `Order is already ${currentFulfil}.` });
      }
      if (['accepted', 'processing'].includes(currentFulfil)) {
        await adjustSellerStockForOrder(existing.items || [], 'release');
      }
      const nextHistory = [
        ...(Array.isArray(existing.history) ? existing.history : []),
        {
          status: 'cancelled',
          by: sellerLabel,
          note: String(body.responseNote || body.reason || 'Order cancelled by founder seller').trim(),
          at: now,
        },
      ];

      const { data, error } = await supabaseAdmin
        .from('distributor_requests')
        .update({
          fulfilment_status: 'cancelled',
          request_status: 'cancelled',
          stock_sync_status: 'released',
          history: nextHistory,
        })
        .eq('id', existing.id)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });

      let refundResult = { refunded: false };
      if (existing.payment_status === 'paid') {
        refundResult = await processOrderRefund(data, body.responseNote || 'Order cancelled by seller');
      }
      const { data: finalRow } = await supabaseAdmin
        .from('distributor_requests')
        .select('*')
        .eq('id', existing.id)
        .single();

      return res.json({ request: finalRow, order: mapRequestRow(finalRow), refund: refundResult });
    }

    return res.status(400).json({ error: 'Unsupported order status transition.' });
  } catch (err) {
    console.error('[distributor-requests PUT] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to update distributor request.' });
  }

  const { data, error } = await supabaseAdmin
    .from('distributor_requests')
    .update({ request_status: status })
    .eq('id', req.params.id)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  // Automatically check low stock when accepting a distributor order
  if (status === 'accepted' && req.body?.productId && req.body?.remainingStock !== undefined) {
    try {
      const founderId = data.founder_id || req.user.id;
      const activeBiz = await getActiveConfirmedBusiness(founderId);
      await evaluateProductLowStock(supabaseAdmin, {
        founderId,
        businessId: activeBiz?.business_id || null,
        productId: req.body.productId,
        productName: req.body.productName || 'Product',
        currentStock: Number(req.body.remainingStock),
      });
    } catch (alertErr) {
      console.error('[distributor-requests PUT] stock alert error:', alertErr?.message || alertErr);
    }
  }

  return res.json({ request: data });
});

export default router;
