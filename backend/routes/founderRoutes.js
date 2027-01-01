import express from 'express';
import crypto from 'node:crypto';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { findDomainByIdOrLabel, getDomainMeta } from '../../shared/complianceEngine.js';
import { getActiveConfirmedBusiness } from './businessesRoutes.js';
import { evaluateProductLowStock } from '../services/stockAlertService.js';

const router = express.Router();
router.use(requireAuth, requireRole('founder', 'admin'));

// GET /api/founder/dashboard
router.get('/dashboard', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const activeBusiness = await getActiveConfirmedBusiness(userId);

    const [profileRes, plansRes, invRes, salesRes, expRes, notifRes] = await Promise.all([
      supabaseAdmin.from('founder_profiles').select('*').eq('user_id', userId).maybeSingle(),
      supabaseAdmin.from('business_plans').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      supabaseAdmin.from('inventory').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      activeBusiness
        ? supabaseAdmin
            .from('sales')
            .select('*')
            .eq('user_id', userId)
            .eq('business_id', activeBusiness.business_id)
            .order('sale_date', { ascending: false })
        : Promise.resolve({ data: [] }),
      activeBusiness
        ? supabaseAdmin
            .from('expenses')
            .select('*')
            .eq('user_id', userId)
            .eq('business_id', activeBusiness.business_id)
            .order('expense_date', { ascending: false })
        : Promise.resolve({ data: [] }),
      supabaseAdmin.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(10),
    ]);

    const sales = salesRes.data || [];
    const expenses = expRes.data || [];
    const inventory = invRes.data || [];

    const totalSales = sales.reduce((sum, s) => sum + Number(s.amount || 0), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const stockValue = inventory.reduce(
      (sum, i) => sum + Number(i.quantity || 0) * Number(i.price || 0),
      0
    );

    return res.json({
      activeBusiness,
      founderProfile: profileRes.data || null,
      businessPlans: plansRes.data || [],
      inventory,
      sales,
      expenses,
      notifications: notifRes.data || [],
      summary: {
        totalSales,
        totalExpenses,
        netProfit: totalSales - totalExpenses,
        stockValue,
        lowStockCount: inventory.filter(
          (i) => Number(i.quantity) <= Number(i.low_stock_threshold ?? 5)
        ).length,
      },
    });
  } catch (err) {
    console.error('[founder/dashboard] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load founder dashboard.' });
  }
});

// GET /api/founder/profile
router.get('/profile', requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('founder_profiles')
      .select('*')
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ founderProfile: data || null });
  } catch {
    return res.status(500).json({ error: 'Unable to fetch founder profile.' });
  }
});

// PUT /api/founder/profile
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const {
      businessName,
      businessCategory,
      businessDomain,
      businessSubdomain,
      secondaryDomains,
      legalStructure,
      businessActivities,
      annualTurnoverBand,
      employeeCount,
      hasPhysicalPremises,
      interstateSales,
      sellsOnline,
      exportsGoodsOrServices,
      businessLocation,
      businessDescription,
      businessStage,
      productsAndServices,
      fundingRange,
    } = req.body || {};

    const domainMeta = findDomainByIdOrLabel(businessDomain || businessCategory);
    const payload = {
      user_id: req.user.id,
      business_name: String(businessName || '').trim(),
      business_category: domainMeta?.label || String(businessCategory || '').trim(),
      business_domain: domainMeta?.id || String(businessDomain || '').trim(),
      business_subdomain: String(businessSubdomain || '').trim(),
      secondary_domains: Array.isArray(secondaryDomains) ? secondaryDomains : [],
      legal_structure: String(legalStructure || 'Sole Proprietorship').trim(),
      business_activities: Array.isArray(businessActivities) ? businessActivities : [],
      annual_turnover_band: String(annualTurnoverBand || 'Under ₹12L').trim(),
      employee_count: Math.max(0, Number(employeeCount) || 0),
      has_physical_premises: Boolean(hasPhysicalPremises),
      interstate_sales: Boolean(interstateSales),
      sells_online: Boolean(sellsOnline),
      exports_goods_or_services: Boolean(exportsGoodsOrServices),
      business_location: String(businessLocation || '').trim(),
      business_description: String(businessDescription || '').trim(),
      business_stage: String(businessStage || 'Idea').trim(),
      products_and_services: String(productsAndServices || '').trim(),
      funding_range: String(fundingRange || 'Under ₹5L').trim(),
    };

    const { data, error } = await supabaseAdmin
      .from('founder_profiles')
      .upsert(payload, { onConflict: 'user_id' })
      .select()
      .single();

    if (error) {
      if (error.code === '42703') {
        const fb = await supabaseAdmin
          .from('founder_profiles')
          .upsert(
            {
              user_id: req.user.id,
              business_name: payload.business_name,
              business_category: payload.business_category,
              business_location: payload.business_location,
              business_description: payload.business_description,
              business_stage: payload.business_stage,
              products_and_services: payload.products_and_services,
              funding_range: payload.funding_range,
            },
            { onConflict: 'user_id' }
          )
          .select()
          .single();
        if (fb.error) return res.status(400).json({ error: fb.error.message });
        return res.json({ founderProfile: fb.data });
      }
      return res.status(400).json({ error: error.message });
    }
    return res.json({ founderProfile: data });
  } catch {
    return res.status(500).json({ error: 'Unable to save founder profile.' });
  }
});

