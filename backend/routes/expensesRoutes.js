import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { getActiveConfirmedBusiness } from './businessesRoutes.js';

const router = express.Router();

const ALLOWED_FREQUENCIES = [
  'one_time',
  'daily',
  'weekly',
  'monthly',
  'bi_monthly',
  'quarterly',
  'yearly',
  'custom',
];

const CATEGORY_META = {
  raw_materials: { name: 'Raw Materials', default_frequency: 'one_time' },
  staff_salary: { name: 'Staff Salary', default_frequency: 'monthly' },
  travel: { name: 'Travel & Delivery', default_frequency: 'daily' },
  utilities: { name: 'Electricity & Utilities', default_frequency: 'monthly' },
  other: { name: 'Other Expenses', default_frequency: 'one_time' },
};

async function getCategoryMap() {
  const { data } = await supabaseAdmin.from('expense_categories').select('*');
  const bySlug = {};
  const byId = {};
  for (const row of data || []) {
    bySlug[row.slug] = row;
    byId[row.category_id] = row;
  }
  return { list: data || [], bySlug, byId };
}

function normalizeFrequency(freq, fallback = 'one_time') {
  const v = String(freq || '').trim().toLowerCase();
  return ALLOWED_FREQUENCIES.includes(v) ? v : fallback;
}

function normalizeStatus(status, fallback = 'paid') {
  return String(status || '').trim().toLowerCase() === 'pending' ? 'pending' : fallback;
}

function resolveCategorySlug(input = '') {
  const s = String(input || '').trim().toLowerCase();
  if (CATEGORY_META[s]) return s;
  if (/raw|material|ingredient|cocoa|flour|sugar|butter/.test(s)) return 'raw_materials';
  if (/staff|salary|wage|payroll|employee/.test(s)) return 'staff_salary';
  if (/travel|delivery|fuel|transport|logistics|petrol/.test(s)) return 'travel';
  if (/utilit|electric|water|internet|gas|phone|rent|bill/.test(s)) return 'utilities';
  return 'other';
}

function formatExpenseRow(row, byId = {}) {
  const cat = row.category_id ? byId[row.category_id] : null;
  const slug = cat?.slug || resolveCategorySlug(row.category);
  return {
    id: row.id,
    expense_id: row.id,
    founder_id: row.user_id,
    business_id: row.business_id || null,
    category_id: row.category_id || null,
    category_slug: slug,
    category: cat?.name || row.category || CATEGORY_META[slug]?.name || 'Other Expenses',
    amount: Number(row.amount) || 0,
    description: row.description || '',
    frequency: row.frequency || 'one_time',
    billing_period: row.billing_period || '',
    payment_status: row.payment_status || 'paid',
    expense_date: row.expense_date,
    date: row.expense_date,
    due_date: row.due_date || null,
    payment_date: row.payment_date || null,
    source_type: row.source_type || 'manual',
    source_id: row.source_id || null,
    supplier_name: row.supplier_name || '',
    created_at: row.created_at,
  };
}

