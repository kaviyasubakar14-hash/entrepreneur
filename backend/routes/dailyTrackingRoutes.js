import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { getActiveConfirmedBusiness } from './businessesRoutes.js';
import { evaluateProductLowStock } from '../services/stockAlertService.js';
import {
  BUSINESS_TIMEZONE,
  calculateClosingStock,
  calculateRecipeCost,
  computePeriodProfitReport,
  daysInMonth,
  formatISODate,
  getLocalTodayISO,
  roundCurrency,
  roundQty,
} from '../../shared/dailyProfitEngine.js';

const router = express.Router();

const DAILY_TABLES = [
  'daily_stock_records',
  'stock_movements',
  'product_recipes',
  'production_batches',
  'daily_profit_summaries',
];

function todayISO() {
  return getLocalTodayISO(BUSINESS_TIMEZONE);
}

function isMissingTableError(err) {
  return err && (err.code === 'PGRST205' || err.code === '42P01');
}

function isMissingColumnError(err) {
  return err && (err.code === '42703' || err.code === 'PGRST204');
}

function migrationPendingResponse(res, missingTables = DAILY_TABLES) {
  return res.status(503).json({
    error:
      'Daily tracking database tables are not created yet in Supabase. Run supabase/daily_tracking_migration.sql in Supabase Dashboard -> SQL Editor.',
    migrationRequired: true,
    missingTables,
    migrationFile: 'supabase/daily_tracking_migration.sql',
  });
}

function resolveDateRange(preset = 'today', from = '', to = '') {
  const today = todayISO();
  const [ty, tm, td] = today.split('-').map(Number);
  const p = String(preset || 'today').toLowerCase();

  if (p === 'custom' && from && to) {
    return {
      fromDate: String(from).slice(0, 10),
      toDate: String(to).slice(0, 10),
      preset: 'custom',
      timeZone: BUSINESS_TIMEZONE,
    };
  }
  if (p === 'yesterday') {
    const y = new Date(Date.UTC(ty, (tm || 1) - 1, (td || 1) - 1));
    const yIso = formatISODate(y);
    return { fromDate: yIso, toDate: yIso, preset: 'yesterday', timeZone: BUSINESS_TIMEZONE };
  }
  if (p === 'week') {
    const start = new Date(Date.UTC(ty, (tm || 1) - 1, (td || 1) - 6));
    return { fromDate: formatISODate(start), toDate: today, preset: 'week', timeZone: BUSINESS_TIMEZONE };
  }
  if (p === 'month') {
    const m0 = (tm || 1) - 1;
    const start = formatISODate(new Date(Date.UTC(ty, m0, 1)));
    const end = formatISODate(new Date(Date.UTC(ty, m0, daysInMonth(ty, m0))));
    return { fromDate: start, toDate: end, preset: 'month', timeZone: BUSINESS_TIMEZONE };
  }
  return { fromDate: today, toDate: today, preset: 'today', timeZone: BUSINESS_TIMEZONE };
}

function previousDateISO(iso) {
  const [y, m, d] = String(iso || todayISO()).split('-').map(Number);
  return formatISODate(new Date(Date.UTC(y, (m || 1) - 1, (d || 1) - 1)));
}

// Helper: safely query a table that might not yet be migrated
async function safeSelect(queryPromise) {
  try {
    const { data, error } = await queryPromise;
    if (error) {
      if (isMissingTableError(error) || isMissingColumnError(error)) {
        return { data: [], missing: true, error };
      }
      return { data: [], missing: false, error };
    }
    return { data: data || [], missing: false, error: null };
  } catch (err) {
    return { data: [], missing: false, error: err };
  }
}

// GET /api/daily/status — reports whether the 5 daily tracking tables exist in Supabase
router.get('/status', requireAuth, async (_req, res) => {
  const missingTables = [];
  for (const t of DAILY_TABLES) {
    const { error } = await supabaseAdmin.from(t).select('*', { head: true, count: 'exact' }).limit(1);
    if (isMissingTableError(error)) missingTables.push(t);
  }
  return res.json({
    schemaReady: missingTables.length === 0,
    missingTables,
    migrationFile: 'supabase/daily_tracking_migration.sql',
  });
});

