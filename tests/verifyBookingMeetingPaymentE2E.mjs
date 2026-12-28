import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const TEST_PORT = 5056;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}/api`;
const DB_PATH = path.resolve(process.cwd(), 'backend', 'data', 'udyora_db.json');
const DB_BACKUP = `${DB_PATH}.bak-paytest`;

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
  // Register Mentor Priya
  const mReg = await api('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Priya',
      email: `priya.pay.${uniq}@example.com`,
      mobile: `97${uniq}11`.slice(0, 10),
      password: 'password123',
      role: 'mentor',
      state: 'Tamil Nadu',
      district: 'Coimbatore',
      city: 'Coimbatore',
      details: {
        businessDomain: 'food_beverages',
        expertise: 'FSSAI & Retail Scale',
        experienceYears: '8',
        sessionPrice: 1500,
      },
    },
  });
  assert.equal(mReg.status, 201);
  const priyaToken = mReg.payload.session.access_token;
  const priyaMentorId = mReg.payload.roleDetails.id;
  const slots = mReg.payload.roleDetails.available_slots;
  assert.ok(slots.length >= 3);

  // Register Founder Lakshana
  const fReg = await api('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Lakshana',
      email: `lakshana.pay.${uniq}@example.com`,
      mobile: `98${uniq}22`.slice(0, 10),
      password: 'password123',
      role: 'founder',
      state: 'Tamil Nadu',
      district: 'Coimbatore',
      city: 'Coimbatore',
      details: {
        businessName: 'Lakshana Millet Foods',
        businessDomain: 'food_beverages',
        businessSubdomain: 'Packaged Foods & Snacks',
      },
    },
  });
  assert.equal(fReg.status, 201);
  const lakshanaToken = fReg.payload.session.access_token;

  let onlineBookingId = '';
  let inPersonBookingId = '';

  await test('1. Acceptance enforces required Online meeting URL or In-person venue details', async () => {
    const bkRes = await api('/mentor-requests', {
      method: 'POST',
      token: lakshanaToken,
      body: {
        mentorId: priyaMentorId,
        date: slots[0].date,
        time: slots[0].time,
        topic: 'Online GTM and FSSAI Packaging Review',
      },
    });
    assert.equal(bkRes.status, 201);
    onlineBookingId = bkRes.payload.booking.id;

    // Missing meeting details must fail
    const missingMeeting = await api(`/mentor-requests/${onlineBookingId}`, {
      method: 'PUT',
      token: priyaToken,
      body: { status: 'accepted_awaiting_payment', meetingMode: 'online', meetingPlatform: 'Google Meet' },
    });
    assert.equal(missingMeeting.status, 400);

    // Manually jumping to confirmed without payment must fail
    const skipPay = await api(`/mentor-requests/${onlineBookingId}`, {
      method: 'PUT',
      token: priyaToken,
      body: { status: 'confirmed' },
    });
    assert.equal(skipPay.status, 400);

    // Valid Online acceptance succeeds -> accepted_awaiting_payment
    const acceptOnline = await api(`/mentor-requests/${onlineBookingId}`, {
      method: 'PUT',
      token: priyaToken,
      body: {
        status: 'accepted_awaiting_payment',
        meetingMode: 'online',
        meetingPlatform: 'Google Meet',
        meetingUrl: 'https://meet.google.com/udy-ora1-session',
        meetingInstructions: 'Please bring unit cost breakdown sheet.',
      },
    });
    assert.equal(acceptOnline.status, 200);
    assert.equal(acceptOnline.payload.booking.status, 'accepted_awaiting_payment');
    assert.equal(acceptOnline.payload.booking.meetingUrl, 'https://meet.google.com/udy-ora1-session');
  });

  await test('2. Payment handles failed attempts, rejects tampered signatures, verifies valid payment, and blocks duplicate payment', async () => {
    const ord1 = await api('/payments/razorpay/create-order', {
      method: 'POST',
      token: lakshanaToken,
      body: { bookingId: onlineBookingId },
    });
    assert.equal(ord1.status, 201);
    const orderId1 = ord1.payload.order.gatewayOrderId;

    // Invalid signature must fail (400)
    const tampered = await api('/payments/razorpay/verify', {
      method: 'POST',
      token: lakshanaToken,
      body: {
        bookingId: onlineBookingId,
        razorpay_order_id: orderId1,
        razorpay_payment_id: 'pay_fake_123',
        razorpay_signature: 'deadbeef',
      },
    });
    assert.equal(tampered.status, 400);

    // Failed test payment simulation must return 402 and record failed status cleanly
    const ordFail = await api('/payments/razorpay/create-order', {
      method: 'POST',
      token: lakshanaToken,
      body: { bookingId: onlineBookingId },
    });
    const failVerify = await api('/payments/razorpay/verify', {
      method: 'POST',
      token: lakshanaToken,
      body: {
        bookingId: onlineBookingId,
        razorpay_order_id: ordFail.payload.order.gatewayOrderId,
        sandboxAction: 'fail',
        failureReason: 'Insufficient balance test',
      },
    });
    assert.equal(failVerify.status, 402);

    // Valid test payment succeeds -> Confirmed + Paid + notifications sent to both parties
    const ordOk = await api('/payments/razorpay/create-order', {
      method: 'POST',
      token: lakshanaToken,
      body: { bookingId: onlineBookingId },
    });
    assert.equal(ordOk.status, 201);

    const verifyOk = await api('/payments/razorpay/verify', {
      method: 'POST',
      token: lakshanaToken,
      body: {
        bookingId: onlineBookingId,
        razorpay_order_id: ordOk.payload.order.gatewayOrderId,
        sandboxAction: 'succeed',
      },
    });
    assert.equal(verifyOk.status, 200);
    assert.equal(verifyOk.payload.booking.request_status, 'confirmed');
    assert.equal(verifyOk.payload.booking.payment_status, 'paid');
    assert.ok(verifyOk.payload.payment.transaction_id);

    // Duplicate payment must fail with 409 Conflict
    const dupOrder = await api('/payments/razorpay/create-order', {
      method: 'POST',
      token: lakshanaToken,
      body: { bookingId: onlineBookingId },
    });
    assert.equal(dupOrder.status, 409);

    // Both Founder and Mentor dashboards see Confirmed + Paid + Online Meeting link
    const founderBookings = await api('/mentor-requests', { token: lakshanaToken });
    const fb = founderBookings.payload.bookings.find((b) => b.id === onlineBookingId);
    assert.equal(fb.status, 'confirmed');
    assert.equal(fb.paymentStatus, 'paid');
    assert.equal(fb.meetingUrl, 'https://meet.google.com/udy-ora1-session');

    const mentorBookings = await api('/mentor-requests', { token: priyaToken });
    const mb = mentorBookings.payload.bookings.find((b) => b.id === onlineBookingId);
    assert.equal(mb.status, 'confirmed');
    assert.equal(mb.paymentStatus, 'paid');

    // Notifications generated for both users
    const fNotifs = await api('/notifications', { token: lakshanaToken });
    const mNotifs = await api('/notifications', { token: priyaToken });
    assert.ok(fNotifs.payload.notifications.some((n) => /Confirmed/i.test(n.title)));
    assert.ok(mNotifs.payload.notifications.some((n) => /Confirmed/i.test(n.title)));
  });

  await test('3. Reschedule request & approval updates slot while preserving Confirmed paid status', async () => {
    const reqRes = await api(`/mentor-requests/${onlineBookingId}/reschedule`, {
      method: 'POST',
      token: lakshanaToken,
      body: {
        date: slots[1].date,
        time: slots[1].time,
        reason: 'Factory inspection shifted morning slot.',
      },
    });
    assert.equal(reqRes.status, 200);
    assert.equal(reqRes.payload.booking.status, 'reschedule_requested');

    const decRes = await api(`/mentor-requests/${onlineBookingId}/reschedule-decision`, {
      method: 'PUT',
      token: priyaToken,
      body: { decision: 'approve' },
    });
    assert.equal(decRes.status, 200);
    assert.equal(decRes.payload.booking.status, 'confirmed');
    assert.equal(decRes.payload.booking.date, slots[1].date);
    assert.equal(decRes.payload.booking.time, slots[1].time);
  });

  await test('4. In-person meeting validation, acceptance, payment, and cancellation with auto-refund', async () => {
    const bk2 = await api('/mentor-requests', {
      method: 'POST',
      token: lakshanaToken,
      body: {
        mentorId: priyaMentorId,
        date: slots[2].date,
        time: slots[2].time,
        topic: 'In-person facility packaging audit',
      },
    });
    assert.equal(bk2.status, 201);
    inPersonBookingId = bk2.payload.booking.id;

    // Incomplete in-person venue must be rejected
    const badVenue = await api(`/mentor-requests/${inPersonBookingId}`, {
      method: 'PUT',
      token: priyaToken,
      body: { status: 'accepted_awaiting_payment', meetingMode: 'in_person', meetingVenueName: 'Cafe Only' },
    });
    assert.equal(badVenue.status, 400);

    const goodVenue = await api(`/mentor-requests/${inPersonBookingId}`, {
      method: 'PUT',
      token: priyaToken,
      body: {
        status: 'accepted_awaiting_payment',
        meetingMode: 'in_person',
        meetingVenueName: 'Coimbatore Food Hub',
        meetingAddress: '42 Avinashi Road, Peelamedu',
        meetingCity: 'Coimbatore, Tamil Nadu',
        meetingInstructions: 'Ask reception for Seminar Room B.',
      },
    });
    assert.equal(goodVenue.status, 200);
    assert.equal(goodVenue.payload.booking.meetingVenueName, 'Coimbatore Food Hub');

    const ord2 = await api('/payments/razorpay/create-order', {
      method: 'POST',
      token: lakshanaToken,
      body: { bookingId: inPersonBookingId },
    });
    const pay2 = await api('/payments/razorpay/verify', {
      method: 'POST',
      token: lakshanaToken,
      body: {
        bookingId: inPersonBookingId,
        razorpay_order_id: ord2.payload.order.gatewayOrderId,
        sandboxAction: 'succeed',
      },
    });
    assert.equal(pay2.status, 200);
    assert.equal(pay2.payload.booking.request_status, 'confirmed');

    // Cancel paid booking -> triggers automatic refund
    const cancelRes = await api(`/mentor-requests/${inPersonBookingId}`, {
      method: 'PUT',
      token: lakshanaToken,
      body: { status: 'cancelled', reason: 'Travel delayed' },
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.payload.booking.status, 'cancelled');
    assert.equal(cancelRes.payload.booking.paymentStatus, 'refunded');
  });

  console.log(`\nAll ${passed}/4 Mentorship Meeting, Payment, Reschedule & Refund E2E tests PASSED.`);
} finally {
  serverProc.kill();
  if (hadExistingDb && fs.existsSync(DB_BACKUP)) {
    fs.copyFileSync(DB_BACKUP, DB_PATH);
    fs.unlinkSync(DB_BACKUP);
  } else if (fs.existsSync(DB_PATH)) {
    fs.unlinkSync(DB_PATH);
  }
}
