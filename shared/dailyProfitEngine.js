// Shared Daily Business Tracking, Unit Costing & Accurate Profit Engine
// Pure JS (no browser/Node-only APIs) — reused by Express backend and React frontend.

export const UNIT_GROUPS = {
  mass: {
    g: 1,
    gram: 1,
    grams: 1,
    kg: 1000,
    kilogram: 1000,
    kilograms: 1000,
  },
  volume: {
    ml: 1,
    millilitre: 1,
    millilitres: 1,
    milliliter: 1,
    milliliters: 1,
    l: 1000,
    litre: 1000,
    litres: 1000,
    liter: 1000,
    liters: 1000,
  },
  count: {
    packet: 1,
    packets: 1,
    pack: 1,
    packs: 1,
    piece: 1,
    pieces: 1,
    pcs: 1,
    pc: 1,
    box: 1,
    boxes: 1,
    unit: 1,
    units: 1,
    dozen: 12,
  },
};

export function normalizeUnit(unit) {
  return String(unit || 'pieces').trim().toLowerCase();
}

export function getUnitFamily(unit) {
  const u = normalizeUnit(unit);
  if (Object.prototype.hasOwnProperty.call(UNIT_GROUPS.mass, u)) return 'mass';
  if (Object.prototype.hasOwnProperty.call(UNIT_GROUPS.volume, u)) return 'volume';
  if (Object.prototype.hasOwnProperty.call(UNIT_GROUPS.count, u)) return 'count';
  return 'other';
}

/**
 * Converts quantity from `fromUnit` to `toUnit`.
 * Returns { ok, value, factor, reason }.
 */
export function convertQuantity(quantity, fromUnit, toUnit) {
  const qty = Number(quantity);
  if (!Number.isFinite(qty)) return { ok: false, value: 0, factor: 1, reason: 'invalid_quantity' };

  const f = normalizeUnit(fromUnit);
  const t = normalizeUnit(toUnit);
  if (f === t) return { ok: true, value: qty, factor: 1, reason: null };

  const fFam = getUnitFamily(f);
  const tFam = getUnitFamily(t);
  if (fFam !== tFam || fFam === 'other') {
    return {
      ok: false,
      value: qty,
      factor: 1,
      reason: `Cannot convert "${fromUnit}" to "${toUnit}"`,
    };
  }

  const table = UNIT_GROUPS[fFam];
  const factor = table[f] / table[t];
  return { ok: true, value: qty * factor, factor, reason: null };
}

/**
 * Computes cost of an ingredient used in a recipe given the raw material's unit & avg_unit_cost.
 */
export function computeIngredientCost({ quantity, recipeUnit, materialUnit, materialAvgUnitCost }) {
  const unitCost = Math.max(0, Number(materialAvgUnitCost) || 0);
  const conv = convertQuantity(quantity, recipeUnit, materialUnit);
  const qtyInMaterialUnit = conv.ok ? conv.value : Math.max(0, Number(quantity) || 0);
  const totalCost = roundCurrency(qtyInMaterialUnit * unitCost);
  return {
    qtyInMaterialUnit: roundQty(qtyInMaterialUnit),
    totalCost,
    unitCostInMaterialUnit: unitCost,
    converted: conv.ok,
    conversionWarning: conv.ok ? null : conv.reason,
  };
}

/**
 * Calculates total recipe cost and per-unit production cost.
 */