// -----------------------------------------------------------------------------
// 1. DAILY OPENING STOCK & MOVEMENTS
// -----------------------------------------------------------------------------
router.get('/stock', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const activeBusiness = await getActiveConfirmedBusiness(founderId);
    const date = String(req.query.date || todayISO()).slice(0, 10);
    const prevDate = previousDateISO(date);

    if (!activeBusiness) {
      return res.json({
        activeBusiness: null,
        date,
        previousDate: prevDate,
        products: [],
        movements: [],
        schemaReady: true,
      });
    }

    const bizId = activeBusiness.business_id;
    const [invRes, todayStockRes, prevStockRes, movRes] = await Promise.all([
      supabaseAdmin.from('inventory').select('*').eq('user_id', founderId).order('product_name', { ascending: true }),
      safeSelect(
        supabaseAdmin
          .from('daily_stock_records')
          .select('*')
          .eq('founder_id', founderId)
          .eq('business_id', bizId)
          .eq('transaction_date', date)
      ),
      safeSelect(
        supabaseAdmin
          .from('daily_stock_records')
          .select('*')
          .eq('founder_id', founderId)
          .eq('business_id', bizId)
          .eq('transaction_date', prevDate)
      ),
      safeSelect(
        supabaseAdmin
          .from('stock_movements')
          .select('*')
          .eq('founder_id', founderId)
          .eq('business_id', bizId)
          .eq('transaction_date', date)
          .order('created_at', { ascending: false })
      ),
    ]);

    const invItems = (invRes.data || []).filter(
      (i) => !i.business_id || i.business_id === bizId
    );
    const todayByProduct = Object.fromEntries(
      todayStockRes.data.map((r) => [r.product_id, r])
    );
    const prevByProduct = Object.fromEntries(
      prevStockRes.data.map((r) => [r.product_id, r])
    );

    const rows = invItems.map((prod) => {
      const rec = todayByProduct[prod.id] || null;
      const prev = prevByProduct[prod.id] || null;
      const prevClosing = prev
        ? Number(prev.closing_stock ?? calculateClosingStock({
            openingStock: prev.opening_stock,
            stockAdded: prev.stock_added,
            quantitySold: prev.quantity_sold,
            otherOutflows: prev.other_outflows,
          }))
        : Number(prod.quantity) || 0;

      const openingStock = rec ? Number(rec.opening_stock) : null;
      const stockAdded = rec ? Number(rec.stock_added) : 0;
      const quantitySold = rec ? Number(rec.quantity_sold) : 0;
      const otherOutflows = rec ? Number(rec.other_outflows) : 0;
      const closingStock = rec
        ? calculateClosingStock({ openingStock, stockAdded, quantitySold, otherOutflows })
        : prevClosing;

      return {
        product_id: prod.id,
        product_name: prod.product_name,
        category: prod.category || '',
        unit: prod.unit || 'pieces',
        selling_price: Number(prod.price) || 0,
        unit_cost: Number(prod.production_unit_cost ?? prod.cost_price ?? 0) || null,
        current_inventory_qty: Number(prod.quantity) || 0,
        record_id: rec?.record_id || null,
        transaction_date: date,
        previous_closing_stock: prevClosing,
        opening_stock: openingStock,
        stock_added: stockAdded,
        quantity_sold: quantitySold,
        other_outflows: otherOutflows,
        closing_stock: closingStock,
        entry_time: rec?.entry_time || null,
        correction_note: rec?.correction_note || '',
        audit_log: Array.isArray(rec?.audit_log) ? rec.audit_log : [],
      };
    });

    return res.json({
      activeBusiness,
      date,
      previousDate: prevDate,
      schemaReady: !todayStockRes.missing,
      products: rows,
      movements: movRes.data || [],
    });
  } catch (err) {
    console.error('[daily/stock GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load daily stock.' });
  }
});

