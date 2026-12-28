import assert from 'node:assert/strict';
import {
  BUSINESS_TIMEZONE,
  calculateClosingStock,
  calculateRecipeCost,
  computePeriodProfitReport,
  convertQuantity,
  getLocalTodayISO,
} from '../shared/dailyProfitEngine.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('1. Unit conversions handle kg/grams, litres/ml, pieces/dozen cleanly', () => {
  assert.equal(convertQuantity(500, 'grams', 'kg').value, 0.5);
  assert.equal(convertQuantity(2, 'kg', 'grams').value, 2000);
  assert.equal(convertQuantity(250, 'ml', 'litres').value, 0.25);
  assert.equal(convertQuantity(1, 'dozen', 'pieces').value, 12);
  assert.equal(convertQuantity(1, 'kg', 'litres').ok, false);
});

test('2. Recipe cost & production unit cost for Brownie batch (20 pcs = ₹1,000 -> ₹50/unit)', () => {
  const rawMaterialsById = {
    choc: { material_id: 'choc', material_name: 'Chocolate', unit: 'kg', avg_unit_cost: 400 },
    cocoa: { material_id: 'cocoa', material_name: 'Cocoa powder', unit: 'kg', avg_unit_cost: 600 },
    flour: { material_id: 'flour', material_name: 'Flour', unit: 'kg', avg_unit_cost: 60 },
    sugar: { material_id: 'sugar', material_name: 'Sugar', unit: 'kg', avg_unit_cost: 60 },
    butter: { material_id: 'butter', material_name: 'Butter', unit: 'kg', avg_unit_cost: 550 },
    eggs: { material_id: 'eggs', material_name: 'Eggs', unit: 'pieces', avg_unit_cost: 7 },
    pack: { material_id: 'pack', material_name: 'Packaging', unit: 'pieces', avg_unit_cost: 10 },
  };
  const calc = calculateRecipeCost({
    batchSize: 20,
    rawMaterialsById,
    ingredients: [
      { material_id: 'choc', quantity: 1000, unit: 'grams' }, // ₹400
      { material_id: 'cocoa', quantity: 200, unit: 'grams' }, // ₹120
      { material_id: 'flour', quantity: 1, unit: 'kg' },      // ₹60
      { material_id: 'sugar', quantity: 1, unit: 'kg' },      // ₹60
      { material_id: 'butter', quantity: 200, unit: 'grams' }, // ₹110
      { material_id: 'eggs', quantity: 10, unit: 'pieces' },  // ₹70
      { material_id: 'pack', quantity: 18, unit: 'pieces' },  // ₹180
    ],
  });
  assert.equal(calc.totalRecipeCost, 1000);
  assert.equal(calc.unitProductionCost, 50);
  assert.equal(calc.warnings.length, 0);
});

test('3. Morning opening + production - sold - outflows = closing stock', () => {
  const closing = calculateClosingStock({
    openingStock: 50,
    stockAdded: 20,
    quantitySold: 15,
    otherOutflows: 2,
  });
  assert.equal(closing, 53);
});

test('4. Complete daily profit vs monthly report (no bulk double-counting & proper periodic allocation)', () => {
  const shared = {
    sales: [
      // Today (Dec 27): Direct 10 pcs @ ₹80 = ₹800 (cost ₹50/pc = ₹500)
      {
        sale_date: '2026-12-27',
        sale_type: 'direct',
        product_id: 'p-brownie',
        product_name: 'Brownie',
        quantity: 10,
        amount: 800,
        unit_cost: 50,
        total_cost: 500,
      },
      // Today (Dec 27): Distributor 10 pcs @ ₹75 = ₹750 (cost ₹50/pc = ₹500)
      {
        sale_date: '2026-12-27',
        sale_type: 'distributor',
        product_id: 'p-brownie',
        product_name: 'Brownie',
        quantity: 10,
        amount: 750,
        unit_cost: 50,
        total_cost: 500,
      },
      // Earlier day in December (excluded from Today's report!)
      {
        sale_date: '2026-12-10',
        sale_type: 'other',
        product_id: 'p-brownie',
        product_name: 'Brownie',
        quantity: 5,
        amount: 400,
        unit_cost: 50,
        total_cost: 250,
      },
    ],
    expenses: [
      // Bulk raw material purchase ₹2,900 — MUST NOT be double-counted in profit!
      {
        id: 'exp-raw',
        category_slug: 'raw_materials',
        amount: 2900,
        frequency: 'one_time',
        expense_date: '2026-12-27',
        payment_status: 'paid',
      },
      // Daily petrol ₹150
      {
        id: 'exp-petrol',
        category_slug: 'travel',
        amount: 150,
        frequency: 'daily',
        expense_date: '2026-12-27',
        payment_status: 'paid',
      },
      // Monthly salary ₹3,100 -> ₹100/day in Dec (31 days)
      {
        id: 'exp-sal',
        category_slug: 'staff_salary',
        amount: 3100,
        frequency: 'monthly',
        billing_period: '2026-12',
        expense_date: '2026-12-01',
        payment_status: 'paid',
      },
      // Bi-monthly electricity ₹1,220 (Nov-Dec = 61 days) -> ₹20/day
      {
        id: 'exp-elec',
        category_slug: 'utilities',
        amount: 1220,
        frequency: 'bi_monthly',
        expense_date: '2026-12-20',
        payment_status: 'pending',
      },
    ],
    rawMaterials: [
      { material_id: 'choc', available_stock: 4, avg_unit_cost: 400 }, // ₹1,600 inventory value
    ],
    rawMaterialPurchases: [
      { purchase_date: '2026-12-27', total_amount: 2900, payment_status: 'paid' },
    ],
    productionBatches: [
      { transaction_date: '2026-12-27', quantity_produced: 20, total_cost: 1000, unit_cost: 50 },
    ],
    dailyStockRecords: [
      { transaction_date: '2026-12-27', opening_stock: 50 },
    ],
  };

  // TODAY (Dec 27)
  const todayReport = computePeriodProfitReport({
    fromDate: '2026-12-27',
    toDate: '2026-12-27',
    ...shared,
  });
  assert.equal(todayReport.openingStockTotal, 50);
  assert.equal(todayReport.productionUnits, 20);
  assert.equal(todayReport.directSales, 800);
  assert.equal(todayReport.distributorSales, 750);
  assert.equal(todayReport.otherSales, 0); // Dec 10 excluded!
  assert.equal(todayReport.totalSalesRevenue, 1550);
  assert.equal(todayReport.productCosts, 1000);
  assert.equal(todayReport.travelExpenses, 150);
  assert.equal(todayReport.allocatedStaffCosts, 100); // 3100 / 31
  assert.equal(todayReport.allocatedPeriodicExpenses, 20); // 1220 / 61
  assert.equal(todayReport.totalApplicableExpenses, 270);
  assert.equal(todayReport.estimatedNetProfit, 280); // 1550 - 1000 - 270
  assert.equal(todayReport.purchaseCashOutflow, 2900); // Separate cash flow!
  assert.equal(todayReport.rawMaterialInventoryValue, 1600);
  assert.equal(todayReport.rawMaterialConsumptionCost, 1000);

  // THIS MONTH (Dec 1 – Dec 31)
  const monthReport = computePeriodProfitReport({
    fromDate: '2026-12-01',
    toDate: '2026-12-31',
    ...shared,
  });
  assert.equal(monthReport.totalSalesRevenue, 1950); // 800 + 750 + 400
  assert.equal(monthReport.productCosts, 1250);
  assert.equal(monthReport.allocatedStaffCosts, 3100); // Full Dec salary
  assert.equal(monthReport.allocatedPeriodicExpenses, 620); // 31/61 of 1220
  assert.equal(monthReport.travelExpenses, 150);
  assert.equal(monthReport.totalApplicableExpenses, 3870);
});