// Inventory CRUD
router.get('/inventory', requireAuth, async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('inventory')
    .select('*')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false });
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ items: data || [] });
});

router.post('/inventory', requireAuth, async (req, res) => {
  const { productName, category = '', quantity = 0, price = 0, costPrice = null, lowStockThreshold = 5 } = req.body || {};
  if (!String(productName || '').trim()) {
    return res.status(400).json({ error: 'Product name is required.' });
  }
  const { data, error } = await supabaseAdmin
    .from('inventory')
    .insert({
      user_id: req.user.id,
      product_name: String(productName).trim(),
      category: String(category).trim(),
      quantity: Math.max(0, Number(quantity) || 0),
      price: Math.max(0, Number(price) || 0),
      cost_price: costPrice === null || costPrice === '' ? null : Math.max(0, Number(costPrice) || 0),
      low_stock_threshold: Math.max(0, Number(lowStockThreshold) || 5),
    })
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    await evaluateProductLowStock(supabaseAdmin, {
      founderId: req.user.id,
      businessId: activeBusiness?.business_id || null,
      productId: data.id,
      productName: data.product_name,
      currentStock: data.quantity,
    });
  } catch (alertErr) {
    console.error('[inventory POST] stock alert error:', alertErr?.message || alertErr);
  }
  return res.status(201).json({ item: data });
});

router.put('/inventory/:id', requireAuth, async (req, res) => {
  const updates = {};
  const { productName, category, quantity, price, costPrice, lowStockThreshold } = req.body || {};
  if (productName !== undefined) updates.product_name = String(productName).trim();
  if (category !== undefined) updates.category = String(category).trim();
  if (quantity !== undefined) updates.quantity = Math.max(0, Number(quantity) || 0);
  if (price !== undefined) updates.price = Math.max(0, Number(price) || 0);
  if (costPrice !== undefined) updates.cost_price = costPrice === null ? null : Math.max(0, Number(costPrice) || 0);
  if (lowStockThreshold !== undefined) updates.low_stock_threshold = Math.max(0, Number(lowStockThreshold) || 5);

  const { data, error } = await supabaseAdmin
    .from('inventory')
    .update(updates)
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    await evaluateProductLowStock(supabaseAdmin, {
      founderId: req.user.id,
      businessId: activeBusiness?.business_id || null,
      productId: data.id,
      productName: data.product_name,
      currentStock: data.quantity,
    });
  } catch (alertErr) {
    console.error('[inventory PUT] stock alert error:', alertErr?.message || alertErr);
  }
  return res.json({ item: data });
});

router.delete('/inventory/:id', requireAuth, async (req, res) => {
  const { error } = await supabaseAdmin
    .from('inventory')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user.id);
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ ok: true });
});