// POST /api/daily/stock/opening — save morning opening stock (with audit log on corrections)
router.post('/stock/opening', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const activeBusiness = await getActiveConfirmedBusiness(founderId);
    if (!activeBusiness) {
      return res.status(409).json({
        error: 'Please confirm a business in AI Guidance before entering daily stock.',
        errorCode: 'noActiveBusiness',
      });
    }

    const bizId = activeBusiness.business_id;
    const date = String(req.body?.date || todayISO()).slice(0, 10);
    const prevDate = previousDateISO(date);
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [req.body];
    const correctionNote = String(req.body?.correctionNote || '').trim();
    const nowIso = new Date().toISOString();

    const saved = [];
    for (const entry of entries) {
      const productId = entry?.productId || entry?.product_id;
      const qty = Number(entry?.openingStock ?? entry?.opening_stock);
      if (!productId || !Number.isFinite(qty) || qty < 0) {
        return res.status(400).json({ error: 'Opening stock must be a valid non-negative number.' });
      }

      const { data: prod, error: pErr } = await supabaseAdmin
        .from('inventory')
        .select('*')
        .eq('id', productId)
        .eq('user_id', founderId)
        .maybeSingle();

      if (pErr) return res.status(400).json({ error: pErr.message });
      if (!prod) return res.status(404).json({ error: `Product not found (${productId}).` });

      const { data: existing, error: exErr } = await supabaseAdmin
        .from('daily_stock_records')
        .select('*')
        .eq('founder_id', founderId)
        .eq('business_id', bizId)
        .eq('product_id', productId)
        .eq('transaction_date', date)
        .maybeSingle();

      if (isMissingTableError(exErr)) {
        return migrationPendingResponse(res, ['daily_stock_records', 'stock_movements']);
      }
      if (exErr) throw exErr;

      // Lookup previous day's closing stock for reference
      const { data: prevRec } = await supabaseAdmin
        .from('daily_stock_records')
        .select('closing_stock')
        .eq('founder_id', founderId)
        .eq('business_id', bizId)
        .eq('product_id', productId)
        .eq('transaction_date', prevDate)
        .maybeSingle();

      const prevClosing = prevRec ? Number(prevRec.closing_stock) : Number(prod.quantity) || 0;
      let record;

      if (existing) {
        const oldOpening = Number(existing.opening_stock) || 0;
        const nextClosing = calculateClosingStock({
          openingStock: qty,
          stockAdded: existing.stock_added,
          quantitySold: existing.quantity_sold,
          otherOutflows: existing.other_outflows,
        });
        if (nextClosing < 0) {
          return res.status(400).json({
            error: `${prod.product_name}: Opening stock (${qty}) would make closing stock negative after today's sales/outflows.`,
          });
        }

        const prevAudit = Array.isArray(existing.audit_log) ? existing.audit_log : [];
        const auditEntry = {
          timestamp: nowIso,
          action: 'opening_correction',
          previous_opening: oldOpening,
          new_opening: qty,
          note: correctionNote || entry?.note || 'Manual opening stock correction',
        };
        const updatedAudit = oldOpening !== qty ? [...prevAudit, auditEntry] : prevAudit;

        const { data: upd, error: uErr } = await supabaseAdmin
          .from('daily_stock_records')
          .update({
            opening_stock: qty,
            previous_closing_stock: prevClosing,
            entry_time: nowIso,
            correction_note: correctionNote || entry?.note || existing.correction_note,
            audit_log: updatedAudit,
          })
          .eq('record_id', existing.record_id)
          .eq('founder_id', founderId)
          .select()
          .single();
        if (uErr) throw uErr;
        record = upd;

        if (oldOpening !== qty) {
          await supabaseAdmin.from('stock_movements').insert({
            founder_id: founderId,
            business_id: bizId,
            product_id: productId,
            product_name: prod.product_name,
            transaction_date: date,
            movement_type: 'correction',
            quantity: roundQty(qty - oldOpening),
            unit: prod.unit || 'pieces',
            reference_type: 'daily_opening_correction',
            reference_id: record.record_id,
            note: auditEntry.note,
          });
        }
      } else {
        const auditLog = [
          {
            timestamp: nowIso,
            action: 'opening_entry',
            previous_opening: null,
            new_opening: qty,
            note: entry?.note || 'Morning opening stock entry',
          },
        ];

        const { data: ins, error: iErr } = await supabaseAdmin
          .from('daily_stock_records')
          .insert({
            founder_id: founderId,
            business_id: bizId,
            product_id: productId,
            product_name: prod.product_name,
            transaction_date: date,
            opening_stock: qty,
            stock_added: 0,
            quantity_sold: 0,
            other_outflows: 0,
            previous_closing_stock: prevClosing,
            entry_time: nowIso,
            correction_note: correctionNote || '',
            audit_log: auditLog,
          })
          .select()
          .single();
        if (iErr) throw iErr;
        record = ins;

        await supabaseAdmin.from('stock_movements').insert({
          founder_id: founderId,
          business_id: bizId,
          product_id: productId,
          product_name: prod.product_name,
          transaction_date: date,
          movement_type: 'opening',
          quantity: qty,
          unit: prod.unit || 'pieces',
          reference_type: 'daily_opening',
          reference_id: record.record_id,
          note: entry?.note || 'Morning opening stock entry',
        });
      }

      // Sync finished product inventory quantity to today's calculated closing stock (only for today's date)
      if (date === todayISO()) {
        const nextClosing = Math.max(
          0,
          calculateClosingStock({
            openingStock: record.opening_stock,
            stockAdded: record.stock_added,
            quantitySold: record.quantity_sold,
            otherOutflows: record.other_outflows,
          })
        );
        await supabaseAdmin
          .from('inventory')
          .update({ quantity: Math.floor(nextClosing), business_id: bizId })
          .eq('id', productId)
          .eq('user_id', founderId);

        await evaluateProductLowStock(supabaseAdmin, {
          founderId,
          businessId: bizId,
          productId,
          productName: prod.product_name,
          currentStock: Math.floor(nextClosing),
        }).catch(() => {});
      }

      saved.push(record);
    }

    return res.status(200).json({ ok: true, date, records: saved });
  } catch (err) {
    if (isMissingTableError(err)) return migrationPendingResponse(res);
    console.error('[daily/stock/opening POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to save opening stock.' });
  }
});