test('5. Missing recipe/batch/inventory cost flags Cost Data Incomplete (never assumes ₹0 silently)', () => {
  const r = computePeriodProfitReport({
    fromDate: '2026-12-28',
    toDate: '2026-12-28',
    sales: [
      {
        sale_date: '2026-12-28',
        sale_type: 'distributor',
        product_name: 'Brownie',
        quantity: 20,
        amount: 11000,
      },
    ],
  });
  assert.equal(r.hasIncompleteCostData, true);
  assert.equal(r.costDataComplete, false);
  assert.equal(r.missingCostSalesCount, 1);
  assert.equal(r.missingCostUnits, 20);
  assert.deepEqual(r.missingCostProducts, ['Brownie']);
  assert.equal(r.isEstimated, true);
});

test('6. Recipe cost resolves from updated raw materials & historical batch preserves past cost', () => {
  const r = computePeriodProfitReport({
    fromDate: '2026-12-20',
    toDate: '2026-12-28',
    rawMaterials: [
      { material_id: 'choc', material_name: 'Chocolate', unit: 'kg', avg_unit_cost: 600 },
    ],
    productRecipes: [
      {
        product_id: 'p-cupcake',
        product_name: 'Cupcake',
        batch_size: 10,
        unit_production_cost: 30,
        ingredients: [{ material_id: 'choc', quantity: 500, unit: 'grams' }], // 0.5kg * 600 = 300 / 10 = ₹30/unit
      },
    ],
    productionBatches: [
      { product_id: 'p-brownie', product_name: 'Brownie', transaction_date: '2026-12-20', unit_cost: 50, quantity_produced: 20, total_cost: 1000 },
      { product_id: 'p-brownie', product_name: 'Brownie', transaction_date: '2026-12-27', unit_cost: 65, quantity_produced: 20, total_cost: 1300 },
    ],
    sales: [
      // Historical sale on Dec 21 uses Dec 20 batch (₹50), NOT Dec 27 batch (₹65)
      { sale_date: '2026-12-21', product_id: 'p-brownie', product_name: 'Brownie', quantity: 10, amount: 800 },
      // Cupcake sale with no batch falls back to live recipe cost (₹30)
      { sale_date: '2026-12-28', product_id: 'p-cupcake', product_name: 'Cupcake', quantity: 5, amount: 300 },
    ],
  });
  assert.equal(r.productCosts, 650); // 10*50 + 5*30
  assert.equal(r.costDataComplete, true);
  assert.equal(r.hasIncompleteCostData, false);
});

test('7. Business timezone helper uses Asia/Kolkata (UTC+5:30) correctly', () => {
  assert.equal(BUSINESS_TIMEZONE, 'Asia/Kolkata');
  // 2026-12-27 20:00:00 UTC is 2026-12-28 01:30:00 IST
  const istDate = getLocalTodayISO('Asia/Kolkata', new Date('2026-12-27T20:00:00Z'));
  assert.equal(istDate, '2026-12-28');
});

console.log(`\nAll ${passed}/7 Daily Business Tracking & Profit Engine tests PASSED.`);