// Sales CRUD — strictly scoped to the founder's active confirmed business
router.get('/sales', requireAuth, async (req, res) => {
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    if (!activeBusiness) {
      return res.json({ activeBusiness: null, sales: [], totalRevenue: 0 });
    }

    const { data, error } = await supabaseAdmin
      .from('sales')
      .select('*')
      .eq('user_id', req.user.id)
      .eq('business_id', activeBusiness.business_id)
      .order('sale_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    const rows = data || [];
    const totalRevenue = rows.reduce((sum, s) => sum + Number(s.amount || 0), 0);
    return res.json({ activeBusiness, sales: rows, totalRevenue });
  } catch (err) {
    console.error('[founder/sales GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load sales.' });
  }
});

router.post('/sales', requireAuth, async (req, res) => {
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    if (!activeBusiness) {
      return res.status(409).json({
        error: 'Please confirm a business in AI Guidance before recording sales.',
        errorCode: 'noActiveBusiness',
      });
    }

    const {
      productId = null,
      productName,
      quantity = 1,
      sellingPrice,
      amount,
      saleType = 'direct',
      customerName = '',
      customerMobile = '',
      saleDate,
    } = req.body || {};

    if (!String(productName || '').trim()) {
      return res.status(400).json({ error: 'Product name is required.' });
    }

    const cleanQty = Math.max(1, Math.floor(Number(quantity) || 1));
    const unitPrice = Number.isFinite(Number(sellingPrice)) && Number(sellingPrice) > 0
      ? Number(sellingPrice)
      : cleanQty > 0 && Number.isFinite(Number(amount))
      ? Number(amount) / cleanQty
      : 0;
    const totalAmount = Number.isFinite(Number(amount)) && Number(amount) > 0
      ? Number(amount)
      : cleanQty * unitPrice;

    if (totalAmount <= 0) {
      return res.status(400).json({ error: 'Sale amount must be greater than zero.' });
    }

    const normalizedSaleType = ['direct', 'distributor', 'other'].includes(String(saleType).toLowerCase())
      ? String(saleType).toLowerCase()
      : 'direct';
    const cleanSaleDate = saleDate || new Date().toISOString().slice(0, 10);

    // If productId references a real Supabase inventory UUID, guard against negative stock & snapshot unit cost
    let snapshotUnitCost = null;
    let invProduct = null;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(productId || ''));
    if (isUuid) {
      const { data: prod } = await supabaseAdmin
        .from('inventory')
        .select('*')
        .eq('id', productId)
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (prod) {
        invProduct = prod;
        if (cleanQty > Number(prod.quantity || 0)) {
          return res.status(400).json({
            error: `Insufficient stock for ${prod.product_name}: only ${prod.quantity} available.`,
          });
        }
        const costVal = Number(prod.production_unit_cost ?? prod.cost_price ?? 0);
        if (costVal > 0) snapshotUnitCost = costVal;
      }
    }

    const baseInsert = {
      user_id: req.user.id,
      business_id: activeBusiness.business_id,
      product_id: productId ? String(productId) : null,
      product_name: String(productName).trim(),
      quantity: cleanQty,
      selling_price: unitPrice,
      amount: totalAmount,
      sale_type: normalizedSaleType,
      customer_name: String(customerName).trim(),
      customer_mobile: String(customerMobile || '').replace(/\D/g, '').slice(0, 10),
      sale_date: cleanSaleDate,
    };

    let saleRes = await supabaseAdmin
      .from('sales')
      .insert(
        snapshotUnitCost !== null
          ? {
              ...baseInsert,
              unit_cost: snapshotUnitCost,
              total_cost: Number((snapshotUnitCost * cleanQty).toFixed(2)),
            }
          : baseInsert
      )
      .select()
      .single();

    // Graceful fallback if unit_cost / total_cost columns or 'other' constraint not migrated yet
    if (saleRes.error && (saleRes.error.code === '42703' || saleRes.error.code === 'PGRST204')) {
      saleRes = await supabaseAdmin.from('sales').insert(baseInsert).select().single();
    }
    const { data, error } = saleRes;
    if (error) return res.status(400).json({ error: error.message });

    let computedRemainingStock = req.body?.remainingStock;
    // Automatically deduct finished-product stock in Supabase & log daily stock movement
    if (invProduct) {
      const nextQty = Math.max(0, Number(invProduct.quantity) - cleanQty);
      computedRemainingStock = nextQty;
      await supabaseAdmin
        .from('inventory')
        .update({ quantity: nextQty })
        .eq('id', invProduct.id)
        .eq('user_id', req.user.id);

      // Best-effort sync to daily_stock_records & stock_movements if migrated
      const { data: dRec, error: dErr } = await supabaseAdmin
        .from('daily_stock_records')
        .select('*')
        .eq('founder_id', req.user.id)
        .eq('business_id', activeBusiness.business_id)
        .eq('product_id', invProduct.id)
        .eq('transaction_date', cleanSaleDate)
        .maybeSingle();

      if (!dErr) {
        if (dRec) {
          await supabaseAdmin
            .from('daily_stock_records')
            .update({ quantity_sold: Number(dRec.quantity_sold) + cleanQty })
            .eq('record_id', dRec.record_id)
            .eq('founder_id', req.user.id);
        } else {
          await supabaseAdmin.from('daily_stock_records').insert({
            founder_id: req.user.id,
            business_id: activeBusiness.business_id,
            product_id: invProduct.id,
            product_name: invProduct.product_name,
            transaction_date: cleanSaleDate,
            opening_stock: Number(invProduct.quantity) || cleanQty,
            stock_added: 0,
            quantity_sold: cleanQty,
            other_outflows: 0,
            previous_closing_stock: Number(invProduct.quantity) || cleanQty,
            entry_time: new Date().toISOString(),
            audit_log: [],
          });
        }
        await supabaseAdmin.from('stock_movements').insert({
          founder_id: req.user.id,
          business_id: activeBusiness.business_id,
          product_id: invProduct.id,
          product_name: invProduct.product_name,
          transaction_date: cleanSaleDate,
          movement_type: 'sold',
          quantity: -cleanQty,
          unit: invProduct.unit || 'pieces',
          reference_type: `sale_${normalizedSaleType}`,
          reference_id: data.id,
          note: `${normalizedSaleType === 'distributor' ? 'Distributor order' : normalizedSaleType === 'other' ? 'Other sale' : 'Direct sale'}${customerName ? ` — ${customerName}` : ''}`,
        });
      }
    }

    // Optional server-side stock alert evaluation when remainingStock is known
    if (computedRemainingStock !== undefined && productId) {
      try {
        await evaluateProductLowStock(supabaseAdmin, {
          founderId: req.user.id,
          businessId: activeBusiness.business_id,
          productId,
          productName: String(productName).trim(),
          currentStock: Number(computedRemainingStock),
        });
      } catch (alertErr) {
        console.error('[sales POST] stock alert error:', alertErr?.message || alertErr);
      }
    }

    return res.status(201).json({ sale: data, business: activeBusiness, remainingStock: computedRemainingStock });
  } catch (err) {
    console.error('[founder/sales POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to record sale.' });
  }
});