// POST /api/daily/stock/movement — record added stock / outflow / adjustment (prevents negative stock)
router.post('/stock/movement', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const activeBusiness = await getActiveConfirmedBusiness(founderId);
    if (!activeBusiness) {
      return res.status(409).json({
        error: 'Please confirm a business in AI Guidance first.',
        errorCode: 'noActiveBusiness',
      });
    }

    const bizId = activeBusiness.business_id;
    const {
      productId,
      movementType = 'added', // 'added' | 'outflow' | 'adjusted'
      quantity,
      date = todayISO(),
      note = '',
    } = req.body || {};

    const cleanDate = String(date || todayISO()).slice(0, 10);
    const rawQty = Number(quantity);
    if (!productId || !Number.isFinite(rawQty) || rawQty === 0) {
      return res.status(400).json({ error: 'Select a product and enter a non-zero quantity.' });
    }

    const { data: prod } = await supabaseAdmin
      .from('inventory')
      .select('*')
      .eq('id', productId)
      .eq('user_id', founderId)
      .maybeSingle();

    if (!prod) return res.status(404).json({ error: 'Product not found.' });

    const { data: dailyRec, error: dErr } = await supabaseAdmin
      .from('daily_stock_records')
      .select('*')
      .eq('founder_id', founderId)
      .eq('business_id', bizId)
      .eq('product_id', productId)
      .eq('transaction_date', cleanDate)
      .maybeSingle();

    if (isMissingTableError(dErr)) {
      return migrationPendingResponse(res, ['daily_stock_records', 'stock_movements']);
    }

    const currentQty = Number(prod.quantity) || 0;
    let delta = 0;
    let addInc = 0;
    let outflowInc = 0;

    if (movementType === 'added') {
      if (rawQty < 0) return res.status(400).json({ error: 'Added quantity must be positive.' });
      delta = rawQty;
      addInc = rawQty;
    } else if (movementType === 'outflow') {
      if (rawQty < 0) return res.status(400).json({ error: 'Outflow quantity must be positive.' });
      delta = -rawQty;
      outflowInc = rawQty;
    } else {
      delta = rawQty;
      if (rawQty > 0) addInc = rawQty;
      else outflowInc = Math.abs(rawQty);
    }

    if (currentQty + delta < 0) {
      return res.status(400).json({
        error: `Cannot reduce stock below zero. Only ${currentQty} ${prod.unit || 'pieces'} available.`,
      });
    }

    const nextInvQty = currentQty + delta;
    await supabaseAdmin
      .from('inventory')
      .update({ quantity: Math.floor(nextInvQty) })
      .eq('id', productId)
      .eq('user_id', founderId);

    if (dailyRec) {
      await supabaseAdmin
        .from('daily_stock_records')
        .update({
          stock_added: Number(dailyRec.stock_added) + addInc,
          other_outflows: Number(dailyRec.other_outflows) + outflowInc,
        })
        .eq('record_id', dailyRec.record_id)
        .eq('founder_id', founderId);
    } else {
      await supabaseAdmin.from('daily_stock_records').insert({
        founder_id: founderId,
        business_id: bizId,
        product_id: productId,
        product_name: prod.product_name,
        transaction_date: cleanDate,
        opening_stock: currentQty,
        stock_added: addInc,
        quantity_sold: 0,
        other_outflows: outflowInc,
        previous_closing_stock: currentQty,
        entry_time: new Date().toISOString(),
        audit_log: [],
      });
    }

    const { data: movement, error: mErr } = await supabaseAdmin
      .from('stock_movements')
      .insert({
        founder_id: founderId,
        business_id: bizId,
        product_id: productId,
        product_name: prod.product_name,
        transaction_date: cleanDate,
        movement_type: movementType,
        quantity: roundQty(delta),
        unit: prod.unit || 'pieces',
        reference_type: 'manual_movement',
        note: String(note || `Manual ${movementType}`).trim(),
      })
      .select()
      .single();

    if (mErr) throw mErr;

    await evaluateProductLowStock(supabaseAdmin, {
      founderId,
      businessId: bizId,
      productId,
      productName: prod.product_name,
      currentStock: Math.floor(nextInvQty),
    }).catch(() => {});

    return res.status(201).json({ ok: true, movement, currentStock: Math.floor(nextInvQty) });
  } catch (err) {
    if (isMissingTableError(err)) return migrationPendingResponse(res);
    console.error('[daily/stock/movement POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to record stock movement.' });
  }
});

// -----------------------------------------------------------------------------
// 2. PRODUCT RECIPES & UNIT PRODUCTION COST
// -----------------------------------------------------------------------------
router.get('/recipes', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const activeBusiness = await getActiveConfirmedBusiness(founderId);
    if (!activeBusiness) {
      return res.json({ activeBusiness: null, recipes: [], rawMaterials: [], products: [], schemaReady: true });
    }
    const bizId = activeBusiness.business_id;

    const [recRes, matRes, invRes] = await Promise.all([
      safeSelect(
        supabaseAdmin
          .from('product_recipes')
          .select('*')
          .eq('founder_id', founderId)
          .eq('business_id', bizId)
          .order('product_name', { ascending: true })
      ),
      supabaseAdmin
        .from('raw_materials')
        .select('*')
        .eq('founder_id', founderId)
        .eq('business_id', bizId)
        .order('material_name', { ascending: true }),
      supabaseAdmin
        .from('inventory')
        .select('*')
        .eq('user_id', founderId)
        .order('product_name', { ascending: true }),
    ]);

    const rawMaterials = matRes.data || [];
    const rawById = Object.fromEntries(rawMaterials.map((m) => [m.material_id, m]));
    const products = (invRes.data || []).filter((i) => !i.business_id || i.business_id === bizId);

    // Recalculate LIVE recipe costs whenever raw material purchase prices change
    const recipes = recRes.data.map((r) => {
      const liveCalc = calculateRecipeCost({
        ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
        batchSize: r.batch_size,
        rawMaterialsById: rawById,
      });
      const product = products.find((p) => p.id === r.product_id);
      const sellingPrice = Number(product?.price) || 0;
      return {
        ...r,
        live_breakdown: liveCalc.breakdown,
        live_total_cost: liveCalc.totalRecipeCost,
        live_unit_cost: liveCalc.unitProductionCost,
        selling_price: sellingPrice,
        profit_per_unit: sellingPrice > 0 ? roundCurrency(sellingPrice - liveCalc.unitProductionCost) : null,
        warnings: liveCalc.warnings,
      };
    });

    return res.json({
      activeBusiness,
      schemaReady: !recRes.missing,
      recipes,
      rawMaterials,
      products,
    });
  } catch (err) {
    console.error('[daily/recipes GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load recipes.' });
  }
});