// Upserts a single synchronized ledger row in public.expenses (prevents double-counting)
async function syncLinkedExpense({
  founderId,
  businessId,
  categorySlug,
  amount,
  description,
  frequency,
  billingPeriod,
  paymentStatus,
  expenseDate,
  dueDate = null,
  paymentDate = null,
  sourceType,
  sourceId,
  supplierName = '',
  cachedBySlug = null,
}) {
  const bySlug = cachedBySlug || (await getCategoryMap()).bySlug;
  const catRow = bySlug[categorySlug];
  const categoryName = catRow?.name || CATEGORY_META[categorySlug]?.name || 'Other Expenses';

  const { data: existing } = await supabaseAdmin
    .from('expenses')
    .select('id')
    .eq('user_id', founderId)
    .eq('source_type', sourceType)
    .eq('source_id', sourceId)
    .maybeSingle();

  const payload = {
    user_id: founderId,
    business_id: businessId,
    category_id: catRow?.category_id || null,
    category: categoryName,
    amount: Math.max(0, Number(amount) || 0),
    description: String(description || '').trim(),
    frequency: normalizeFrequency(frequency, 'one_time'),
    billing_period: String(billingPeriod || '').trim(),
    payment_status: normalizeStatus(paymentStatus, 'paid'),
    expense_date: expenseDate || new Date().toISOString().slice(0, 10),
    due_date: dueDate || null,
    payment_date: paymentDate || (paymentStatus === 'paid' ? (expenseDate || new Date().toISOString().slice(0, 10)) : null),
    source_type: sourceType,
    source_id: sourceId,
    supplier_name: String(supplierName || '').trim(),
  };

  if (existing?.id) {
    const { data, error } = await supabaseAdmin
      .from('expenses')
      .update(payload)
      .eq('id', existing.id)
      .eq('user_id', founderId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabaseAdmin
    .from('expenses')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// Compute summary totals from formatted expenses
function computeTotals(expenses = [], rawMaterialPurchases = []) {
  const totals = {
    totalExpenses: 0,
    rawMaterials: 0,
    staffSalary: 0,
    travel: 0,
    utilities: 0,
    other: 0,
    paid: 0,
    pending: 0,
    rawMaterialCashPaid: 0,
    rawMaterialPurchaseTotal: 0,
  };

  for (const e of expenses) {
    const amt = Number(e.amount) || 0;
    totals.totalExpenses += amt;
    if (e.payment_status === 'pending') totals.pending += amt;
    else totals.paid += amt;

    if (e.category_slug === 'raw_materials') totals.rawMaterials += amt;
    else if (e.category_slug === 'staff_salary') totals.staffSalary += amt;
    else if (e.category_slug === 'travel') totals.travel += amt;
    else if (e.category_slug === 'utilities') totals.utilities += amt;
    else totals.other += amt;
  }

  for (const p of rawMaterialPurchases) {
    const amt = Number(p.total_amount) || 0;
    totals.rawMaterialPurchaseTotal += amt;
    if (p.payment_status === 'paid') totals.rawMaterialCashPaid += amt;
  }

  return totals;
}

// GET /api/expenses/summary — complete smart expense dashboard payload for active business
router.get('/summary', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const activeBusiness = await getActiveConfirmedBusiness(founderId);
    const { list: categories, byId } = await getCategoryMap();

    if (!activeBusiness) {
      return res.json({
        activeBusiness: null,
        categories,
        expenses: [],
        rawMaterials: [],
        rawMaterialPurchases: [],
        employees: [],
        salaryPayments: [],
        utilityBills: [],
        totals: computeTotals([], []),
      });
    }

    const bizId = activeBusiness.business_id;
    const { from, to, category, status, frequency } = req.query || {};

    let expQuery = supabaseAdmin
      .from('expenses')
      .select('*')
      .eq('user_id', founderId)
      .eq('business_id', bizId)
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (from) expQuery = expQuery.gte('expense_date', String(from));
    if (to) expQuery = expQuery.lte('expense_date', String(to));
    if (status === 'paid' || status === 'pending') expQuery = expQuery.eq('payment_status', status);
    if (frequency && ALLOWED_FREQUENCIES.includes(String(frequency))) {
      expQuery = expQuery.eq('frequency', String(frequency));
    }

    const [expRes, matRes, purRes, empRes, salRes, utilRes] = await Promise.all([
      expQuery,
      supabaseAdmin
        .from('raw_materials')
        .select('*')
        .eq('founder_id', founderId)
        .eq('business_id', bizId)
        .order('material_name', { ascending: true }),
      supabaseAdmin
        .from('raw_material_purchases')
        .select('*')
        .eq('founder_id', founderId)
        .eq('business_id', bizId)
        .order('purchase_date', { ascending: false }),
      supabaseAdmin
        .from('employees')
        .select('*')
        .eq('founder_id', founderId)
        .eq('business_id', bizId)
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('salary_payments')
        .select('*')
        .eq('founder_id', founderId)
        .eq('business_id', bizId)
        .order('billing_period', { ascending: false }),
      supabaseAdmin
        .from('utility_bills')
        .select('*')
        .eq('founder_id', founderId)
        .eq('business_id', bizId)
        .order('due_date', { ascending: false }),
    ]);

    let expenses = (expRes.data || []).map((r) => formatExpenseRow(r, byId));
    if (category && category !== 'all') {
      const targetSlug = resolveCategorySlug(category);
      expenses = expenses.filter((e) => e.category_slug === targetSlug);
    }

    const rawMaterialPurchases = purRes.data || [];

    return res.json({
      activeBusiness,
      categories,
      expenses,
      rawMaterials: matRes.data || [],
      rawMaterialPurchases,
      employees: empRes.data || [],
      salaryPayments: salRes.data || [],
      utilityBills: utilRes.data || [],
      totals: computeTotals(expenses, rawMaterialPurchases),
    });
  } catch (err) {
    console.error('[expenses/summary] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load expense summary.' });
  }
});