export function calculateRecipeCost({ ingredients = [], batchSize = 1, rawMaterialsById = {} }) {
  const safeBatch = Math.max(1, Number(batchSize) || 1);
  let totalRecipeCost = 0;
  const warnings = [];

  const breakdown = ingredients.map((ing) => {
    const mat =
      rawMaterialsById[ing.material_id] ||
      rawMaterialsById[ing.materialId] ||
      null;
    const matUnit = mat?.unit || ing.material_unit || ing.unit || 'kg';
    const matAvgCost = Number(mat?.avg_unit_cost ?? ing.unit_cost ?? 0) || 0;
    const matName = mat?.material_name || ing.material_name || ing.materialName || 'Material';
    const qty = Math.max(0, Number(ing.quantity) || 0);
    const recUnit = ing.unit || matUnit;

    const costInfo = computeIngredientCost({
      quantity: qty,
      recipeUnit: recUnit,
      materialUnit: matUnit,
      materialAvgUnitCost: matAvgCost,
    });

    if (costInfo.conversionWarning) {
      warnings.push(`${matName}: ${costInfo.conversionWarning}`);
    }
    totalRecipeCost += costInfo.totalCost;

    return {
      material_id: mat?.material_id || ing.material_id || ing.materialId || null,
      material_name: matName,
      quantity: qty,
      unit: recUnit,
      material_unit: matUnit,
      qty_in_material_unit: costInfo.qtyInMaterialUnit,
      unit_cost: costInfo.unitCostInMaterialUnit,
      total_cost: costInfo.totalCost,
      conversion_warning: costInfo.conversionWarning,
    };
  });

  const roundedTotal = roundCurrency(totalRecipeCost);
  const unitProductionCost = roundCurrency(roundedTotal / safeBatch);

  return {
    batchSize: safeBatch,
    breakdown,
    totalRecipeCost: roundedTotal,
    unitProductionCost,
    warnings,
  };
}

/**
 * Daily Closing Stock formula:
 * Opening Stock + Stock Added - Quantity Sold - Other Stock Outflows = Closing Stock
 */
export function calculateClosingStock({
  openingStock = 0,
  stockAdded = 0,
  quantitySold = 0,
  otherOutflows = 0,
}) {
  return (
    Math.max(0, Number(openingStock) || 0) +
    Math.max(0, Number(stockAdded) || 0) -
    Math.max(0, Number(quantitySold) || 0) -
    Math.max(0, Number(otherOutflows) || 0)
  );
}

// --- Date helpers (YYYY-MM-DD, timezone-safe UTC calendar math) ---

export const BUSINESS_TIMEZONE = 'Asia/Kolkata';

export function getLocalTodayISO(timeZone = BUSINESS_TIMEZONE, referenceDate = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(referenceDate);
    const map = {};
    for (const p of parts) map[p.type] = p.value;
    if (map.year && map.month && map.day) {
      return `${map.year}-${map.month}-${map.day}`;
    }
  } catch {
    // Fallback below if Intl timeZone is unavailable
  }
  return referenceDate.toISOString().slice(0, 10);
}