router.post('/recipes', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const activeBusiness = await getActiveConfirmedBusiness(founderId);
    if (!activeBusiness) {
      return res.status(409).json({
        error: 'Please confirm a business in AI Guidance first.',
        errorCode: 'noActiveBusiness',
      });
    }

    const bizId = activeBusiness.business_id;
    const { productId, batchSize = 1, ingredients = [], notes = '' } = req.body || {};
    if (!productId || !Array.isArray(ingredients) || ingredients.length === 0) {
      return res.status(400).json({ error: 'Select a product and add at least one ingredient.' });
    }

    const [{ data: prod }, { data: rawMats }] = await Promise.all([
      supabaseAdmin.from('inventory').select('*').eq('id', productId).eq('user_id', founderId).maybeSingle(),
      supabaseAdmin.from('raw_materials').select('*').eq('founder_id', founderId).eq('business_id', bizId),
    ]);
    if (!prod) return res.status(404).json({ error: 'Product not found.' });

    const rawById = Object.fromEntries((rawMats || []).map((m) => [m.material_id, m]));
    const calc = calculateRecipeCost({ ingredients, batchSize, rawMaterialsById: rawById });

    const payload = {
      founder_id: founderId,
      business_id: bizId,
      product_id: productId,
      product_name: prod.product_name,
      batch_size: calc.batchSize,
      ingredients: calc.breakdown,
      total_recipe_cost: calc.totalRecipeCost,
      unit_production_cost: calc.unitProductionCost,
      notes: String(notes || '').trim(),
    };

    const { data, error } = await supabaseAdmin
      .from('product_recipes')
      .upsert(payload, { onConflict: 'founder_id,business_id,product_id' })
      .select()
      .single();

    if (isMissingTableError(error)) {
      return migrationPendingResponse(res, ['product_recipes']);
    }
    if (error) return res.status(400).json({ error: error.message });

    // Update product's current cost price (does NOT alter historical production batches!)
    await supabaseAdmin
      .from('inventory')
      .update({
        cost_price: calc.unitProductionCost,
        production_unit_cost: calc.unitProductionCost,
        business_id: bizId,
      })
      .eq('id', productId)
      .eq('user_id', founderId);

    return res.status(200).json({ recipe: data, warnings: calc.warnings });
  } catch (err) {
    if (isMissingTableError(err)) return migrationPendingResponse(res);
    console.error('[daily/recipes POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to save product recipe.' });
  }
});

// -----------------------------------------------------------------------------
// 3. PRODUCTION BATCHES (deducts raw materials, adds finished stock, snapshots unit cost)
// -----------------------------------------------------------------------------
router.get('/production', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const activeBusiness = await getActiveConfirmedBusiness(founderId);
    if (!activeBusiness) {
      return res.json({ activeBusiness: null, batches: [], schemaReady: true });
    }
    let query = supabaseAdmin
      .from('production_batches')
      .select('*')
      .eq('founder_id', founderId)
      .eq('business_id', activeBusiness.business_id)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (req.query.from) query = query.gte('transaction_date', String(req.query.from));
    if (req.query.to) query = query.lte('transaction_date', String(req.query.to));

    const resBatches = await safeSelect(query);
    return res.json({
      activeBusiness,
      schemaReady: !resBatches.missing,
      batches: resBatches.data,
    });
  } catch (err) {
    console.error('[daily/production GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load production batches.' });
  }
});