// GET /api/expenses — unified expense ledger for active business
router.get('/', requireAuth, async (req, res) => {
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    if (!activeBusiness) {
      return res.json({ activeBusiness: null, expenses: [] });
    }
    const { byId } = await getCategoryMap();
    const { data, error } = await supabaseAdmin
      .from('expenses')
      .select('*')
      .eq('user_id', req.user.id)
      .eq('business_id', activeBusiness.business_id)
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    return res.json({
      activeBusiness,
      expenses: (data || []).map((r) => formatExpenseRow(r, byId)),
    });
  } catch (err) {
    console.error('[expenses GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load expenses.' });
  }
});

// POST /api/expenses — add a Travel, Other, or custom manual expense
router.post('/', requireAuth, async (req, res) => {
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    if (!activeBusiness) {
      return res.status(409).json({
        error: 'Please confirm a business in AI Guidance before recording expenses.',
        errorCode: 'noActiveBusiness',
      });
    }

    const {
      category = 'other',
      amount,
      description = '',
      frequency = 'one_time',
      billingPeriod = '',
      expenseDate,
      dueDate = null,
      paymentDate = null,
      paymentStatus = 'paid',
      supplierName = '',
    } = req.body || {};

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: 'Enter a valid expense amount greater than 0.' });
    }
    if (!String(description || '').trim()) {
      return res.status(400).json({ error: 'Description is required.' });
    }

    const slug = resolveCategorySlug(category);
    const { bySlug, byId } = await getCategoryMap();
    const catRow = bySlug[slug];
    const resolvedDate = expenseDate || new Date().toISOString().slice(0, 10);
    const status = normalizeStatus(paymentStatus, 'paid');

    const { data, error } = await supabaseAdmin
      .from('expenses')
      .insert({
        user_id: req.user.id,
        business_id: activeBusiness.business_id,
        category_id: catRow?.category_id || null,
        category: catRow?.name || CATEGORY_META[slug]?.name || String(category),
        amount: numAmount,
        description: String(description).trim(),
        frequency: normalizeFrequency(frequency, CATEGORY_META[slug]?.default_frequency || 'one_time'),
        billing_period: String(billingPeriod || '').trim(),
        payment_status: status,
        expense_date: resolvedDate,
        due_date: dueDate || null,
        payment_date: paymentDate || (status === 'paid' ? resolvedDate : null),
        supplier_name: String(supplierName || '').trim(),
        source_type: 'manual',
      })
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ expense: formatExpenseRow(data, byId) });
  } catch (err) {
    console.error('[expenses POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to save expense.' });
  }
});

// PUT /api/expenses/:id — update expense (and sync linked status/amount)
router.put('/:id', requireAuth, async (req, res) => {
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    if (!activeBusiness) {
      return res.status(409).json({ error: 'No active confirmed business.' });
    }

    const {
      category,
      amount,
      description,
      frequency,
      billingPeriod,
      expenseDate,
      dueDate,
      paymentDate,
      paymentStatus,
      supplierName,
    } = req.body || {};

    const { bySlug, byId } = await getCategoryMap();
    const updates = {};
    if (category !== undefined) {
      const slug = resolveCategorySlug(category);
      updates.category_id = bySlug[slug]?.category_id || null;
      updates.category = bySlug[slug]?.name || CATEGORY_META[slug]?.name || String(category);
    }
    if (amount !== undefined) updates.amount = Math.max(0, Number(amount) || 0);
    if (description !== undefined) updates.description = String(description).trim();
    if (frequency !== undefined) updates.frequency = normalizeFrequency(frequency);
    if (billingPeriod !== undefined) updates.billing_period = String(billingPeriod).trim();
    if (expenseDate !== undefined) updates.expense_date = expenseDate;
    if (dueDate !== undefined) updates.due_date = dueDate || null;
    if (paymentDate !== undefined) updates.payment_date = paymentDate || null;
    if (paymentStatus !== undefined) updates.payment_status = normalizeStatus(paymentStatus);
    if (supplierName !== undefined) updates.supplier_name = String(supplierName).trim();

    const { data, error } = await supabaseAdmin
      .from('expenses')
      .update(updates)
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .eq('business_id', activeBusiness.business_id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });

    // Mirror status/amount changes back to linked source records
    if (data.source_id && data.source_type === 'utility_bill') {
      await supabaseAdmin
        .from('utility_bills')
        .update({
          amount: data.amount,
          payment_status: data.payment_status,
          payment_date: data.payment_date,
          billing_period: data.billing_period,
          due_date: data.due_date,
        })
        .eq('bill_id', data.source_id)
        .eq('founder_id', req.user.id);
    } else if (data.source_id && data.source_type === 'salary_payment') {
      await supabaseAdmin
        .from('salary_payments')
        .update({
          amount: data.amount,
          payment_status: data.payment_status,
          payment_date: data.payment_date,
        })
        .eq('payment_id', data.source_id)
        .eq('founder_id', req.user.id);
    } else if (data.source_id && data.source_type === 'raw_material_purchase') {
      await supabaseAdmin
        .from('raw_material_purchases')
        .update({
          total_amount: data.amount,
          payment_status: data.payment_status,
          supplier_name: data.supplier_name,
          billing_period: data.billing_period,
        })
        .eq('purchase_id', data.source_id)
        .eq('founder_id', req.user.id);
    }

    return res.json({ expense: formatExpenseRow(data, byId) });
  } catch (err) {
    console.error('[expenses PUT] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to update expense.' });
  }
});