router.delete('/sales/:id', requireAuth, async (req, res) => {
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    if (!activeBusiness) {
      return res.status(409).json({
        error: 'No active confirmed business found.',
        errorCode: 'noActiveBusiness',
      });
    }

    const { error } = await supabaseAdmin
      .from('sales')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .eq('business_id', activeBusiness.business_id);

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[founder/sales DELETE] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to delete sale.' });
  }
});

// Expenses CRUD — scoped to active confirmed business when present
router.get('/expenses', requireAuth, async (req, res) => {
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    let query = supabaseAdmin
      .from('expenses')
      .select('*')
      .eq('user_id', req.user.id);
    if (activeBusiness) {
      query = query.eq('business_id', activeBusiness.business_id);
    }
    const { data, error } = await query.order('expense_date', { ascending: false });
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ expenses: data || [] });
  } catch (err) {
    console.error('[founder/expenses GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load expenses.' });
  }
});

router.post('/expenses', requireAuth, async (req, res) => {
  try {
    const { category, amount = 0, description = '', expenseDate } = req.body || {};
    if (!String(category || '').trim()) {
      return res.status(400).json({ error: 'Expense category is required.' });
    }
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    const { data, error } = await supabaseAdmin
      .from('expenses')
      .insert({
        user_id: req.user.id,
        business_id: activeBusiness?.business_id || null,
        category: String(category).trim(),
        amount: Math.max(0, Number(amount) || 0),
        description: String(description).trim(),
        expense_date: expenseDate || new Date().toISOString().slice(0, 10),
      })
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ expense: data });
  } catch (err) {
    console.error('[founder/expenses POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to record expense.' });
  }
});