router.post('/production', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const activeBusiness = await getActiveConfirmedBusiness(founderId);
    if (!activeBusiness) {
      return res.status(409).json({
        error: 'Please confirm a business in AI Guidance first.',
        errorCode: 'noActiveBusiness',
      });
    }

    const bizId = activeBusiness.business_id;
    const {
      productId,
      quantityProduced,
      transactionDate = todayISO(),
      customIngredients = null,
      notes = '',
    } = req.body || {};

    const qtyProduced = Number(quantityProduced);
    if (!productId || !Number.isFinite(qtyProduced) || qtyProduced <= 0) {
      return res.status(400).json({ error: 'Select a product and enter a valid quantity produced.' });
    }

    const [{ data: prod }, { data: rawMats }, { data: recipe, error: rErr }] = await Promise.all([
      supabaseAdmin.from('inventory').select('*').eq('id', productId).eq('user_id', founderId).maybeSingle(),
      supabaseAdmin.from('raw_materials').select('*').eq('founder_id', founderId).eq('business_id', bizId),
      supabaseAdmin
        .from('product_recipes')
        .select('*')
        .eq('founder_id', founderId)
        .eq('business_id', bizId)
        .eq('product_id', productId)
        .maybeSingle(),
    ]);

    if (isMissingTableError(rErr)) {
      return migrationPendingResponse(res, ['product_recipes', 'production_batches']);
    }
    if (!prod) return res.status(404).json({ error: 'Product not found.' });

    const rawById = Object.fromEntries((rawMats || []).map((m) => [m.material_id, m]));

    // Determine ingredients for THIS batch (custom override OR scaled saved recipe)
    let batchIngredients = [];
    if (Array.isArray(customIngredients) && customIngredients.length > 0) {
      batchIngredients = customIngredients;
    } else if (recipe && Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0) {
      const scale = qtyProduced / (Number(recipe.batch_size) || 1);
      batchIngredients = recipe.ingredients.map((ing) => ({
        ...ing,
        quantity: roundQty((Number(ing.quantity) || 0) * scale),
      }));
    } else {
      return res.status(400).json({
        error: 'Define a recipe for this product first (or supply raw material quantities for this batch).',
      });
    }

    const calc = calculateRecipeCost({
      ingredients: batchIngredients,
      batchSize: qtyProduced,
      rawMaterialsById: rawById,
    });

    // Guard against negative raw material stock before making any deductions!
    for (const item of calc.breakdown) {
      const mat = rawById[item.material_id];
      if (!mat) continue;
      const available = Number(mat.available_stock) || 0;
      if (item.qty_in_material_unit > available + 1e-6) {
        return res.status(400).json({
          error: `Insufficient raw material "${mat.material_name}". Need ${item.qty_in_material_unit} ${mat.unit}, only ${available} ${mat.unit} available.`,
        });
      }
    }

    // Deduct raw materials & increment consumed_stock
    for (const item of calc.breakdown) {
      const mat = rawById[item.material_id];
      if (!mat) continue;
      const nextAvail = roundQty(Math.max(0, Number(mat.available_stock) - item.qty_in_material_unit));
      const nextConsumed = roundQty(Number(mat.consumed_stock || 0) + item.qty_in_material_unit);
      await supabaseAdmin
        .from('raw_materials')
        .update({ available_stock: nextAvail, consumed_stock: nextConsumed })
        .eq('material_id', mat.material_id)
        .eq('founder_id', founderId);
    }

    const cleanDate = String(transactionDate || todayISO()).slice(0, 10);

    // Save immutable historical batch snapshot
    const { data: batch, error: bErr } = await supabaseAdmin
      .from('production_batches')
      .insert({
        founder_id: founderId,
        business_id: bizId,
        product_id: productId,
        product_name: prod.product_name,
        recipe_id: recipe?.recipe_id || null,
        transaction_date: cleanDate,
        quantity_produced: qtyProduced,
        unit: prod.unit || 'pieces',
        ingredient_breakdown: calc.breakdown,
        total_cost: calc.totalRecipeCost,
        unit_cost: calc.unitProductionCost,
        notes: String(notes || '').trim(),
      })
      .select()
      .single();

    if (isMissingTableError(bErr)) return migrationPendingResponse(res, ['production_batches']);
    if (bErr) throw bErr;

    // Add finished-product stock to inventory & update latest unit cost
    const nextFinishedQty = Math.floor((Number(prod.quantity) || 0) + qtyProduced);
    await supabaseAdmin
      .from('inventory')
      .update({
        quantity: nextFinishedQty,
        cost_price: calc.unitProductionCost,
        production_unit_cost: calc.unitProductionCost,
        business_id: bizId,
      })
      .eq('id', productId)
      .eq('user_id', founderId);

    // Sync daily_stock_records + stock_movements
    const { data: dailyRec } = await supabaseAdmin
      .from('daily_stock_records')
      .select('*')
      .eq('founder_id', founderId)
      .eq('business_id', bizId)
      .eq('product_id', productId)
      .eq('transaction_date', cleanDate)
      .maybeSingle();

    if (dailyRec) {
      await supabaseAdmin
        .from('daily_stock_records')
        .update({ stock_added: Number(dailyRec.stock_added) + qtyProduced })
        .eq('record_id', dailyRec.record_id)
        .eq('founder_id', founderId);
    } else {
      await supabaseAdmin.from('daily_stock_records').insert({
        founder_id: founderId,
        business_id: bizId,
        product_id: productId,
        product_name: prod.product_name,
        transaction_date: cleanDate,
        opening_stock: Number(prod.quantity) || 0,
        stock_added: qtyProduced,
        quantity_sold: 0,
        other_outflows: 0,
        previous_closing_stock: Number(prod.quantity) || 0,
        entry_time: new Date().toISOString(),
        audit_log: [],
      });
    }

    await supabaseAdmin.from('stock_movements').insert({
      founder_id: founderId,
      business_id: bizId,
      product_id: productId,
      product_name: prod.product_name,
      transaction_date: cleanDate,
      movement_type: 'production',
      quantity: qtyProduced,
      unit: prod.unit || 'pieces',
      reference_type: 'production_batch',
      reference_id: batch.batch_id,
      note: `Batch produced: ${qtyProduced} ${prod.unit || 'pcs'} @ ₹${calc.unitProductionCost}/unit`,
    });

    await evaluateProductLowStock(supabaseAdmin, {
      founderId,
      businessId: bizId,
      productId,
      productName: prod.product_name,
      currentStock: nextFinishedQty,
    }).catch(() => {});

    return res.status(201).json({
      ok: true,
      batch,
      newFinishedStock: nextFinishedQty,
      warnings: calc.warnings,
    });
  } catch (err) {
    if (isMissingTableError(err)) return migrationPendingResponse(res);
    console.error('[daily/production POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to record production batch.' });
  }
});