// DELETE /api/expenses/:id — delete expense and revert linked stock/record cleanly
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const { data: existing } = await supabaseAdmin
      .from('expenses')
      .select('*')
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (!existing) return res.status(404).json({ error: 'Expense not found.' });

    if (existing.source_id && existing.source_type === 'raw_material_purchase') {
      const { data: pur } = await supabaseAdmin
        .from('raw_material_purchases')
        .select('*')
        .eq('purchase_id', existing.source_id)
        .eq('founder_id', req.user.id)
        .maybeSingle();

      if (pur) {
        const { data: mat } = await supabaseAdmin
          .from('raw_materials')
          .select('available_stock')
          .eq('material_id', pur.material_id)
          .maybeSingle();
        if (mat) {
          const nextStock = Math.max(0, Number(mat.available_stock) - Number(pur.quantity));
          await supabaseAdmin
            .from('raw_materials')
            .update({ available_stock: nextStock })
            .eq('material_id', pur.material_id)
            .eq('founder_id', req.user.id);
        }
        await supabaseAdmin
          .from('raw_material_purchases')
          .delete()
          .eq('purchase_id', pur.purchase_id)
          .eq('founder_id', req.user.id);
      }
    } else if (existing.source_id && existing.source_type === 'salary_payment') {
      await supabaseAdmin
        .from('salary_payments')
        .delete()
        .eq('payment_id', existing.source_id)
        .eq('founder_id', req.user.id);
    } else if (existing.source_id && existing.source_type === 'utility_bill') {
      await supabaseAdmin
        .from('utility_bills')
        .delete()
        .eq('bill_id', existing.source_id)
        .eq('founder_id', req.user.id);
    }

    const { error } = await supabaseAdmin
      .from('expenses')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.id);

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[expenses DELETE] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to delete expense.' });
  }
});