export function roundCurrency(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function roundQty(n) {
  return Math.round((Number(n) || 0) * 1000) / 1000;
}

export function parseISODate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

export function formatISODate(date) {
  return date.toISOString().slice(0, 10);
}

export function daysInMonth(year, monthIndex0) {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

export function countInclusiveDays(startISO, endISO) {
  const s = parseISODate(startISO);
  const e = parseISODate(endISO);
  if (!s || !e || e < s) return 0;
  return Math.floor((e.getTime() - s.getTime()) / 86400000) + 1;
}

export function overlapDays(aStart, aEnd, bStart, bEnd) {
  const start = aStart > bStart ? aStart : bStart;
  const end = aEnd < bEnd ? aEnd : bEnd;
  if (end < start) return 0;
  return countInclusiveDays(start, end);
}

export function getExpenseAllocationWindow(expense) {
  const freq = String(expense.frequency || 'one_time').toLowerCase();
  const baseISO = String(expense.expense_date || expense.date || '').slice(0, 10);
  const base = parseISODate(baseISO);
  if (!base) return null;

  // Explicit custom period dates if stored
  if (expense.period_start && expense.period_end) {
    const days = countInclusiveDays(expense.period_start, expense.period_end);
    if (days > 0) return { start: expense.period_start, end: expense.period_end, days };
  }

  const y = base.getUTCFullYear();
  const m = base.getUTCMonth();

  if (freq === 'daily' || freq === 'one_time') {
    return { start: baseISO, end: baseISO, days: 1 };
  }
  if (freq === 'weekly') {
    const end = new Date(base.getTime() + 6 * 86400000);
    return { start: baseISO, end: formatISODate(end), days: 7 };
  }
  if (freq === 'monthly') {
    // Parse billing_period YYYY-MM if present
    const bp = /^(\d{4})-(\d{2})$/.exec(String(expense.billing_period || '').trim());
    const py = bp ? Number(bp[1]) : y;
    const pm = bp ? Number(bp[2]) - 1 : m;
    const total = daysInMonth(py, pm);
    const start = formatISODate(new Date(Date.UTC(py, pm, 1)));
    const end = formatISODate(new Date(Date.UTC(py, pm, total)));
    return { start, end, days: total };
  }
  if (freq === 'bi_monthly') {
    // 2 calendar months ending at expense month (or starting at billing month)
    const startMonth = m - 1 >= 0 ? m - 1 : 11;
    const startYear = m - 1 >= 0 ? y : y - 1;
    const start = formatISODate(new Date(Date.UTC(startYear, startMonth, 1)));
    const end = formatISODate(new Date(Date.UTC(y, m, daysInMonth(y, m))));
    const days = countInclusiveDays(start, end);
    return { start, end, days };
  }
  if (freq === 'quarterly') {
    const qStart = Math.floor(m / 3) * 3;
    const start = formatISODate(new Date(Date.UTC(y, qStart, 1)));
    const endMonth = qStart + 2;
    const end = formatISODate(new Date(Date.UTC(y, endMonth, daysInMonth(y, endMonth))));
    return { start, end, days: countInclusiveDays(start, end) };
  }
  if (freq === 'yearly') {
    const start = `${y}-01-01`;
    const end = `${y}-12-31`;
    return { start, end, days: countInclusiveDays(start, end) };
  }
  if (freq === 'custom') {
    const days = Math.max(1, Number(expense.custom_period_days) || 30);
    const end = new Date(base.getTime() + (days - 1) * 86400000);
    return { start: baseISO, end: formatISODate(end), days };
  }
  return { start: baseISO, end: baseISO, days: 1 };
}

function classifyExpenseSlug(e) {
  const slug = String(e.category_slug || '').toLowerCase();
  if (slug) return slug;
  const cat = String(e.category || '').toLowerCase();
  if (/raw|material|ingredient/.test(cat)) return 'raw_materials';
  if (/staff|salary|wage|payroll/.test(cat)) return 'staff_salary';
  if (/travel|delivery|petrol|fuel|transport/.test(cat)) return 'travel';
  if (/utilit|electric|water|internet|gas|phone|rent|bill/.test(cat)) return 'utilities';
  return 'other';
}

/**
 * Computes accurate accounting profit vs cash flow for [fromDate, toDate].
 * Strictly avoids double-counting bulk raw material purchases AND allocates
 * periodic expenses across their billing window instead of dumping them on 1 day.
 */
export function computePeriodProfitReport({
  fromDate,
  toDate,
  sales = [],
  expenses = [],
  rawMaterials = [],
  rawMaterialPurchases = [],
  productionBatches = [],
  productRecipes = [],
  dailyStockRecords = [],
  inventory = [],
  employees = [],
  salaryPayments = [],
}) {
  const rangeStart = String(fromDate || '').slice(0, 10);
  const rangeEnd = String(toDate || rangeStart).slice(0, 10);

  // 1. Sales breakdown (strictly within [rangeStart, rangeEnd])
  let directSales = 0;
  let distributorSales = 0;
  let otherSales = 0;
  let totalOrders = 0;
  let productCosts = 0;
  let knownCostSalesCount = 0;
  let missingCostSalesCount = 0;
  let missingCostUnits = 0;
  const missingCostProductSet = new Set();
  let hasEstimatedProductCosts = false;

  // Index raw materials for live recipe cost computation
  const rawMaterialsById = {};
  for (const m of rawMaterials) {
    if (m.material_id) rawMaterialsById[m.material_id] = m;
  }

  // Build recipe-based unit cost lookup (using latest raw material purchase unit costs)
  const recipeCostByProduct = {};
  for (const rec of productRecipes) {
    const ings = Array.isArray(rec.ingredients) ? rec.ingredients : [];
    let unitCost = Number(rec.unit_production_cost) || 0;
    if (ings.length > 0 && Object.keys(rawMaterialsById).length > 0) {
      const calc = calculateRecipeCost({
        ingredients: ings,
        batchSize: rec.batch_size || 1,
        rawMaterialsById,
      });
      if (calc.unitProductionCost > 0) unitCost = calc.unitProductionCost;
    }
    if (unitCost > 0) {
      if (rec.product_id) recipeCostByProduct[String(rec.product_id)] = unitCost;
      if (rec.product_name) {
        recipeCostByProduct[String(rec.product_name).trim().toLowerCase()] = unitCost;
      }
    }
  }

  // Historical production batches sorted ascending by date for accurate historical lookup
  const sortedBatches = [...productionBatches]
    .filter((b) => Number(b.unit_cost) > 0)
    .sort((a, b) => String(a.transaction_date || '').localeCompare(String(b.transaction_date || '')));

  function findBatchUnitCost(productId, nameKey, saleDate) {
    let bestOnOrBefore = null;
    let latestAny = null;
    for (const b of sortedBatches) {
      const idMatch = productId && b.product_id && String(b.product_id) === String(productId);
      const nameMatch =
        nameKey && b.product_name && String(b.product_name).trim().toLowerCase() === nameKey;
      if (!idMatch && !nameMatch) continue;
      latestAny = Number(b.unit_cost);
      const bDate = String(b.transaction_date || '').slice(0, 10);
      if (!saleDate || !bDate || bDate <= saleDate) {
        bestOnOrBefore = Number(b.unit_cost);
      }
    }
    return bestOnOrBefore ?? latestAny ?? null;
  }

  const invCostByProduct = {};
  for (const item of inventory) {
    const cost = Number(item.production_unit_cost ?? item.cost_price ?? 0);
    if (cost > 0) {
      if (item.id) invCostByProduct[String(item.id)] = cost;
      if (item.product_name) {
        invCostByProduct[String(item.product_name).trim().toLowerCase()] = cost;
      }
    }
  }

  const periodSales = sales.filter((s) => {
    const d = String(s.sale_date || s.date || '').slice(0, 10);
    return d >= rangeStart && d <= rangeEnd;
  });

  for (const s of periodSales) {
    const amt = Number(s.amount ?? s.total ?? 0) || 0;
    const qty = Math.max(0, Number(s.quantity) || 0);
    const saleDate = String(s.sale_date || s.date || '').slice(0, 10);
    const sType = String(s.sale_type || s.saleType || 'direct').toLowerCase();
    if (sType === 'distributor') distributorSales += amt;
    else if (sType === 'other') otherSales += amt;
    else directSales += amt;
    totalOrders += 1;

    // Product Cost (COGS) priority:
    // 1. Sale's historical total_cost / unit_cost snapshot
    // 2. Historical production_batches.unit_cost on or before saleDate
    // 3. Product recipe calculated with latest raw_materials avg_unit_cost
    // 4. Inventory production_unit_cost / cost_price
    // 5. Never assume ₹0 — mark as Cost Data Incomplete
    const rawProductName = String(s.product_name || s.productName || '').trim();
    const nameKey = rawProductName.toLowerCase();
    const saleTotalCost = Number(s.total_cost);
    const saleUnitCost = Number(s.unit_cost);

    if (Number.isFinite(saleTotalCost) && saleTotalCost > 0) {
      productCosts += saleTotalCost;
      knownCostSalesCount += 1;
    } else if (Number.isFinite(saleUnitCost) && saleUnitCost > 0) {
      productCosts += saleUnitCost * qty;
      knownCostSalesCount += 1;
    } else {
      const batchUnit = findBatchUnitCost(s.product_id, nameKey, saleDate);
      const recipeUnit =
        (s.product_id && recipeCostByProduct[String(s.product_id)]) ||
        (nameKey && recipeCostByProduct[nameKey]) ||
        null;
      const invUnit =
        (s.product_id && invCostByProduct[String(s.product_id)]) ||
        (nameKey && invCostByProduct[nameKey]) ||
        null;

      if (batchUnit && batchUnit > 0) {
        productCosts += batchUnit * qty;
        knownCostSalesCount += 1;
        hasEstimatedProductCosts = true;
      } else if (recipeUnit && recipeUnit > 0) {
        productCosts += recipeUnit * qty;
        knownCostSalesCount += 1;
        hasEstimatedProductCosts = true;
      } else if (invUnit && invUnit > 0) {
        productCosts += invUnit * qty;
        knownCostSalesCount += 1;
        hasEstimatedProductCosts = true;
      } else {
        missingCostSalesCount += 1;
        missingCostUnits += qty;
        if (rawProductName) missingCostProductSet.add(rawProductName);
        hasEstimatedProductCosts = true;
      }
    }
  }

  const hasIncompleteCostData = missingCostSalesCount > 0;
  const costDataComplete = !hasIncompleteCostData;
  const missingCostProducts = Array.from(missingCostProductSet);

  const totalSalesRevenue = roundCurrency(directSales + distributorSales + otherSales);

  // 2. Raw Material Inventory Value & Bulk Purchase Cash Outflow (strictly separate from COGS!)
  const rawMaterialInventoryValue = roundCurrency(
    rawMaterials.reduce(
      (sum, m) => sum + Math.max(0, Number(m.available_stock) || 0) * Math.max(0, Number(m.avg_unit_cost) || 0),
      0
    )
  );

  const periodPurchases = rawMaterialPurchases.filter((p) => {
    const d = String(p.purchase_date || '').slice(0, 10);
    return d >= rangeStart && d <= rangeEnd;
  });
  const purchaseCashOutflow = roundCurrency(
    periodPurchases
      .filter((p) => p.payment_status !== 'pending')
      .reduce((sum, p) => sum + (Number(p.total_amount) || 0), 0)
  );

  // 3. Production & Raw Material Consumption Cost in [rangeStart, rangeEnd]
  const periodBatches = productionBatches.filter((b) => {
    const d = String(b.transaction_date || '').slice(0, 10);
    return d >= rangeStart && d <= rangeEnd;
  });
  const productionUnits = periodBatches.reduce(
    (sum, b) => sum + (Number(b.quantity_produced) || 0),
    0
  );
  const rawMaterialConsumptionCost = roundCurrency(
    periodBatches.reduce((sum, b) => sum + (Number(b.total_cost) || 0), 0)
  );

  // 4. Opening stock total for the range's start date
  const openingStockTotal = dailyStockRecords
    .filter((r) => String(r.transaction_date || '').slice(0, 10) === rangeStart)
    .reduce((sum, r) => sum + (Number(r.opening_stock) || 0), 0);

  // 5. Operating Expenses — properly allocated across billing period (raw_materials EXCLUDED to avoid double-counting!)
  let allocatedStaffCosts = 0;
  let travelExpenses = 0;
  let otherDailyExpenses = 0;
  let allocatedPeriodicExpenses = 0;
  let actualCashOperatingExpenses = 0;
  let hasAllocatedPeriodicEstimates = false;
  const allocatedBreakdown = [];

  for (const e of expenses) {
    const slug = classifyExpenseSlug(e);
    const amt = Math.max(0, Number(e.amount) || 0);
    const expDate = String(e.expense_date || e.date || '').slice(0, 10);

    // Raw material bulk purchases are cash outflow / inventory, NOT directly added on top of COGS!
    if (slug === 'raw_materials') {
      continue;
    }

    if (expDate >= rangeStart && expDate <= rangeEnd && e.payment_status !== 'pending') {
      actualCashOperatingExpenses += amt;
    }

    const window = getExpenseAllocationWindow(e);
    if (!window || window.days <= 0) continue;

    const oDays = overlapDays(rangeStart, rangeEnd, window.start, window.end);
    if (oDays <= 0) continue;

    const allocated = roundCurrency((amt / window.days) * oDays);
    const isPartialAllocation = oDays < window.days;
    if (isPartialAllocation) hasAllocatedPeriodicEstimates = true;

    if (slug === 'staff_salary') {
      allocatedStaffCosts += allocated;
    } else if (slug === 'travel') {
      travelExpenses += allocated;
    } else if (e.frequency === 'daily' || e.frequency === 'one_time') {
      otherDailyExpenses += allocated;
    } else {
      allocatedPeriodicExpenses += allocated;
    }

    allocatedBreakdown.push({
      id: e.id || e.expense_id,
      category: e.category || slug,
      category_slug: slug,
      description: e.description || '',
      frequency: e.frequency || 'one_time',
      billing_period: e.billing_period || `${window.start} to ${window.end}`,
      original_amount: amt,
      allocated_amount: allocated,
      overlap_days: oDays,
      period_days: window.days,
      is_allocated: isPartialAllocation,
    });
  }

  // Optional: If an active monthly employee has NO recorded salary_payment for a month in the range,
  // include a clearly marked daily payroll allocation estimate so Daily Profit stays realistic.
  const activeEmployees = employees.filter((emp) => emp.is_active !== false);
  const startMonth = rangeStart.slice(0, 7);
  if (activeEmployees.length > 0 && startMonth === rangeEnd.slice(0, 7)) {
    const [yy, mm] = startMonth.split('-').map(Number);
    const dim = daysInMonth(yy, mm - 1);
    const periodDays = countInclusiveDays(rangeStart, rangeEnd);
    for (const emp of activeEmployees) {
      const hasPaidOrRecorded = salaryPayments.some(
        (sp) => sp.employee_id === emp.employee_id && sp.billing_period === startMonth
      );
      if (!hasPaidOrRecorded && emp.salary_frequency === 'monthly') {
        const monthlyAmt = Number(emp.total_salary) || (Number(emp.employee_count || 1) * Number(emp.salary_per_employee || 0));
        if (monthlyAmt > 0) {
          const est = roundCurrency((monthlyAmt / dim) * periodDays);
          allocatedStaffCosts += est;
          hasAllocatedPeriodicEstimates = true;
          allocatedBreakdown.push({
            id: `est-emp-${emp.employee_id}`,
            category: 'Staff Salary (Estimated)',
            category_slug: 'staff_salary',
            description: `${emp.employee_name} — ${emp.job_role} (estimated accrual)`,
            frequency: 'monthly',
            billing_period: startMonth,
            original_amount: monthlyAmt,
            allocated_amount: est,
            overlap_days: periodDays,
            period_days: dim,
            is_allocated: true,
            is_estimated_accrual: true,
          });
        }
      }
    }
  }

  const totalApplicableExpenses = roundCurrency(
    allocatedStaffCosts + travelExpenses + otherDailyExpenses + allocatedPeriodicExpenses
  );
  const roundedProductCosts = roundCurrency(productCosts);
  const estimatedNetProfit = roundCurrency(
    totalSalesRevenue - roundedProductCosts - totalApplicableExpenses
  );

  // Cash flow summary (separate from accounting profit!)
  const totalCashOutflow = roundCurrency(purchaseCashOutflow + actualCashOperatingExpenses);
  const netCashFlow = roundCurrency(totalSalesRevenue - totalCashOutflow);

  const isEstimated =
    hasEstimatedProductCosts || hasAllocatedPeriodicEstimates || periodSales.length === 0;

  return {
    fromDate: rangeStart,
    toDate: rangeEnd,
    openingStockTotal,
    productionUnits,
    directSales: roundCurrency(directSales),
    distributorSales: roundCurrency(distributorSales),
    otherSales: roundCurrency(otherSales),
    totalSalesRevenue,
    totalOrders,
    rawMaterialConsumptionCost,
    productCosts: roundedProductCosts,
    allocatedStaffCosts: roundCurrency(allocatedStaffCosts),
    travelExpenses: roundCurrency(travelExpenses),
    otherDailyExpenses: roundCurrency(otherDailyExpenses),
    allocatedPeriodicExpenses: roundCurrency(allocatedPeriodicExpenses),
    totalApplicableExpenses,
    estimatedNetProfit,
    profitMarginPercent:
      totalSalesRevenue > 0
        ? roundCurrency((estimatedNetProfit / totalSalesRevenue) * 100)
        : 0,
    // Separate Cash Flow & Inventory metrics (zero double-counting)
    purchaseCashOutflow,
    rawMaterialInventoryValue,
    actualCashOperatingExpenses: roundCurrency(actualCashOperatingExpenses),
    totalCashOutflow,
    netCashFlow,
    // Transparency flags
    isEstimated,
    hasEstimatedProductCosts,
    hasAllocatedPeriodicEstimates,
    costDataComplete,
    hasIncompleteCostData,
    knownCostSalesCount,
    missingCostSalesCount,
    missingCostUnits: roundQty(missingCostUnits),
    missingCostProducts,
    allocatedBreakdown,
  };
}