// -----------------------------------------------------------------------------
// 4. QUICK DAILY EXPENSE ENTRY (petrol, delivery, immediate packaging, repairs)
// -----------------------------------------------------------------------------
router.post('/expenses/quick', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const activeBusiness = await getActiveConfirmedBusiness(founderId);
    if (!activeBusiness) {
      return res.status(409).json({
        error: 'Please confirm a business in AI Guidance first.',
        errorCode: 'noActiveBusiness',
      });
    }

    const {
      expenseName = '',
      category = 'travel',
      amount,
      date = todayISO(),
      description = '',
      paymentMethod = '',
    } = req.body || {};

    const numAmt = Number(amount);
    if (!String(expenseName || '').trim() || !Number.isFinite(numAmt) || numAmt <= 0) {
      return res.status(400).json({ error: 'Enter an expense name and amount greater than 0.' });
    }

    const slugMap = {
      travel: 'travel',
      petrol: 'travel',
      delivery: 'travel',
      transportation: 'travel',
      packaging: 'other',
      repairs: 'other',
      other: 'other',
    };
    const slug = slugMap[String(category).toLowerCase()] || 'other';
    const { data: catRow } = await supabaseAdmin
      .from('expense_categories')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();

    const cleanDate = String(date || todayISO()).slice(0, 10);
    const fullDesc = `${String(expenseName).trim()}${description.trim() ? ` — ${description.trim()}` : ''}${
      paymentMethod.trim() ? ` [${paymentMethod.trim()}]` : ''
    }`;

    const fullPayload = {
      user_id: founderId,
      business_id: activeBusiness.business_id,
      category_id: catRow?.category_id || null,
      category: catRow?.name || (slug === 'travel' ? 'Travel & Delivery' : 'Other Expenses'),
      expense_name: String(expenseName).trim(),
      payment_method: String(paymentMethod || '').trim(),
      is_quick_daily: true,
      amount: numAmt,
      description: fullDesc,
      frequency: 'daily',
      billing_period: cleanDate.slice(0, 7),
      payment_status: 'paid',
      expense_date: cleanDate,
      payment_date: cleanDate,
      source_type: 'quick_daily',
    };

    let result = await supabaseAdmin.from('expenses').insert(fullPayload).select().single();
    if (isMissingColumnError(result.error)) {
      const { expense_name, payment_method, is_quick_daily, ...fallback } = fullPayload;
      result = await supabaseAdmin.from('expenses').insert(fallback).select().single();
    }

    if (result.error) return res.status(400).json({ error: result.error.message });
    return res.status(201).json({ ok: true, expense: result.data });
  } catch (err) {
    console.error('[daily/expenses/quick POST] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to save quick daily expense.' });
  }
});