// -----------------------------------------------------------------------------
// A. RAW MATERIAL PURCHASES (supports multi-item bulk purchases + stock update)
// -----------------------------------------------------------------------------
router.post('/raw-materials/purchase', requireAuth, async (req, res) => {
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    if (!activeBusiness) {
      return res.status(409).json({
        error: 'Please confirm a business in AI Guidance before recording raw material purchases.',
        errorCode: 'noActiveBusiness',
      });
    }

    const founderId = req.user.id;
    const bizId = activeBusiness.business_id;
    const items = Array.isArray(req.body?.items) ? req.body.items : [req.body];
    const validItems = items.filter((it) => String(it?.materialName || '').trim());

    if (validItems.length === 0) {
      return res.status(400).json({ error: 'Add at least one raw material.' });
    }

    const purchaseDate = req.body?.purchaseDate || new Date().toISOString().slice(0, 10);
    const supplierName = String(req.body?.supplierName || '').trim();
    const frequency = normalizeFrequency(req.body?.frequency, 'one_time');
    const billingPeriod = String(req.body?.billingPeriod || '').trim();
    const paymentStatus = normalizeStatus(req.body?.paymentStatus, 'paid');

    const createdPurchases = [];

    // Fetch existing materials & categories ONCE before the loop (faster & fewer round-trips)
    const [{ data: existingMats }, { bySlug }] = await Promise.all([
      supabaseAdmin
        .from('raw_materials')
        .select('*')
        .eq('founder_id', founderId)
        .eq('business_id', bizId),
      getCategoryMap(),
    ]);
    const matsList = [...(existingMats || [])];

    for (const item of validItems) {
      const matName = String(item.materialName).trim();
      const qty = Number(item.quantity);
      const totalAmt = Number(item.totalAmount);
      const unit = String(item.unit || 'kg').trim();
      if (!Number.isFinite(qty) || qty <= 0) {
        return res.status(400).json({ error: `Enter a valid quantity for ${matName}.` });
      }
      if (!Number.isFinite(totalAmt) || totalAmt < 0) {
        return res.status(400).json({ error: `Enter a valid purchase amount for ${matName}.` });
      }

      const unitCost = Number((totalAmt / qty).toFixed(2));
      const itemSupplier = String(item.supplierName || supplierName).trim();
      const itemDate = item.purchaseDate || purchaseDate;
      const itemFreq = normalizeFrequency(item.frequency || frequency, 'one_time');
      const itemPeriod = String(item.billingPeriod || billingPeriod).trim();
      const itemStatus = normalizeStatus(item.paymentStatus || paymentStatus, 'paid');

      let material = matsList.find(
        (m) => String(m.material_name).trim().toLowerCase() === matName.toLowerCase()
      );

      if (material) {
        const prevStock = Number(material.available_stock) || 0;
        const prevAvg = Number(material.avg_unit_cost) || 0;
        const nextStock = Number((prevStock + qty).toFixed(3));
        const nextAvg = nextStock > 0
          ? Number((((prevStock * prevAvg) + totalAmt) / nextStock).toFixed(2))
          : unitCost;

        const { data: updatedMat, error: mErr } = await supabaseAdmin
          .from('raw_materials')
          .update({
            available_stock: nextStock,
            avg_unit_cost: nextAvg,
            unit,
          })
          .eq('material_id', material.material_id)
          .eq('founder_id', founderId)
          .select()
          .single();
        if (mErr) throw mErr;
        material = updatedMat;
        const idx = matsList.findIndex((m) => m.material_id === material.material_id);
        if (idx >= 0) matsList[idx] = material;
      } else {
        const { data: newMat, error: mErr } = await supabaseAdmin
          .from('raw_materials')
          .insert({
            founder_id: founderId,
            business_id: bizId,
            material_name: matName,
            unit,
            available_stock: qty,
            consumed_stock: 0,
            avg_unit_cost: unitCost,
          })
          .select()
          .single();
        if (mErr) throw mErr;
        material = newMat;
        matsList.push(material);
      }

      const { data: purchase, error: pErr } = await supabaseAdmin
        .from('raw_material_purchases')
        .insert({
          founder_id: founderId,
          business_id: bizId,
          material_id: material.material_id,
          material_name: matName,
          quantity: qty,
          unit,
          total_amount: totalAmt,
          unit_cost: unitCost,
          supplier_name: itemSupplier,
          frequency: itemFreq,
          billing_period: itemPeriod,
          purchase_date: itemDate,
          payment_status: itemStatus,
          notes: String(item.notes || '').trim(),
        })
        .select()
        .single();
      if (pErr) throw pErr;

      // Link exactly ONE expense row (no double counting!)
      const desc = `${matName} — ${qty} ${unit} @ ₹${unitCost}/${unit}${itemSupplier ? ` (${itemSupplier})` : ''}`;
      const expRow = await syncLinkedExpense({
        founderId,
        businessId: bizId,
        categorySlug: 'raw_materials',
        amount: totalAmt,
        description: desc,
        frequency: itemFreq,
        billingPeriod: itemPeriod,
        paymentStatus: itemStatus,
        expenseDate: itemDate,
        paymentDate: itemStatus === 'paid' ? itemDate : null,
        sourceType: 'raw_material_purchase',
        sourceId: purchase.purchase_id,
        supplierName: itemSupplier,
        cachedBySlug: bySlug,
      });

      await supabaseAdmin
        .from('raw_material_purchases')
        .update({ expense_id: expRow.id })
        .eq('purchase_id', purchase.purchase_id)
        .eq('founder_id', founderId);

      createdPurchases.push({ ...purchase, expense_id: expRow.id });
    }

    return res.status(201).json({ ok: true, purchases: createdPurchases });
  } catch (err) {
    console.error('[raw-materials/purchase] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to record raw material purchase.' });
  }
});

