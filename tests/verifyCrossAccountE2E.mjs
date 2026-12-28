import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const TEST_PORT = 5055;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}/api`;
const DB_PATH = path.resolve(process.cwd(), 'backend', 'data', 'udyora_db.json');
const DB_BACKUP = `${DB_PATH}.bak-test`;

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

// Back up any existing local DB so automated test leaves clean workspace state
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

  const uniqueSuffix = Date.now().toString().slice(-6);
  let priyaToken = '';
  let priyaMentorId = '';
  let priyaUserId = '';
  let priyaSlot = null;

  let distAToken = '';
  let distAId = '';
  let distAProduct = null;

  let lakshanaToken = '';
  let bookingId = '';
  let enquiryId = '';
  let orderId = '';

  let healthMentorId = '';
  let agriMentorId = '';
  let healthFounderToken = '';

  await test('1. Register Priya (Food Mentor) & generate bookable future slots', async () => {
    const res = await api('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Priya',
        email: `priya.food.${uniqueSuffix}@example.com`,
        mobile: `91${uniqueSuffix}01`.slice(0, 10),
        password: 'password123',
        role: 'mentor',
        preferredLanguage: 'English',
        state: 'Tamil Nadu',
        district: 'Coimbatore',
        city: 'Coimbatore',
        details: {
          businessDomain: 'food_beverages',
          expertise: 'Food Safety & Packaging Scaling',
          experienceYears: '9',
          organization: 'Coimbatore Food Advisory',
          availability: 'Weekends (2–4 hrs/week)',
          sessionPrice: 1400,
        },
      },
    });
    assert.equal(res.status, 201, JSON.stringify(res.payload));
    assert.equal(res.payload.user.role, 'mentor');
    assert.equal(res.payload.roleDetails.business_domain, 'food_beverages');
    assert.ok(res.payload.roleDetails.id, 'Mentor record ID must exist');
    assert.ok(res.payload.roleDetails.available_slots.length > 0, 'Mentor must have initial future slots');
    priyaToken = res.payload.session.access_token;
    priyaMentorId = res.payload.roleDetails.id;
    priyaUserId = res.payload.user.id;
    priyaSlot = res.payload.roleDetails.available_slots[0];
  });

  await test('2. Register Distributor A (Food Distributor) with products & service districts', async () => {
    const res = await api('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Distributor A',
        email: `dist.a.${uniqueSuffix}@example.com`,
        mobile: `92${uniqueSuffix}02`.slice(0, 10),
        password: 'password123',
        role: 'distributor',
        preferredLanguage: 'English',
        state: 'Tamil Nadu',
        district: 'Coimbatore',
        city: 'Coimbatore',
        details: {
          businessDomain: 'food_beverages',
          companyName: 'Distributor A Foods Network',
          region: 'Coimbatore, Erode, Salem',
          categories: 'Food & Beverages, Packaged Foods & Snacks',
          products: 'Cold-Pressed Groundnut Oil, Millet Biscuit Cases',
          networkSize: '250 retail outlets',
        },
      },
    });
    assert.equal(res.status, 201, JSON.stringify(res.payload));
    assert.equal(res.payload.user.role, 'distributor');
    assert.equal(res.payload.roleDetails.business_domain, 'food_beverages');
    distAToken = res.payload.session.access_token;
    distAId = res.payload.roleDetails.id;
  });

  await test('3. Register Healthcare & Agriculture accounts to verify domain segregation', async () => {
    const mHealth = await api('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Dr. Kavya Health Mentor',
        email: `health.mentor.${uniqueSuffix}@example.com`,
        mobile: `93${uniqueSuffix}03`.slice(0, 10),
        password: 'password123',
        role: 'mentor',
        state: 'Karnataka',
        district: 'Bengaluru Urban',
        city: 'Bengaluru',
        details: {
          businessDomain: 'health_fitness',
          expertise: 'Clinical Wellness Operations',
          experienceYears: '10',
        },
      },
    });
    assert.equal(mHealth.status, 201);
    healthMentorId = mHealth.payload.roleDetails.id;

    const mAgri = await api('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Ramesh Agri Mentor',
        email: `agri.mentor.${uniqueSuffix}@example.com`,
        mobile: `94${uniqueSuffix}04`.slice(0, 10),
        password: 'password123',
        role: 'mentor',
        state: 'Andhra Pradesh',
        district: 'Guntur',
        city: 'Guntur',
        details: {
          businessDomain: 'agriculture_produce',
          expertise: 'FPO & Farm Supply Chain',
          experienceYears: '11',
        },
      },
    });
    assert.equal(mAgri.status, 201);
    agriMentorId = mAgri.payload.roleDetails.id;

    const fHealth = await api('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Healthcare Founder',
        email: `health.founder.${uniqueSuffix}@example.com`,
        mobile: `95${uniqueSuffix}05`.slice(0, 10),
        password: 'password123',
        role: 'founder',
        state: 'Karnataka',
        district: 'Bengaluru Urban',
        city: 'Bengaluru',
        details: {
          businessName: 'PulseCare Clinics',
          businessDomain: 'health_fitness',
          businessSubdomain: 'Clinic / Diagnostic / Physiotherapy',
        },
      },
    });
    assert.equal(fHealth.status, 201);
    healthFounderToken = fHealth.payload.session.access_token;
  });

  await test('4. Register & log in Lakshana (Food Founder) and verify strict Food domain matching', async () => {
    const reg = await api('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Lakshana',
        email: `lakshana.food.${uniqueSuffix}@example.com`,
        mobile: `96${uniqueSuffix}06`.slice(0, 10),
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
    assert.equal(reg.status, 201);

    const loginRes = await api('/auth/login', {
      method: 'POST',
      body: {
        identifier: `lakshana.food.${uniqueSuffix}@example.com`,
        password: 'password123',
      },
    });
    assert.equal(loginRes.status, 200);
    lakshanaToken = loginRes.payload.session.access_token;
    assert.equal(loginRes.payload.roleDetails.business_domain, 'food_beverages');

    // Food Mentor Discovery returns Priya & excludes Healthcare / Agriculture mentors
    const foodMentors = await api('/mentors?domain=food_beverages', { token: lakshanaToken });
    assert.equal(foodMentors.status, 200);
    const ids = foodMentors.payload.mentors.map((m) => m.id);
    assert.ok(ids.includes(priyaMentorId), 'Food Mentor Priya must appear in Lakshana Mentor Discovery');
    assert.ok(!ids.includes(healthMentorId), 'Healthcare mentor must NOT appear by default for Food founder');
    assert.ok(!ids.includes(agriMentorId), 'Agriculture mentor must NOT appear by default for Food founder');

    // Healthcare Founder sees Healthcare mentor & excludes Food mentor Priya
    const healthMentors = await api('/mentors?domain=health_fitness', { token: healthFounderToken });
    const hIds = healthMentors.payload.mentors.map((m) => m.id);
    assert.ok(hIds.includes(healthMentorId), 'Healthcare founder must see Healthcare mentor');
    assert.ok(!hIds.includes(priyaMentorId), 'Healthcare founder must NOT see Food mentor by default');

    // Verification filter separates Pending vs Verified partners cleanly
    const verifiedOnly = await api('/mentors?domain=food_beverages&verificationStatus=verified', {
      token: lakshanaToken,
    });
    assert.ok(!verifiedOnly.payload.mentors.some((m) => m.id === priyaMentorId));
    const pendingOnly = await api('/mentors?domain=food_beverages&verificationStatus=pending', {
      token: lakshanaToken,
    });
    assert.ok(pendingOnly.payload.mentors.some((m) => m.id === priyaMentorId));

    // Food Distributor Discovery returns Distributor A & excludes Coastal Supply (Beauty) / rejected Harish
    const foodDists = await api('/distributors?domain=food_beverages', { token: lakshanaToken });
    assert.equal(foodDists.status, 200);
    const dIds = foodDists.payload.distributors.map((d) => d.id);
    assert.ok(dIds.includes(distAId), 'Food Distributor A must appear in Food Distributor Discovery');
    distAProduct = foodDists.payload.products.find((p) => p.distributorIds.includes(distAId));
    assert.ok(distAProduct, 'Distributor A starter product must be queryable');
  });

  await test('5. Book session with Priya, prevent double-booking (409), and verify Mentor acceptance', async () => {
    const bookRes = await api('/mentor-requests', {
      method: 'POST',
      token: lakshanaToken,
      body: {
        mentorId: priyaMentorId,
        date: priyaSlot.date,
        time: priyaSlot.time,
        topic: 'FSSAI packaging compliance and distributor pricing',
        notes: 'Need help launching millet snacks across Coimbatore retail.',
      },
    });
    assert.equal(bookRes.status, 201, JSON.stringify(bookRes.payload));
    bookingId = bookRes.payload.booking.id;

    // Attempt double booking the same slot -> must fail with 409
    const doubleBook = await api('/mentor-requests', {
      method: 'POST',
      token: lakshanaToken,
      body: {
        mentorId: priyaMentorId,
        date: priyaSlot.date,
        time: priyaSlot.time,
        topic: 'Duplicate booking attempt on reserved slot',
      },
    });
    assert.equal(doubleBook.status, 409, 'Double booking same slot must return 409 Conflict');

    // Verify booking appears in Priya's mentor dashboard & accept it
    const priyaBookings = await api('/mentor-requests', { token: priyaToken });
    assert.equal(priyaBookings.status, 200);
    const match = priyaBookings.payload.bookings.find((b) => b.id === bookingId);
    assert.ok(match, 'Booking must appear on Priya dashboard');
    assert.equal(match.status, 'pending');

    const acceptRes = await api(`/mentor-requests/${bookingId}`, {
      method: 'PUT',
      token: priyaToken,
      body: {
        status: 'accepted_awaiting_payment',
        meetingMode: 'online',
        meetingPlatform: 'Google Meet',
        meetingUrl: 'https://meet.google.com/abc-defg-hij',
      },
    });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.payload.booking.status, 'accepted_awaiting_payment');

    const orderRes = await api('/payments/razorpay/create-order', {
      method: 'POST',
      token: lakshanaToken,
      body: { bookingId },
    });
    assert.equal(orderRes.status, 201);

    const payRes = await api('/payments/razorpay/verify', {
      method: 'POST',
      token: lakshanaToken,
      body: {
        bookingId,
        razorpay_order_id: orderRes.payload.order.gatewayOrderId,
        sandboxAction: 'succeed',
      },
    });
    assert.equal(payRes.status, 200);
    assert.equal(payRes.payload.booking.request_status, 'confirmed');
  });

  await test('6. Send enquiry & reversed B2B order (Founder Seller -> Distributor Buyer), verify cross-account persistence', async () => {
    const enqRes = await api('/distributor-requests', {
      method: 'POST',
      token: lakshanaToken,
      body: {
        requestType: 'enquiry',
        distributorId: distAId,
        subject: 'Coimbatore general trade partnership',
        message: 'Looking to partner for retail shelf placement of Organic Millet Mix across Coimbatore.',
      },
    });
    assert.equal(enqRes.status, 201, JSON.stringify(enqRes.payload));
    enquiryId = enqRes.payload.enquiry.id;

    // Founder Lakshana (Seller) adds wholesale product
    const prodRes = await api('/founder/products', {
      method: 'POST',
      token: lakshanaToken,
      body: {
        name: 'Organic Millet Mix',
        wholesalePrice: 250,
        moq: 10,
        unitLabel: 'packs',
        stockAvailable: 100,
        paymentTerms: 'Advance Payment',
      },
    });
    assert.equal(prodRes.status, 201, JSON.stringify(prodRes.payload));
    const milletProd = prodRes.payload.product;

    // Log in again as Distributor A (Buyer) and discover Lakshana's venture & Organic Millet Mix
    const distLogin = await api('/auth/login', {
      method: 'POST',
      body: {
        identifier: `dist.a.${uniqueSuffix}@example.com`,
        password: 'password123',
      },
    });
    assert.equal(distLogin.status, 200);
    const freshDistToken = distLogin.payload.session.access_token;

    const sellersRes = await api('/distributors/founders?domain=food_beverages', { token: freshDistToken });
    assert.equal(sellersRes.status, 200);
    const lakSeller = sellersRes.payload.founders.find((f) => f.businessName === 'Lakshana Millet Foods');
    assert.ok(lakSeller, 'Distributor A must discover Lakshana Millet Foods');
    assert.ok(lakSeller.products.some((p) => p.id === milletProd.id), 'Distributor A must see Organic Millet Mix');

    // Distributor A places wholesale purchase order to Lakshana
    const ordRes = await api('/distributor-requests', {
      method: 'POST',
      token: freshDistToken,
      body: {
        requestType: 'order',
        founderId: lakSeller.id,
        deliveryDistrict: 'Coimbatore',
        paymentTerms: 'Advance Payment',
        items: [{ productId: milletProd.id, quantity: 10 }],
      },
    });
    assert.equal(ordRes.status, 201, JSON.stringify(ordRes.payload));
    orderId = ordRes.payload.order.id;

    // Distributor A responds to partnership enquiry
    const updEnq = await api(`/distributor-requests/${enquiryId}`, {
      method: 'PUT',
      token: freshDistToken,
      body: { status: 'accepted', responseNote: 'Welcome onboard! Coimbatore fleet ready.' },
    });
    assert.equal(updEnq.status, 200);
    assert.equal(updEnq.payload.enquiry.status, 'accepted');

    // Lakshana receives incoming order & accepts it
    const lakReqsBefore = await api('/distributor-requests', { token: lakshanaToken });
    assert.ok(lakReqsBefore.payload.orders.some((o) => o.id === orderId));

    const updOrd = await api(`/distributor-requests/${orderId}`, {
      method: 'PUT',
      token: lakshanaToken,
      body: { status: 'accepted', paymentTerms: 'Advance Payment' },
    });
    assert.equal(updOrd.status, 200);
    assert.equal(updOrd.payload.order.fulfilmentStatus, 'accepted');

    // Re-login as Distributor A & complete Demo Payment
    const payOrder = await api('/payments/demo/create-order', {
      method: 'POST',
      token: freshDistToken,
      body: { entityType: 'distributor_order', orderId },
    });
    assert.equal(payOrder.status, 201);
    const payDone = await api('/payments/demo/complete', {
      method: 'POST',
      token: freshDistToken,
      body: {
        entityType: 'distributor_order',
        orderId,
        gatewayOrderId: payOrder.payload.order.gatewayOrderId,
      },
    });
    assert.equal(payDone.status, 200);
    assert.equal(payDone.payload.order.payment_status, 'paid');

    // Re-login as Lakshana and confirm persisted updated enquiry + paid order
    const lakLogin = await api('/auth/login', {
      method: 'POST',
      body: {
        identifier: `lakshana.food.${uniqueSuffix}@example.com`,
        password: 'password123',
      },
    });
    assert.equal(lakLogin.status, 200);
    const lakReqs = await api('/distributor-requests', { token: lakLogin.payload.session.access_token });
    const lakEnq = lakReqs.payload.enquiries.find((e) => e.id === enquiryId);
    const lakOrd = lakReqs.payload.orders.find((o) => o.id === orderId);
    assert.equal(lakEnq.status, 'accepted');
    assert.equal(lakOrd.paymentStatus, 'paid');
    assert.ok(lakEnq.history.length >= 2);
    assert.ok(lakOrd.history.length >= 3);
  });

  await test('7. Enforce RBAC & rejected user exclusion across backend APIs', async () => {
    // Priya (Mentor) cannot access Founder compliance or create bookings/orders
    const mentorOnCompliance = await api('/compliance', { token: priyaToken });
    assert.equal(mentorOnCompliance.status, 403);
    const mentorBooking = await api('/mentor-requests', {
      method: 'POST',
      token: priyaToken,
      body: { mentorId: priyaMentorId, date: priyaSlot.date, time: priyaSlot.time, topic: 'Invalid' },
    });
    assert.equal(mentorBooking.status, 403);

    // Distributor A cannot edit Priya's mentor booking
    const distOnBooking = await api(`/mentor-requests/${bookingId}`, {
      method: 'PUT',
      token: distAToken,
      body: { status: 'rejected' },
    });
    assert.equal(distOnBooking.status, 403);

    // Lakshana cannot accept/confirm her own mentor booking
    const founderAccept = await api(`/mentor-requests/${bookingId}`, {
      method: 'PUT',
      token: lakshanaToken,
      body: { status: 'completed' },
    });
    assert.equal(founderAccept.status, 403);

    // Admin rejects Priya -> Priya is hidden from discovery
    const adminLogin = await api('/auth/login', {
      method: 'POST',
      body: { identifier: '9000000000', password: 'admin123' },
    });
    assert.equal(adminLogin.status, 200);
    const rejectRes = await api(`/users/admin/${priyaUserId}/verification`, {
      method: 'PUT',
      token: adminLogin.payload.session.access_token,
      body: { status: 'rejected' },
    });
    assert.equal(rejectRes.status, 200);

    const afterReject = await api('/mentors?includeAllDomains=true', { token: lakshanaToken });
    assert.ok(
      !afterReject.payload.mentors.some((m) => m.id === priyaMentorId),
      'Rejected mentor must not appear in discovery'
    );
  });

  console.log(`\nAll ${passed}/7 Cross-Account Backend E2E tests PASSED.`);
} finally {
  serverProc.kill();
  if (hadExistingDb && fs.existsSync(DB_BACKUP)) {
    fs.copyFileSync(DB_BACKUP, DB_PATH);
    fs.unlinkSync(DB_BACKUP);
  } else if (fs.existsSync(DB_PATH)) {
    fs.unlinkSync(DB_PATH);
  }
}
