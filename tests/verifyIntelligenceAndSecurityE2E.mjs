import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const TEST_PORT = 5062;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}/api`;
const DB_PATH = path.resolve(process.cwd(), 'backend', 'data', 'udyora_db.json');
const DB_BACKUP = `${DB_PATH}.bak-inteltest`;

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name} -> ${err.message}`);
    throw err;
  }
}

async function api(route, { method = 'GET', token = '', body } = {}) {
  const res = await fetch(`${BASE_URL}${route}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await res.json().catch(() => ({}));
  return { status: res.status, payload };
}

function waitForServerReady(proc, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`${BASE_URL}/health`);
        if (res.ok) {
          clearInterval(timer);
          resolve();
        }
      } catch {
        if (Date.now() - start > timeoutMs) {
          clearInterval(timer);
          reject(new Error('Backend server timed out before becoming healthy.'));
        }
      }
    }, 150);
    proc.on('exit', (code) => {
      clearInterval(timer);
      reject(new Error(`Backend exited early with code ${code}`));
    });
  });
}

let hadExistingDb = false;
if (fs.existsSync(DB_PATH)) {
  hadExistingDb = true;
  fs.copyFileSync(DB_PATH, DB_BACKUP);
}

const serverProc = spawn(process.execPath, ['backend/server.js'], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    PORT: String(TEST_PORT),
    SUPABASE_URL: '',
    SUPABASE_SECRET_KEY: '',
    GEMINI_API_KEY: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

try {
  await waitForServerReady(serverProc);
  const suffix = Date.now().toString().slice(-6);

  let foodFounderToken = '';
  let itFounderToken = '';
  let mentorToken = '';
  let adminToken = '';
  let foodMentorId = '';
  let foodBiz1Id = '';
  let foodBiz2Id = '';
  let savedPlanId = '';
  let dismissedKey = '';

  const isoDaysAgo = (n) => {
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString().slice(0, 10);
  };

  await test('1. Health check OK & public registration blocks self-assigned admin role', async () => {
    const health = await api('/health');
    assert.equal(health.status, 200);
    assert.equal(health.payload.ok, true);

    const attempt = await api('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Sneaky User',
        email: `sneaky.${suffix}@example.com`,
        mobile: `91${suffix}01`.slice(0, 10),
        password: 'password123',
        role: 'admin',
      },
    });
    assert.equal(attempt.status, 201);
    assert.equal(attempt.payload.user?.role, 'founder', 'Public register MUST NOT create admin accounts');
  });

  await test('2. Unauthenticated access & non-founder roles rejected on intelligence & business-plans', async () => {
    assert.equal((await api('/intelligence/context')).status, 401);
    assert.equal((await api('/intelligence/insights')).status, 401);
    assert.equal((await api('/business-plans')).status, 401);

    const mReg = await api('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Ananya Food Mentor',
        email: `ananya.mentor.${suffix}@example.com`,
        mobile: `92${suffix}02`.slice(0, 10),
        password: 'password123',
        role: 'mentor',
        state: 'Tamil Nadu',
        city: 'Chennai',
        details: {
          businessDomain: 'food_beverages',
          expertise: 'FSSAI & Packaged Foods',
          languages: ['English', 'Tamil'],
        },
      },
    });
    assert.equal(mReg.status, 201);
    mentorToken = mReg.payload.session.access_token;
    foodMentorId = mReg.payload.roleDetails.id;

    // Mentor blocked from founder intelligence and business plans
    assert.equal((await api('/intelligence/context', { token: mentorToken })).status, 403);
    assert.equal((await api('/business-plans', { token: mentorToken })).status, 403);
  });

  await test('3. Register Food founder & IT founder and verify strict domain separation in schemes & compliance', async () => {
    const fFood = await api('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Kavitha Food',
        email: `kavitha.food.${suffix}@example.com`,
        mobile: `93${suffix}03`.slice(0, 10),
        password: 'password123',
        role: 'founder',
        state: 'Tamil Nadu',
        city: 'Erode',
        preferredLanguage: 'ta',
        details: {
          businessName: 'Kaveri Millet Snacks',
          businessDomain: 'food_beverages',
          businessSubdomain: 'Packaged Foods & Snacks',
        },
      },
    });
    assert.equal(fFood.status, 201);
    foodFounderToken = fFood.payload.session.access_token;

    const fIt = await api('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Arjun SaaS',
        email: `arjun.saas.${suffix}@example.com`,
        mobile: `94${suffix}04`.slice(0, 10),
        password: 'password123',
        role: 'founder',
        state: 'Karnataka',
        city: 'Bengaluru',
        details: {
          businessName: 'CloudPulse Analytics',
          businessDomain: 'it_software',
          businessSubdomain: 'SaaS Product',
        },
      },
    });
    assert.equal(fIt.status, 201);
    itFounderToken = fIt.payload.session.access_token;

    // Food founder gets FSSAI in matched schemes; IT founder does NOT get FSSAI!
    const foodIntel = await api('/intelligence/context', { token: foodFounderToken });
    assert.equal(foodIntel.status, 200);
    assert.ok(
      foodIntel.payload.matches.schemes.some((s) => s.id === 'fssai'),
      'Food founder must match FSSAI scheme'
    );

    const itIntel = await api('/intelligence/context', { token: itFounderToken });
    assert.equal(itIntel.status, 200);
    assert.ok(
      !itIntel.payload.matches.schemes.some((s) => s.id === 'fssai'),
      'IT/Software founder MUST NOT match FSSAI scheme'
    );
    assert.ok(
      !itIntel.payload.matches.schemes.some((s) => s.id === 'needs' || s.id === 'uyegp'),
      'Karnataka founder MUST NOT be pushed Tamil Nadu state-only schemes'
    );
  });

  await test('4. Approved-only mentor matching & privacy protection', async () => {
    // Pending mentor must NOT appear in founder matches
    const beforeApproval = await api('/intelligence/matches', { token: foodFounderToken });
    assert.equal(beforeApproval.status, 200);
    assert.ok(
      !beforeApproval.payload.matches.mentors.some((m) => m.id === foodMentorId),
      'Pending mentor must not appear in founder recommendations'
    );

    // Log in seeded admin & approve mentor
    const adminLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'kaviya.admin@udyora.example', password: 'admin123' },
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.payload.session.access_token;

    const mentorsList = await api('/admin/mentors', { token: adminToken });
    const targetMentor = (mentorsList.payload.mentors || []).find((m) => m.mentorProfileId === foodMentorId);
    assert.ok(targetMentor, 'Admin must see newly registered pending mentor');

    const approveRes = await api(`/admin/mentors/${targetMentor.userId}/approve`, {
      method: 'POST',
      token: adminToken,
    });
    assert.equal(approveRes.status, 200);

    // Now approved Food mentor appears for Food founder, NOT for IT founder, with ZERO email/phone leak
    const afterApproval = await api('/intelligence/matches', { token: foodFounderToken });
    const matched = afterApproval.payload.matches.mentors.find((m) => m.id === foodMentorId);
    assert.ok(matched, 'Approved Food mentor must appear in Food founder matches');
    assert.equal(matched.email, undefined, 'Match summary must not leak mentor email');
    assert.equal(matched.phone, undefined, 'Match summary must not leak mentor phone');

    const itAfter = await api('/intelligence/matches', { token: itFounderToken });
    assert.ok(
      !itAfter.payload.matches.mentors.some((m) => m.id === foodMentorId),
      'Food mentor must NOT match IT founder'
    );
  });

  await test('5. Deterministic insights: low stock, expense spike, negative profit & cross-business isolation', async () => {
    // Confirm Business 1
    const c1 = await api('/businesses/confirm', {
      method: 'POST',
      token: foodFounderToken,
      body: {
        businessName: 'Kaveri Millet Snacks',
        category: 'Food & Beverages',
        description: 'Millet snacks unit',
        estimatedInvestment: 75000,
      },
    });
    assert.equal(c1.status, 201);
    foodBiz1Id = c1.payload.business.business_id;

    // Add low-stock product (qty 2 <= threshold 5)
    const invRes = await api('/founder/inventory', {
      method: 'POST',
      token: foodFounderToken,
      body: { productName: 'Ragi Murukku 250g', quantity: 2, price: 80, lowStockThreshold: 5 },
    });
    assert.equal(invRes.status, 201);

    // Add prior-30d expense (₹1000) and recent expense (₹2000 -> +100% spike)
    const e1 = await api('/founder/expenses', {
      method: 'POST',
      token: foodFounderToken,
      body: { category: 'Raw Materials', amount: 1000, description: 'Prev batch', expenseDate: isoDaysAgo(40) },
    });
    assert.equal(e1.status, 201, `Expense 1 failed: ${JSON.stringify(e1.payload)}`);
    assert.equal(e1.payload.expense?.business_id, foodBiz1Id, 'Expense 1 must link to active business');
    const e2 = await api('/founder/expenses', {
      method: 'POST',
      token: foodFounderToken,
      body: { category: 'Raw Materials', amount: 2000, description: 'Recent batch', expenseDate: isoDaysAgo(3) },
    });
    assert.equal(e2.status, 201, `Expense 2 failed: ${JSON.stringify(e2.payload)}`);

    // Add sale ₹1500 -> netProfit = 1500 - 3000 = -1500
    await api('/founder/sales', {
      method: 'POST',
      token: foodFounderToken,
      body: { productName: 'Ragi Murukku 250g', quantity: 10, sellingPrice: 150, amount: 1500, saleDate: isoDaysAgo(2) },
    });

    const dash1 = await api('/founder/dashboard', { token: foodFounderToken });
    assert.equal(dash1.payload.summary.totalSales, 1500);
    assert.equal(dash1.payload.summary.totalExpenses, 3000);
    assert.equal(dash1.payload.summary.netProfit, -1500);

    const insightsRes = await api('/intelligence/insights', { token: foodFounderToken });
    assert.equal(insightsRes.status, 200);
    assert.equal(insightsRes.payload.financials.totalSales, 1500);
    assert.equal(insightsRes.payload.financials.totalExpenses, 3000);
    assert.equal(insightsRes.payload.financials.netProfit, -1500);
    assert.equal(insightsRes.payload.financials.expenseSpikePercent, 100);
    assert.ok(insightsRes.payload.insights.some((i) => i.module === 'inventory'));
    assert.ok(insightsRes.payload.insights.some((i) => i.module === 'expenses'));
    assert.ok(insightsRes.payload.insights.some((i) => i.module === 'profit'));

    // Dismiss one insight -> must not repeat for Food founder
    dismissedKey = insightsRes.payload.insights[0].key;
    const disRes = await api(`/intelligence/insights/${encodeURIComponent(dismissedKey)}/status`, {
      method: 'POST',
      token: foodFounderToken,
      body: { status: 'dismissed', businessId: foodBiz1Id },
    });
    assert.equal(disRes.status, 200);

    const afterDismiss = await api('/intelligence/insights', { token: foodFounderToken });
    assert.ok(!afterDismiss.payload.insights.some((i) => i.key === dismissedKey));

    // Switch to Business 2 -> Business 1's expenses MUST NOT leak into Business 2 netProfit!
    const c2 = await api('/businesses/confirm', {
      method: 'POST',
      token: foodFounderToken,
      body: {
        businessName: 'Erode Spice Packs',
        category: 'Food & Beverages',
        description: 'Second venture',
        estimatedInvestment: 50000,
      },
    });
    assert.equal(c2.status, 201);
    foodBiz2Id = c2.payload.business.business_id;
    assert.notEqual(foodBiz1Id, foodBiz2Id);

    const dash2 = await api('/founder/dashboard', { token: foodFounderToken });
    assert.equal(dash2.payload.summary.totalSales, 0);
    assert.equal(dash2.payload.summary.totalExpenses, 0, 'Business 1 expenses must NOT leak into Business 2');
    assert.equal(dash2.payload.summary.netProfit, 0);
  });

  await test('6. Explicit confirmation gate on actions & cross-account plan isolation', async () => {
    // Reject without confirmed: true
    const unconfirmed = await api('/intelligence/actions/execute', {
      method: 'POST',
      token: foodFounderToken,
      body: { actionType: 'create_task_reminder', payload: { title: 'Test', message: 'Body' } },
    });
    assert.equal(unconfirmed.status, 400);
    assert.equal(unconfirmed.payload.errorCode, 'confirmationRequired');

    // Succeed with confirmed: true
    const confirmedTask = await api('/intelligence/actions/execute', {
      method: 'POST',
      token: foodFounderToken,
      body: {
        actionType: 'create_task_reminder',
        confirmed: true,
        payload: { title: 'Restock Millet', message: 'Order 20kg millet flour' },
      },
    });
    assert.equal(confirmedTask.status, 201);

    const confirmedPlan = await api('/intelligence/actions/execute', {
      method: 'POST',
      token: foodFounderToken,
      body: {
        actionType: 'save_business_plan',
        confirmed: true,
        payload: {
          businessIdea: 'Millet Snack Packs Plan',
          targetMarket: 'Coimbatore & Erode households',
          businessModel: 'D2C + retail',
          estimatedCost: 75000,
        },
      },
    });
    assert.equal(confirmedPlan.status, 201);
    savedPlanId = confirmedPlan.payload.result.id;

    // IT founder MUST NOT see, edit, or delete Food founder's business plan
    const itPlans = await api('/business-plans', { token: itFounderToken });
    assert.equal(itPlans.payload.businessPlans.length, 0);

    const itEdit = await api(`/business-plans/${savedPlanId}`, {
      method: 'PUT',
      token: itFounderToken,
      body: { businessIdea: 'Hacked plan' },
    });
    assert.ok([403, 404].includes(itEdit.status));

    const itDel = await api(`/business-plans/${savedPlanId}`, {
      method: 'DELETE',
      token: itFounderToken,
    });
    assert.equal(itDel.status, 403);
  });

  console.log(`\nAll ${passed}/6 Intelligence & Security E2E tests PASSED.`);
} finally {
  serverProc.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 300));
  if (hadExistingDb && fs.existsSync(DB_BACKUP)) {
    fs.copyFileSync(DB_BACKUP, DB_PATH);
    fs.unlinkSync(DB_BACKUP);
  }
}
