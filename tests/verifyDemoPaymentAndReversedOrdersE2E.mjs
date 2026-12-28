import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const TEST_PORT = 5057;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}/api`;
const DB_PATH = path.resolve(process.cwd(), 'backend', 'data', 'udyora_db.json');
const DB_BACKUP = `${DB_PATH}.bak-revord`;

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
  fs.copyFileSync(DB_PATH, DB_BACKUP);
  fs.unlinkSync(DB_PATH);
  hadExistingDb = true;
}

const serverProc = spawn(process.execPath, ['backend/server.js'], {
  env: { ...process.env, PORT: String(TEST_PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});

try {
  await waitForServerReady(serverProc);
  const uniq = Date.now().toString().slice(-6);

  // Register Priya (Food Mentor), Lakshana (Food Founder), Other Founder, Distributor A (Food), Distributor B (Food)
  const regPriya = await api('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Priya',
      email: `priya.rev.${uniq}@example.com`,
      mobile: `91${uniq}31`.slice(0, 10),
      password: 'password123',
      role: 'mentor',
      state: 'Tamil Nadu',
      district: 'Coimbatore',
      city: 'Coimbatore',
      details: { businessDomain: 'food_beverages', expertise: 'Retail Scale', sessionPrice: 1500 },
    },
  });
  assert.equal(regPriya.status, 201);
  const priyaToken = regPriya.payload.session.access_token;
  const priyaMentorId = regPriya.payload.roleDetails.id;
  const priyaSlot = regPriya.payload.roleDetails.available_slots[0];

  const regLakshana = await api('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Lakshana',
      email: `lakshana.rev.${uniq}@example.com`,
      mobile: `92${uniq}32`.slice(0, 10),
      password: 'password123',
      role: 'founder',
      state: 'Tamil Nadu',
      district: 'Coimbatore',
      city: 'Coimbatore',
      details: {
        businessName: 'Lakshana Millets',
        businessDomain: 'food_beverages',
        businessSubdomain: 'Packaged Foods & Snacks',
      },
    },
  });
  assert.equal(regLakshana.status, 201);
  const lakToken = regLakshana.payload.session.access_token;
  const lakId = regLakshana.payload.user.id;

  const regOtherFounder = await api('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Vikram',
      email: `vikram.rev.${uniq}@example.com`,
      mobile: `93${uniq}33`.slice(0, 10),
      password: 'password123',
      role: 'founder',
      state: 'Tamil Nadu',
      district: 'Erode',
      city: 'Erode',
      details: { businessName: 'Vikram Spices', businessDomain: 'food_beverages' },
    },
  });
  assert.equal(regOtherFounder.status, 201);
  const otherFounderToken = regOtherFounder.payload.session.access_token;

  const regDistA = await api('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Distributor A',
      email: `dista.rev.${uniq}@example.com`,
      mobile: `94${uniq}34`.slice(0, 10),
      password: 'password123',
      role: 'distributor',
      state: 'Tamil Nadu',
      district: 'Coimbatore',
      city: 'Coimbatore',
      details: {
        businessDomain: 'food_beverages',
        companyName: 'Distributor A Logistics',
        region: 'Coimbatore, Erode',
      },
    },
  });
  assert.equal(regDistA.status, 201);
  const distAToken = regDistA.payload.session.access_token;

  const regDistB = await api('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Distributor B',
      email: `distb.rev.${uniq}@example.com`,
      mobile: `95${uniq}35`.slice(0, 10),
      password: 'password123',
      role: 'distributor',
      state: 'Tamil Nadu',
      district: 'Madurai',
      city: 'Madurai',
      details: { businessDomain: 'food_beverages', companyName: 'Madurai Distribution Co' },
    },
  });
  assert.equal(regDistB.status, 201);
  const distBToken = regDistB.payload.session.access_token;

  let milletProd = null;
  let netTermsProd = null;
  let order1Id = '';

  await test('1. Founder Seller adds Organic Millet Mix & Net-15 SKU; cross-founder mutation returns 403', async () => {
    const p1 = await api('/founder/products', {
      method: 'POST',
      token: lakToken,
      body: {
        name: 'Organic Millet Mix',
        sku: 'LM-OMM-500',
        description: 'Sprouted multi-millet breakfast flour in 500g retail packs.',
        businessDomain: 'food_beverages',
        category: 'Packaged Foods & Snacks',
        wholesalePrice: 250,
        moq: 10,
        unitLabel: 'packs',
        stockAvailable: 100,
        packagingInfo: '20 packs per corrugated box',
        deliveryInfo: 'Ships within 48 hours',
        paymentTerms: 'Advance Payment',
        isAvailable: true,
      },
    });
    assert.equal(p1.status, 201);
    milletProd = p1.payload.product;
    assert.equal(milletProd.name, 'Organic Millet Mix');
    assert.equal(milletProd.wholesalePrice, 250);
    assert.equal(milletProd.moq, 10);

    const p2 = await api('/founder/products', {
      method: 'POST',
      token: lakToken,
      body: {
        name: 'Roasted Ragi Puffs',
        wholesalePrice: 120,
        moq: 5,
        stockAvailable: 80,
        paymentTerms: 'Net 15 Days',
      },
    });
    assert.equal(p2.status, 201);
    netTermsProd = p2.payload.product;

    // Another founder cannot edit or delete Lakshana's product (403)
    const unauthEdit = await api(`/founder/products/${milletProd.id}`, {
      method: 'PUT',
      token: otherFounderToken,
      body: { wholesalePrice: 1 },
    });
    assert.equal(unauthEdit.status, 403);

    const unauthDel = await api(`/founder/products/${milletProd.id}`, {
      method: 'DELETE',
      token: otherFounderToken,
    });
    assert.equal(unauthDel.status, 403);
  });

  await test('2. Reversed direction enforcement: Founders cannot buy from Distributors, and MOQ/Stock/Duplicates are enforced', async () => {
    // Founder trying to place a purchase order fails with 403
    const reversedAttempt = await api('/distributor-requests', {
      method: 'POST',
      token: lakToken,
      body: {
        requestType: 'order',
        distributorId: regDistA.payload.roleDetails.id,
        deliveryDistrict: 'Coimbatore',
        items: [{ productId: milletProd.id, quantity: 10 }],
      },
    });
    assert.equal(reversedAttempt.status, 403);

    // Distributor A discovers Lakshana & Organic Millet Mix
    const disc = await api('/distributors/founders?domain=food_beverages', { token: distAToken });
    assert.equal(disc.status, 200);
    const lakBiz = disc.payload.founders.find((f) => f.id === lakId);
    assert.ok(lakBiz);
    assert.ok(lakBiz.products.some((p) => p.name === 'Organic Millet Mix'));

    // Insufficient stock (> 100) rejected
    const overStock = await api('/distributor-requests', {
      method: 'POST',
      token: distAToken,
      body: {
        requestType: 'order',
        founderId: lakId,
        deliveryDistrict: 'Coimbatore',
        items: [{ productId: milletProd.id, quantity: 150 }],
      },
    });
    assert.equal(overStock.status, 400);

    // Below MOQ (< 10) rejected
    const underMoq = await api('/distributor-requests', {
      method: 'POST',
      token: distAToken,
      body: {
        requestType: 'order',
        founderId: lakId,
        deliveryDistrict: 'Coimbatore',
        items: [{ productId: milletProd.id, quantity: 3 }],
      },
    });
    assert.equal(underMoq.status, 400);

    // Save Draft -> hidden from Seller until Buyer submits it
    const draftRes = await api('/distributor-requests', {
      method: 'POST',
      token: distAToken,
      body: {
        requestType: 'order',
        founderId: lakId,
        deliveryDistrict: 'Coimbatore',
        deliveryInstructions: 'Unload at Gate 2',
        paymentTerms: 'Advance Payment',
        items: [{ productId: milletProd.id, quantity: 20 }],
        saveAsDraft: true,
        idempotencyKey: `key-draft-${uniq}`,
      },
    });
    assert.equal(draftRes.status, 201);
    assert.equal(draftRes.payload.order.fulfilmentStatus, 'draft');
    order1Id = draftRes.payload.order.id;

    const lakBeforeSubmit = await api('/distributor-requests', { token: lakToken });
    assert.ok(!lakBeforeSubmit.payload.orders.some((o) => o.id === order1Id), 'Draft must remain private until submitted');

    // Submit Draft
    const subRes = await api(`/distributor-requests/${order1Id}`, {
      method: 'PUT',
      token: distAToken,
      body: { status: 'submitted' },
    });
    assert.equal(subRes.status, 200);
    assert.equal(subRes.payload.order.fulfilmentStatus, 'submitted');

    // Unauthorized Distributor B cannot modify or pay Distributor A's order (403)
    const unauthCancel = await api(`/distributor-requests/${order1Id}`, {
      method: 'PUT',
      token: distBToken,
      body: { status: 'cancelled' },
    });
    assert.equal(unauthCancel.status, 403);

    // Duplicate submission with same idempotencyKey blocked (409)
    const submitDirect = await api('/distributor-requests', {
      method: 'POST',
      token: distAToken,
      body: {
        requestType: 'order',
        founderId: lakId,
        deliveryDistrict: 'Erode',
        items: [{ productId: milletProd.id, quantity: 10 }],
        idempotencyKey: `dup-${uniq}`,
      },
    });
    assert.equal(submitDirect.status, 201);
    const dupOrder = await api('/distributor-requests', {
      method: 'POST',
      token: distAToken,
      body: {
        requestType: 'order',
        founderId: lakId,
        deliveryDistrict: 'Erode',
        items: [{ productId: milletProd.id, quantity: 10 }],
        idempotencyKey: `dup-${uniq}`,
      },
    });
    assert.equal(dupOrder.status, 409);

    // Lakshana rejects the duplicate extra order cleanly with reason
    const rejRes = await api(`/distributor-requests/${submitDirect.payload.order.id}`, {
      method: 'PUT',
      token: lakToken,
      body: { status: 'rejected', rejectionReason: 'Duplicate batch slot full' },
    });
    assert.equal(rejRes.status, 200);
    assert.equal(rejRes.payload.order.fulfilmentStatus, 'rejected');
    assert.equal(rejRes.payload.order.rejectionReason, 'Duplicate batch slot full');
  });

  await test('3. Advance order lifecycle: Accept -> Failed Payment -> Complete Demo Payment -> Dispatch -> Deliver + Re-login', async () => {
    // Distributor cannot accept own order (403)
    const distSelfAccept = await api(`/distributor-requests/${order1Id}`, {
      method: 'PUT',
      token: distAToken,
      body: { status: 'accepted' },
    });
    assert.equal(distSelfAccept.status, 403);

    // Lakshana accepts order 1 (20 packs * 250 = 5000 INR)
    const acceptRes = await api(`/distributor-requests/${order1Id}`, {
      method: 'PUT',
      token: lakToken,
      body: { status: 'accepted', paymentTerms: 'Advance Payment' },
    });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.payload.order.fulfilmentStatus, 'accepted');
    assert.equal(acceptRes.payload.order.paymentStatus, 'awaiting_payment');
    assert.equal(acceptRes.payload.order.totalAmount, 5000);

    // Cannot dispatch Advance-Payment order before payment (400)
    const earlyDispatch = await api(`/distributor-requests/${order1Id}`, {
      method: 'PUT',
      token: lakToken,
      body: { status: 'dispatched', carrierName: 'FastCargo', trackingNumber: 'FC001' },
    });
    assert.equal(earlyDispatch.status, 400);

    // Distributor A creates demo payment order -> status created, simulates failed payment -> 402
    const po1 = await api('/payments/demo/create-order', {
      method: 'POST',
      token: distAToken,
      body: { entityType: 'distributor_order', orderId: order1Id },
    });
    assert.equal(po1.status, 201);

    const failPay = await api('/payments/demo/complete', {
      method: 'POST',
      token: distAToken,
      body: {
        entityType: 'distributor_order',
        orderId: order1Id,
        gatewayOrderId: po1.payload.order.gatewayOrderId,
        action: 'fail',
        failureReason: 'Demo decline check',
      },
    });
    assert.equal(failPay.status, 402);

    // Retry Complete Demo Payment -> 200 paid + isDemo true
    const po2 = await api('/payments/demo/create-order', {
      method: 'POST',
      token: distAToken,
      body: { entityType: 'distributor_order', orderId: order1Id },
    });
    assert.equal(po2.status, 201);

    const okPay = await api('/payments/demo/complete', {
      method: 'POST',
      token: distAToken,
      body: {
        entityType: 'distributor_order',
        orderId: order1Id,
        gatewayOrderId: po2.payload.order.gatewayOrderId,
      },
    });
    assert.equal(okPay.status, 200);
    assert.equal(okPay.payload.isDemo, true);
    assert.equal(okPay.payload.payment.status, 'paid');
    assert.equal(okPay.payload.order.payment_status, 'paid');
    assert.equal(okPay.payload.order.fulfilment_status, 'accepted');

    // Duplicate payment blocked (409)
    const dupPay = await api('/payments/demo/create-order', {
      method: 'POST',
      token: distAToken,
      body: { entityType: 'distributor_order', orderId: order1Id },
    });
    assert.equal(dupPay.status, 409);

    // Lakshana updates to Processing (separate fulfilment from paid!)
    const procRes = await api(`/distributor-requests/${order1Id}`, {
      method: 'PUT',
      token: lakToken,
      body: { status: 'processing' },
    });
    assert.equal(procRes.status, 200);
    assert.equal(procRes.payload.order.fulfilmentStatus, 'processing');
    assert.equal(procRes.payload.order.paymentStatus, 'paid');

    // Dispatched with tracking
    const dispRes = await api(`/distributor-requests/${order1Id}`, {
      method: 'PUT',
      token: lakToken,
      body: {
        status: 'dispatched',
        carrierName: 'BlueDart Surface',
        trackingNumber: 'BD-COI-9988',
      },
    });
    assert.equal(dispRes.status, 200);
    assert.equal(dispRes.payload.order.fulfilmentStatus, 'dispatched');
    assert.equal(dispRes.payload.order.trackingNumber, 'BD-COI-9988');

    // Delivered
    const delivRes = await api(`/distributor-requests/${order1Id}`, {
      method: 'PUT',
      token: lakToken,
      body: { status: 'delivered' },
    });
    assert.equal(delivRes.status, 200);
    assert.equal(delivRes.payload.order.fulfilmentStatus, 'delivered');

    // Fresh re-login for Distributor A confirms permanent persistence & payment history
    const reLogin = await api('/auth/login', {
      method: 'POST',
      body: { identifier: `dista.rev.${uniq}@example.com`, password: 'password123' },
    });
    const freshToken = reLogin.payload.session.access_token;
    const distOrders = await api('/distributor-requests', { token: freshToken });
    const persisted = distOrders.payload.orders.find((o) => o.id === order1Id);
    assert.equal(persisted.fulfilmentStatus, 'delivered');
    assert.equal(persisted.paymentStatus, 'paid');
    assert.equal(persisted.trackingNumber, 'BD-COI-9988');

    const distPayHist = await api('/payments/history', { token: freshToken });
    assert.ok(distPayHist.payload.payments.some((p) => p.orderId === order1Id && p.status === 'paid'));
  });

  await test('4. Net-15 order does NOT force advance payment before dispatch, and Mentor Demo Payment still confirms session', async () => {
    // Net 15 order can dispatch immediately after acceptance without blocking on advance payment
    const netOrd = await api('/distributor-requests', {
      method: 'POST',
      token: distAToken,
      body: {
        requestType: 'order',
        founderId: lakId,
        deliveryDistrict: 'Coimbatore',
        paymentTerms: 'Net 15 Days',
        items: [{ productId: netTermsProd.id, quantity: 5 }],
      },
    });
    assert.equal(netOrd.status, 201);
    const netId = netOrd.payload.order.id;

    const netAcc = await api(`/distributor-requests/${netId}`, {
      method: 'PUT',
      token: lakToken,
      body: { status: 'accepted', paymentTerms: 'Net 15 Days' },
    });
    assert.equal(netAcc.status, 200);
    assert.equal(netAcc.payload.order.paymentRequiredBeforeDispatch, false);
    assert.equal(netAcc.payload.order.paymentStatus, 'pending');

    const netDisp = await api(`/distributor-requests/${netId}`, {
      method: 'PUT',
      token: lakToken,
      body: { status: 'dispatched', carrierName: 'Regional Van', trackingNumber: 'RV-102' },
    });
    assert.equal(netDisp.status, 200);
    assert.equal(netDisp.payload.order.fulfilmentStatus, 'dispatched');

    // Mentor booking Demo Payment preserves session confirmation
    const bkRes = await api('/mentor-requests', {
      method: 'POST',
      token: lakToken,
      body: {
        mentorId: priyaMentorId,
        date: priyaSlot.date,
        time: priyaSlot.time,
        topic: 'Wholesale distribution margin planning',
      },
    });
    assert.equal(bkRes.status, 201);
    const bkId = bkRes.payload.booking.id;

    const mAcc = await api(`/mentor-requests/${bkId}`, {
      method: 'PUT',
      token: priyaToken,
      body: {
        status: 'accepted_awaiting_payment',
        meetingMode: 'online',
        meetingPlatform: 'Google Meet',
        meetingUrl: 'https://meet.google.com/demo-ment-123',
      },
    });
    assert.equal(mAcc.status, 200);

    const mOrder = await api('/payments/demo/create-order', {
      method: 'POST',
      token: lakToken,
      body: { entityType: 'mentor_booking', bookingId: bkId },
    });
    assert.equal(mOrder.status, 201);

    const mDone = await api('/payments/demo/complete', {
      method: 'POST',
      token: lakToken,
      body: {
        entityType: 'mentor_booking',
        bookingId: bkId,
        gatewayOrderId: mOrder.payload.order.gatewayOrderId,
      },
    });
    assert.equal(mDone.status, 200);
    assert.equal(mDone.payload.booking.request_status, 'confirmed');
    assert.equal(mDone.payload.booking.payment_status, 'paid');
  });

  console.log(`\nAll ${passed}/4 Demo Payment & Reversed Order Workflow E2E tests PASSED.`);
} finally {
  serverProc.kill();
  if (hadExistingDb && fs.existsSync(DB_BACKUP)) {
    fs.copyFileSync(DB_BACKUP, DB_PATH);
    fs.unlinkSync(DB_BACKUP);
  } else if (fs.existsSync(DB_PATH)) {
    fs.unlinkSync(DB_PATH);
  }
}