// POST /api/expenses/raw-materials/:materialId/consume — tracks production usage WITHOUT double-counting expenses
router.post('/raw-materials/:materialId/consume', requireAuth, async (req, res) => {
  try {
    const qty = Number(req.body?.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ error: 'Enter a valid consumed quantity greater than 0.' });
    }

    const { data: mat } = await supabaseAdmin
      .from('raw_materials')
      .select('*')
      .eq('material_id', req.params.materialId)
      .eq('founder_id', req.user.id)
      .maybeSingle();

    if (!mat) return res.status(404).json({ error: 'Raw material not found.' });
    if (qty > Number(mat.available_stock)) {
      return res.status(400).json({
        error: `Only ${mat.available_stock} ${mat.unit} available in stock.`,
      });
    }

    const { data: updated, error } = await supabaseAdmin
      .from('raw_materials')
      .update({
        available_stock: Number((Number(mat.available_stock) - qty).toFixed(3)),
        consumed_stock: Number((Number(mat.consumed_stock) + qty).toFixed(3)),
      })
      .eq('material_id', mat.material_id)
      .eq('founder_id', req.user.id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ material: updated });
  } catch (err) {
    console.error('[raw-materials/consume] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to record usage.' });
  }
});

// -----------------------------------------------------------------------------
// B. STAFF & SALARY MANAGEMENT
// -----------------------------------------------------------------------------
router.post('/employees', requireAuth, async (req, res) => {
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    if (!activeBusiness) {
      return res.status(409).json({
        error: 'Please confirm a business in AI Guidance before adding staff.',
        errorCode: 'noActiveBusiness',
      });
    }

    const {
      employeeName,
      jobRole,
      employeeCount = 1,
      salaryPerEmployee,
      salaryFrequency = 'monthly',
      joiningDate,
      paymentDay = 1,
    } = req.body || {};

    if (!String(employeeName || '').trim() || !String(jobRole || '').trim()) {
      return res.status(400).json({ error: 'Employee name and job role are required.' });
    }
    const count = Math.max(1, Math.floor(Number(employeeCount) || 1));
    const salary = Math.max(0, Number(salaryPerEmployee) || 0);
    const freq = ['weekly', 'monthly', 'custom'].includes(salaryFrequency)
      ? salaryFrequency
      : 'monthly';

    const { data, error } = await supabaseAdmin
      .from('employees')
      .insert({
        founder_id: req.user.id,
        business_id: activeBusiness.business_id,
        employee_name: String(employeeName).trim(),
        job_role: String(jobRole).trim(),
        employee_count: count,
        salary_per_employee: salary,
        salary_frequency: freq,
        joining_date: joiningDate || new Date().toISOString().slice(0, 10),
        payment_day: Math.min(31, Math.max(1, Math.floor(Number(paymentDay) || 1))),
        is_active: true,
      })
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ employee: data });
  } catch (err) {
    console.error('[employees POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to add employee.' });
  }
});

router.put('/employees/:employeeId', requireAuth, async (req, res) => {
  try {
    const updates = {};
    const {
      employeeName,
      jobRole,
      employeeCount,
      salaryPerEmployee,
      salaryFrequency,
      joiningDate,
      paymentDay,
      isActive,
    } = req.body || {};

    if (employeeName !== undefined) updates.employee_name = String(employeeName).trim();
    if (jobRole !== undefined) updates.job_role = String(jobRole).trim();
    if (employeeCount !== undefined) updates.employee_count = Math.max(1, Math.floor(Number(employeeCount) || 1));
    if (salaryPerEmployee !== undefined) updates.salary_per_employee = Math.max(0, Number(salaryPerEmployee) || 0);
    if (salaryFrequency !== undefined && ['weekly', 'monthly', 'custom'].includes(salaryFrequency)) {
      updates.salary_frequency = salaryFrequency;
    }
    if (joiningDate !== undefined) updates.joining_date = joiningDate;
    if (paymentDay !== undefined) updates.payment_day = Math.min(31, Math.max(1, Math.floor(Number(paymentDay) || 1)));
    if (isActive !== undefined) updates.is_active = Boolean(isActive);

    const { data, error } = await supabaseAdmin
      .from('employees')
      .update(updates)
      .eq('employee_id', req.params.employeeId)
      .eq('founder_id', req.user.id)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });
    return res.json({ employee: data });
  } catch (err) {
    console.error('[employees PUT] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to update employee.' });
  }
});