router.delete('/expenses/:id', requireAuth, async (req, res) => {
  const { error } = await supabaseAdmin
    .from('expenses')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user.id);
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ ok: true });
});

function mapFounderProductRow(row) {
  const domainMeta = findDomainByIdOrLabel(row.business_domain || row.category || '');
  return {
    id: row.id,
    founderId: row.founder_id,
    founderProfileId: row.founder_profile_id || null,
    sku: row.sku || `PRD-${String(row.id).slice(0, 5).toUpperCase()}`,
    name: row.name,
    description: row.description || '',
    imageUrl: row.image_url || '',
    businessDomain: row.business_domain || domainMeta?.id || 'other',
    businessDomainLabel: getDomainMeta(row.business_domain || domainMeta?.id || 'other')?.label || 'Other',
    category: row.category || domainMeta?.label || 'General Trade',
    wholesalePrice: Number(row.wholesale_price) || 0,
    unitPrice: Number(row.wholesale_price) || 0,
    moq: Math.max(1, Number(row.moq) || 1),
    unitLabel: row.unit_label || 'units',
    stockAvailable: Math.max(0, Number(row.stock_available) || 0),
    packagingInfo: row.packaging_info || '',
    deliveryInfo: row.delivery_info || '',
    paymentTerms: row.payment_terms || 'Advance Payment',
    isAvailable: row.is_available !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Founder Seller Wholesale Products CRUD (/api/founder/products)
router.get('/products', requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('founder_products')
      .select('*')
      .eq('founder_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ products: (data || []).map(mapFounderProductRow) });
  } catch {
    return res.status(500).json({ error: 'Unable to fetch wholesale products.' });
  }
});

router.post('/products', requireAuth, async (req, res) => {
  try {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const wholesalePrice = Number(b.wholesalePrice ?? b.unitPrice);
    const moq = Number(b.moq ?? 1);
    const stockAvailable = Number(b.stockAvailable ?? 0);

    if (!name) return res.status(400).json({ error: 'Product name is required.' });
    if (!Number.isFinite(wholesalePrice) || wholesalePrice <= 0) {
      return res.status(400).json({ error: 'Wholesale price must be greater than 0.' });
    }
    if (!Number.isInteger(moq) || moq < 1) {
      return res.status(400).json({ error: 'MOQ must be a whole number of at least 1.' });
    }
    if (!Number.isInteger(stockAvailable) || stockAvailable < 0) {
      return res.status(400).json({ error: 'Available stock must be 0 or greater.' });
    }

    const imageUrl = String(b.imageUrl || '').trim();
    if (imageUrl.length > 2_500_000) {
      return res.status(400).json({ error: 'Product image is too large (max ~2MB).' });
    }

    const { data: fp } = await supabaseAdmin
      .from('founder_profiles')
      .select('id, business_domain')
      .eq('user_id', req.user.id)
      .maybeSingle();

    const domainMeta = findDomainByIdOrLabel(b.businessDomain || fp?.business_domain || b.category || '');
    const sku = String(b.sku || '').trim() || `FPD-${Date.now().toString(36).toUpperCase()}`;

    const { data, error } = await supabaseAdmin
      .from('founder_products')
      .insert({
        id: crypto.randomUUID(),
        founder_id: req.user.id,
        founder_profile_id: fp?.id || null,
        sku: sku.toUpperCase(),
        name,
        description: String(b.description || '').trim(),
        image_url: imageUrl,
        business_domain: domainMeta?.id || String(b.businessDomain || fp?.business_domain || 'other'),
        category: String(b.category || domainMeta?.label || 'General Trade').trim(),
        wholesale_price: wholesalePrice,
        moq,
        unit_label: String(b.unitLabel || 'units').trim() || 'units',
        stock_available: stockAvailable,
        packaging_info: String(b.packagingInfo || '').trim(),
        delivery_info: String(b.deliveryInfo || '').trim(),
        payment_terms: String(b.paymentTerms || 'Advance Payment').trim(),
        is_available: b.isAvailable !== false,
      })
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ product: mapFounderProductRow(data) });
  } catch (err) {
    console.error('[founder products POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to create product.' });
  }
});