// -----------------------------------------------------------------------------
// 5. ACCURATE DAILY & PERIOD PROFIT ANALYTICS (Today / Yesterday / Week / Month / Custom)
// -----------------------------------------------------------------------------
router.get('/profit', requireAuth, async (req, res) => {
  try {
    const founderId = req.user.id;
    const activeBusiness = await getActiveConfirmedBusiness(founderId);
    const { fromDate, toDate, preset } = resolveDateRange(
      req.query.preset,
      req.query.from,
      req.query.to
    );

    if (!activeBusiness) {
      return res.json({
        activeBusiness: null,
        preset,
        report: computePeriodProfitReport({ fromDate, toDate }),
        dailySeries: [],
        schemaReady: true,
      });
    }

    const bizId = activeBusiness.business_id;
    const [
      salesRes,
      expRes,
      matRes,
      purRes,
      batchRes,
      recipeRes,
      stockRes,
      movRes,
      invRes,
      empRes,
      salRes,
    ] = await Promise.all([
      supabaseAdmin.from('sales').select('*').eq('user_id', founderId).eq('business_id', bizId),
      supabaseAdmin.from('expenses').select('*').eq('user_id', founderId).eq('business_id', bizId),
      supabaseAdmin.from('raw_materials').select('*').eq('founder_id', founderId).eq('business_id', bizId),
      supabaseAdmin.from('raw_material_purchases').select('*').eq('founder_id', founderId).eq('business_id', bizId),
      safeSelect(
        supabaseAdmin
          .from('production_batches')
          .select('*')
          .eq('founder_id', founderId)
          .eq('business_id', bizId)
          .order('transaction_date', { ascending: true })
      ),
      safeSelect(
        supabaseAdmin
          .from('product_recipes')
          .select('*')
          .eq('founder_id', founderId)
          .eq('business_id', bizId)
      ),
      safeSelect(
        supabaseAdmin
          .from('daily_stock_records')
          .select('*')
          .eq('founder_id', founderId)
          .eq('business_id', bizId)
      ),
      safeSelect(
        supabaseAdmin
          .from('stock_movements')
          .select('movement_id')
          .eq('founder_id', founderId)
          .eq('business_id', bizId)
          .limit(1)
      ),
      supabaseAdmin.from('inventory').select('*').eq('user_id', founderId),
      supabaseAdmin.from('employees').select('*').eq('founder_id', founderId).eq('business_id', bizId),
      supabaseAdmin.from('salary_payments').select('*').eq('founder_id', founderId).eq('business_id', bizId),
    ]);

    const sharedInputs = {
      sales: salesRes.data || [],
      expenses: expRes.data || [],
      rawMaterials: matRes.data || [],
      rawMaterialPurchases: purRes.data || [],
      productionBatches: batchRes.data || [],
      productRecipes: recipeRes.data || [],
      dailyStockRecords: stockRes.data || [],
      inventory: (invRes.data || []).filter((i) => !i.business_id || i.business_id === bizId),
      employees: empRes.data || [],
      salaryPayments: salRes.data || [],
    };

    const report = computePeriodProfitReport({ fromDate, toDate, ...sharedInputs });

    // Build day-by-day trend series for the selected window (capped to 62 days for chart clarity)
    const dailySeries = [];
    const startObj = new Date(`${fromDate}T00:00:00Z`);
    const endObj = new Date(`${toDate}T00:00:00Z`);
    const spanDays = Math.min(62, Math.max(1, Math.floor((endObj - startObj) / 86400000) + 1));
    for (let i = 0; i < spanDays; i++) {
      const curIso = formatISODate(new Date(startObj.getTime() + i * 86400000));
      const dayReport = computePeriodProfitReport({
        fromDate: curIso,
        toDate: curIso,
        ...sharedInputs,
      });
      dailySeries.push({
        date: curIso,
        label: new Date(`${curIso}T00:00:00Z`).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          timeZone: 'UTC',
        }),
        sales: dayReport.totalSalesRevenue,
        productCosts: dayReport.productCosts,
        expenses: dayReport.totalApplicableExpenses,
        profit: dayReport.estimatedNetProfit,
      });
    }

    // Persist snapshot in daily_profit_summaries for single-day queries when table exists
    let summaryMissing = false;
    if (fromDate === toDate) {
      const upRes = await safeSelect(
        supabaseAdmin.from('daily_profit_summaries').upsert(
          {
            founder_id: founderId,
            business_id: bizId,
            transaction_date: fromDate,
            opening_stock_total: report.openingStockTotal,
            production_total: report.productionUnits,
            direct_sales: report.directSales,
            distributor_sales: report.distributorSales,
            other_sales: report.otherSales,
            total_sales_revenue: report.totalSalesRevenue,
            raw_material_consumption_cost: report.rawMaterialConsumptionCost,
            product_cogs: report.productCosts,
            allocated_staff_cost: report.allocatedStaffCosts,
            travel_expenses: report.travelExpenses,
            other_daily_expenses: report.otherDailyExpenses,
            allocated_periodic_expenses: report.allocatedPeriodicExpenses,
            total_applicable_expenses: report.totalApplicableExpenses,
            estimated_net_profit: report.estimatedNetProfit,
            purchase_cash_outflow: report.purchaseCashOutflow,
            raw_material_inventory_value: report.rawMaterialInventoryValue,
            is_estimated: report.isEstimated,
          },
          { onConflict: 'founder_id,business_id,transaction_date' }
        )
      );
      summaryMissing = Boolean(upRes.missing);
    }

    const missingTables = [];
    if (stockRes.missing) missingTables.push('daily_stock_records');
    if (movRes.missing) missingTables.push('stock_movements');
    if (recipeRes.missing) missingTables.push('product_recipes');
    if (batchRes.missing) missingTables.push('production_batches');
    if (summaryMissing) missingTables.push('daily_profit_summaries');

    return res.json({
      activeBusiness,
      preset,
      timeZone: BUSINESS_TIMEZONE,
      schemaReady: missingTables.length === 0,
      missingTables,
      report,
      dailySeries,
    });
  } catch (err) {
    console.error('[daily/profit GET] error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to calculate profit report.' });
  }
});

export default router;