router.delete('/employees/:employeeId', requireAuth, async (req, res) => {
  const { error } = await supabaseAdmin
    .from('employees')
    .delete()
    .eq('employee_id', req.params.employeeId)
    .eq('founder_id', req.user.id);
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ ok: true });
});

// POST /api/expenses/salary-payments — record monthly paid/pending salary (1 per employee per period)
router.post('/salary-payments', requireAuth, async (req, res) => {
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    if (!activeBusiness) {
      return res.status(409).json({
        error: 'Please confirm a business in AI Guidance first.',
        errorCode: 'noActiveBusiness',
      });
    }

    const founderId = req.user.id;
    const bizId = activeBusiness.business_id;
    const {
      employeeId,
      billingPeriod,
      amount,
      paymentStatus = 'paid',
      paymentDate,
      notes = '',
    } = req.body || {};

    if (!employeeId || !String(billingPeriod || '').trim()) {
      return res.status(400).json({ error: 'Employee and billing period (e.g. 2026-12) are required.' });
    }

    const { data: emp } = await supabaseAdmin
      .from('employees')
      .select('*')
      .eq('employee_id', employeeId)
      .eq('founder_id', founderId)
      .eq('business_id', bizId)
      .maybeSingle();

    if (!emp) return res.status(404).json({ error: 'Employee not found.' });

    const payAmount = amount !== undefined && amount !== ''
      ? Math.max(0, Number(amount) || 0)
      : Number(emp.total_salary) || 0;
    const status = normalizeStatus(paymentStatus, 'paid');
    const period = String(billingPeriod).trim();
    const resolvedDate = paymentDate || `${period.slice(0, 7)}-01`;
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(resolvedDate)
      ? resolvedDate
      : new Date().toISOString().slice(0, 10);

    // Upsert by (founder, business, employee, billing_period) to avoid duplicate monthly salary entries
    const { data: existing } = await supabaseAdmin
      .from('salary_payments')
      .select('*')
      .eq('founder_id', founderId)
      .eq('business_id', bizId)
      .eq('employee_id', employeeId)
      .eq('billing_period', period)
      .maybeSingle();

    let payment;
    if (existing) {
      const { data: upd, error: uErr } = await supabaseAdmin
        .from('salary_payments')
        .update({
          amount: payAmount,
          payment_status: status,
          payment_date: status === 'paid' ? validDate : null,
          notes: String(notes || '').trim(),
        })
        .eq('payment_id', existing.payment_id)
        .eq('founder_id', founderId)
        .select()
        .single();
      if (uErr) throw uErr;
      payment = upd;
    } else {
      const { data: ins, error: iErr } = await supabaseAdmin
        .from('salary_payments')
        .insert({
          founder_id: founderId,
          business_id: bizId,
          employee_id: employeeId,
          billing_period: period,
          amount: payAmount,
          payment_status: status,
          payment_date: status === 'paid' ? validDate : null,
          notes: String(notes || '').trim(),
        })
        .select()
        .single();
      if (iErr) throw iErr;
      payment = ins;
    }

    const desc = `Salary: ${emp.employee_name} (${emp.job_role}${emp.employee_count > 1 ? ` × ${emp.employee_count}` : ''}) — ${period}`;
    const expRow = await syncLinkedExpense({
      founderId,
      businessId: bizId,
      categorySlug: 'staff_salary',
      amount: payAmount,
      description: desc,
      frequency: emp.salary_frequency || 'monthly',
      billingPeriod: period,
      paymentStatus: status,
      expenseDate: validDate,
      paymentDate: status === 'paid' ? validDate : null,
      sourceType: 'salary_payment',
      sourceId: payment.payment_id,
    });

    await supabaseAdmin
      .from('salary_payments')
      .update({ expense_id: expRow.id })
      .eq('payment_id', payment.payment_id)
      .eq('founder_id', founderId);

    return res.status(existing ? 200 : 201).json({
      payment: { ...payment, expense_id: expRow.id },
      expense: expRow,
    });
  } catch (err) {
    console.error('[salary-payments POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to save salary payment.' });
  }
});