router.put('/products/:id', requireAuth, async (req, res) => {
  try {
    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from('founder_products')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    if (req.profile?.role !== 'admin' && existing.founder_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only modify your own products.' });
    }

    const b = req.body || {};
    const patch = {};
    if (b.name !== undefined) {
      if (!String(b.name).trim()) return res.status(400).json({ error: 'Product name cannot be empty.' });
      patch.name = String(b.name).trim();
    }
    if (b.sku !== undefined) patch.sku = String(b.sku).trim().toUpperCase();
    if (b.description !== undefined) patch.description = String(b.description).trim();
    if (b.imageUrl !== undefined) {
      const img = String(b.imageUrl || '').trim();
      if (img.length > 2_500_000) return res.status(400).json({ error: 'Product image is too large (max ~2MB).' });
      patch.image_url = img;
    }
    if (b.businessDomain !== undefined) {
      const meta = findDomainByIdOrLabel(b.businessDomain);
      patch.business_domain = meta?.id || String(b.businessDomain).trim();
    }
    if (b.category !== undefined) patch.category = String(b.category).trim();
    if (b.wholesalePrice !== undefined || b.unitPrice !== undefined) {
      const wp = Number(b.wholesalePrice ?? b.unitPrice);
      if (!Number.isFinite(wp) || wp <= 0) return res.status(400).json({ error: 'Wholesale price must be > 0.' });
      patch.wholesale_price = wp;
    }
    if (b.moq !== undefined) {
      const moq = Number(b.moq);
      if (!Number.isInteger(moq) || moq < 1) return res.status(400).json({ error: 'MOQ must be at least 1.' });
      patch.moq = moq;
    }
    if (b.unitLabel !== undefined) patch.unit_label = String(b.unitLabel).trim() || 'units';
    if (b.stockAvailable !== undefined) {
      const stk = Number(b.stockAvailable);
      if (!Number.isInteger(stk) || stk < 0) return res.status(400).json({ error: 'Stock cannot be negative.' });
      patch.stock_available = stk;
    }
    if (b.packagingInfo !== undefined) patch.packaging_info = String(b.packagingInfo).trim();
    if (b.deliveryInfo !== undefined) patch.delivery_info = String(b.deliveryInfo).trim();
    if (b.paymentTerms !== undefined) patch.payment_terms = String(b.paymentTerms).trim();
    if (b.isAvailable !== undefined) patch.is_available = Boolean(b.isAvailable);

    const { data, error } = await supabaseAdmin
      .from('founder_products')
      .update(patch)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ product: mapFounderProductRow(data) });
  } catch {
    return res.status(500).json({ error: 'Unable to update product.' });
  }
});

router.delete('/products/:id', requireAuth, async (req, res) => {
  try {
    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from('founder_products')
      .select('id, founder_id')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    if (req.profile?.role !== 'admin' && existing.founder_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own products.' });
    }

    const { error } = await supabaseAdmin
      .from('founder_products')
      .delete()
      .eq('id', req.params.id);

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Unable to delete product.' });
  }
});

export default router;