// -----------------------------------------------------------------------------
// D. UTILITY & ELECTRICITY BILLS
// -----------------------------------------------------------------------------
router.post('/utility-bills', requireAuth, async (req, res) => {
  try {
    const activeBusiness = await getActiveConfirmedBusiness(req.user.id);
    if (!activeBusiness) {
      return res.status(409).json({
        error: 'Please confirm a business in AI Guidance first.',
        errorCode: 'noActiveBusiness',
      });
    }

    const founderId = req.user.id;
    const bizId = activeBusiness.business_id;
    const {
      utilityType = 'Electricity bill',
      amount,
      frequency = 'monthly',
      billingPeriod = '',
      dueDate = null,
      paymentDate = null,
      paymentStatus = 'pending',
      notes = '',
    } = req.body || {};

    const billAmount = Number(amount);
    if (!Number.isFinite(billAmount) || billAmount <= 0) {
      return res.status(400).json({ error: 'Enter a valid bill amount greater than 0.' });
    }

    const status = normalizeStatus(paymentStatus, 'pending');
    const freq = normalizeFrequency(frequency, 'monthly');
    const expDate = paymentDate || dueDate || new Date().toISOString().slice(0, 10);

    const { data: bill, error } = await supabaseAdmin
      .from('utility_bills')
      .insert({
        founder_id: founderId,
        business_id: bizId,
        utility_type: String(utilityType).trim(),
        amount: billAmount,
        frequency: freq,
        billing_period: String(billingPeriod || '').trim(),
        due_date: dueDate || null,
        payment_date: status === 'paid' ? (paymentDate || new Date().toISOString().slice(0, 10)) : null,
        payment_status: status,
        notes: String(notes || '').trim(),
      })
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });

    const desc = `${bill.utility_type}${bill.billing_period ? ` (${bill.billing_period})` : ''}${bill.notes ? ` — ${bill.notes}` : ''}`;
    const expRow = await syncLinkedExpense({
      founderId,
      businessId: bizId,
      categorySlug: 'utilities',
      amount: billAmount,
      description: desc,
      frequency: freq,
      billingPeriod: bill.billing_period,
      paymentStatus: status,
      expenseDate: expDate,
      dueDate: bill.due_date,
      paymentDate: bill.payment_date,
      sourceType: 'utility_bill',
      sourceId: bill.bill_id,
    });

    await supabaseAdmin
      .from('utility_bills')
      .update({ expense_id: expRow.id })
      .eq('bill_id', bill.bill_id)
      .eq('founder_id', founderId);

    return res.status(201).json({ bill: { ...bill, expense_id: expRow.id }, expense: expRow });
  } catch (err) {
    console.error('[utility-bills POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to record utility bill.' });
  }
});

router.put('/utility-bills/:billId', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const { paymentStatus, paymentDate, amount, billingPeriod, dueDate, frequency, notes } = req.body || {};

    const updates = {};
    if (paymentStatus !== undefined) updates.payment_status = normalizeStatus(paymentStatus);
    if (paymentDate !== undefined) updates.payment_date = paymentDate || null;
    if (updates.payment_status === 'paid' && !updates.payment_date) {
      updates.payment_date = new Date().toISOString().slice(0, 10);
    }
    if (amount !== undefined) updates.amount = Math.max(0, Number(amount) || 0);
    if (billingPeriod !== undefined) updates.billing_period = String(billingPeriod).trim();
    if (dueDate !== undefined) updates.due_date = dueDate || null;
    if (frequency !== undefined) updates.frequency = normalizeFrequency(frequency);
    if (notes !== undefined) updates.notes = String(notes).trim();

    const { data: bill, error } = await supabaseAdmin
      .from('utility_bills')
      .update(updates)
      .eq('bill_id', req.params.billId)
      .eq('founder_id', founderId)
      .select()
      .single();

    if (error) return res.status(400).json({ error: error.message });

    const expRow = await syncLinkedExpense({
      founderId,
      businessId: bill.business_id,
      categorySlug: 'utilities',
      amount: bill.amount,
      description: `${bill.utility_type}${bill.billing_period ? ` (${bill.billing_period})` : ''}${bill.notes ? ` — ${bill.notes}` : ''}`,
      frequency: bill.frequency,
      billingPeriod: bill.billing_period,
      paymentStatus: bill.payment_status,
      expenseDate: bill.payment_date || bill.due_date || new Date().toISOString().slice(0, 10),
      dueDate: bill.due_date,
      paymentDate: bill.payment_date,
      sourceType: 'utility_bill',
      sourceId: bill.bill_id,
    });

    return res.json({ bill, expense: expRow });
  } catch (err) {
    console.error('[utility-bills PUT] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to update utility bill.' });
  }
});

export default router;
