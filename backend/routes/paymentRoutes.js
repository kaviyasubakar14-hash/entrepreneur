import express from 'express';
import crypto from 'node:crypto';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { createLocalizedNotification } from '../services/languageService.js';

const router = express.Router();

// Ephemeral server-only secret for signing simulated/sandbox verification HMAC tokens when live Razorpay keys are absent.
const SERVER_SANDBOX_SECRET =
  process.env.PAYMENT_SANDBOX_SECRET || crypto.randomBytes(32).toString('hex');

export function getPaymentGatewayStatus() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const configured =
    Boolean(keyId && keySecret) &&
    !/your_razorpay|placeholder|changeme/i.test(keyId + keySecret);

  return {
    configured,
    demoMode: !configured,
    keyId: configured ? keyId : null,
    webhookConfigured: Boolean(webhookSecret),
    provider: configured ? 'Razorpay' : 'Simulated Demo Payment',
    mode: configured
      ? keyId.startsWith('rzp_live_')
        ? 'live'
        : 'razorpay_test'
      : 'demo_simulated',
    label: configured ? 'Razorpay Checkout' : 'Simulated Demo Payment Mode (Active)',
    requiredEnvVars: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'],
  };
}

function getSigningSecret() {
  const status = getPaymentGatewayStatus();
  if (status.configured) return String(process.env.RAZORPAY_KEY_SECRET).trim();
  return SERVER_SANDBOX_SECRET;
}

function computeRazorpaySignature(orderId, paymentId, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

function verifyHmacHex(expectedHex, suppliedHex) {
  try {
    const a = Buffer.from(String(expectedHex || ''), 'hex');
    const b = Buffer.from(String(suppliedHex || ''), 'hex');
    if (!a.length || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

async function performGatewayRefund(payRow, amountInr, reason, meta = {}) {
  const gw = getPaymentGatewayStatus();
  let refundId = `rfnd_demo_${crypto.randomBytes(6).toString('hex')}`;

  if (
    gw.configured &&
    payRow?.gateway_payment_id &&
    !payRow.gateway_payment_id.startsWith('pay_sbx_') &&
    !payRow.gateway_payment_id.startsWith('pay_demo_')
  ) {
    try {
      const auth = Buffer.from(
        `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
      ).toString('base64');
      const rzpRes = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(payRow.gateway_payment_id)}/refund`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: payRow.amount_paise || Math.round(Number(amountInr || 0) * 100),
            notes: { reason, ...meta },
          }),
        }
      );
      const rzpJson = await rzpRes.json().catch(() => ({}));
      if (rzpRes.ok && rzpJson.id) {
        refundId = rzpJson.id;
      }
    } catch (err) {
      console.warn('[razorpay refund] fallback note:', err?.message || err);
    }
  }
  return refundId;
}

export async function processBookingRefund(booking, reason = 'Booking cancelled') {
  if (!booking || booking.payment_status !== 'paid') {
    return { refunded: false };
  }

  const now = new Date().toISOString();
  let payRow = null;
  if (booking.payment_id) {
    const { data } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('id', booking.payment_id)
      .maybeSingle();
    payRow = data;
    if (payRow?.status === 'refunded') {
      return { refunded: true, refundId: payRow.refund_id, payment: payRow };
    }
  }

  const refundId = await performGatewayRefund(payRow, booking.session_price, reason, {
    bookingId: booking.id,
  });

  if (booking.payment_id) {
    await supabaseAdmin
      .from('payments')
      .update({ status: 'refunded', refund_id: refundId, refunded_at: now })
      .eq('id', booking.payment_id);
  }

  const nextHistory = [
    ...(Array.isArray(booking.history) ? booking.history : []),
    {
      status: 'refunded',
      by: 'Demo Payment System',
      note: `Refund processed (${refundId}): ${reason}`,
      at: now,
    },
  ];

  await supabaseAdmin
    .from('mentor_requests')
    .update({ payment_status: 'refunded', history: nextHistory })
    .eq('id', booking.id);

  if (booking.founder_id) {
    await createLocalizedNotification(supabaseAdmin, {
      userId: booking.founder_id,
      templateKey: 'bookingRefunded',
      params: {
        bookingCode: booking.booking_code || booking.id,
        amount: booking.session_price || 0,
        refundId,
      },
    });
  }
  if (booking.mentor_user_id) {
    await createLocalizedNotification(supabaseAdmin, {
      userId: booking.mentor_user_id,
      templateKey: 'bookingRefunded',
      params: {
        bookingCode: booking.booking_code || booking.id,
        amount: booking.session_price || 0,
        refundId,
      },
    });
  }

  return { refunded: true, refundId };
}

export async function processOrderRefund(order, reason = 'Order cancelled') {
  if (!order || order.payment_status !== 'paid') {
    return { refunded: false };
  }

  const now = new Date().toISOString();
  let payRow = null;
  if (order.payment_id) {
    const { data } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('id', order.payment_id)
      .maybeSingle();
    payRow = data;
    if (payRow?.status === 'refunded') {
      return { refunded: true, refundId: payRow.refund_id, payment: payRow };
    }
  }

  const refundId = await performGatewayRefund(payRow, order.total_amount, reason, {
    orderId: order.id,
  });

  if (order.payment_id) {
    await supabaseAdmin
      .from('payments')
      .update({ status: 'refunded', refund_id: refundId, refunded_at: now })
      .eq('id', order.payment_id);
  }

  const nextHistory = [
    ...(Array.isArray(order.history) ? order.history : []),
    {
      status: 'refunded',
      by: 'Demo Payment System',
      note: `Refund processed (${refundId}): ${reason}`,
      at: now,
    },
  ];

  await supabaseAdmin
    .from('distributor_requests')
    .update({ payment_status: 'refunded', history: nextHistory })
    .eq('id', order.id);

  if (order.distributor_user_id) {
    await createLocalizedNotification(supabaseAdmin, {
      userId: order.distributor_user_id,
      templateKey: 'orderRefunded',
      params: {
        orderCode: order.request_code || order.id,
        amount: order.total_amount || 0,
        refundId,
      },
    });
  }
  if (order.founder_id) {
    await createLocalizedNotification(supabaseAdmin, {
      userId: order.founder_id,
      templateKey: 'orderRefunded',
      params: {
        orderCode: order.request_code || order.id,
        amount: order.total_amount || 0,
        refundId,
      },
    });
  }

  return { refunded: true, refundId };
}

function mapPaymentRow(p) {
  return {
    ...p,
    entityType: p.entity_type || (p.order_id ? 'distributor_order' : 'mentor_booking'),
    bookingId: p.booking_id || null,
    orderId: p.order_id || null,
    gatewayOrderId: p.gateway_order_id,
    gatewayPaymentId: p.gateway_payment_id || '',
    transactionId: p.transaction_id || '',
    amountInr: Number(p.amount_inr) || 0,
    amountPaise: Number(p.amount_paise) || 0,
    recipientName: p.recipient_name || '',
    paymentPurpose: p.payment_purpose || '',
    isDemo: p.is_demo !== undefined ? Boolean(p.is_demo) : p.gateway !== 'razorpay',
    failureReason: p.failure_reason || '',
    refundId: p.refund_id || '',
    verifiedAt: p.verified_at || null,
    createdAt: p.created_at,
  };
}

// GET /api/payments/config
router.get('/config', requireAuth, (_req, res) => {
  return res.json(getPaymentGatewayStatus());
});

// GET /api/payments/history
router.get('/history', requireAuth, async (req, res) => {
  try {
    const role = req.profile?.role;
    const userId = req.user.id;
    const { data, error } = await supabaseAdmin
      .from('payments')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });

    let myMentorId = null;
    let myDistId = null;
    if (role === 'mentor') {
      const { data: myMentor } = await supabaseAdmin
        .from('mentors')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle();
      myMentorId = myMentor?.id || null;
    } else if (role === 'distributor') {
      const { data: myDist } = await supabaseAdmin
        .from('distributors')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle();
      myDistId = myDist?.id || null;
    }

    const filtered = (data || []).filter((p) => {
      if (role === 'admin') return true;
      if (role === 'mentor') {
        return p.mentor_user_id === userId || (myMentorId && p.mentor_id === myMentorId);
      }
      if (role === 'distributor') {
        return p.distributor_user_id === userId || p.payer_user_id === userId || (myDistId && p.distributor_id === myDistId);
      }
      // Founder sees mentor booking payments they paid AND wholesale order payments they received
      return p.founder_id === userId || p.payer_user_id === userId || p.recipient_user_id === userId;
    });

    return res.json({ payments: filtered.map(mapPaymentRow) });
  } catch {
    return res.status(500).json({ error: 'Unable to fetch payment history.' });
  }
});

async function resolveDistributorForBuyer(userId, orderRow) {
  if (orderRow.distributor_user_id && orderRow.distributor_user_id === userId) return true;
  if (orderRow.distributor_id) {
    const { data: myDist } = await supabaseAdmin
      .from('distributors')
      .select('id, user_id')
      .eq('id', orderRow.distributor_id)
      .maybeSingle();
    if (myDist && myDist.user_id === userId) return true;
  }
  return false;
}

// Unified create-order handler for mentor bookings & distributor orders
async function handleCreatePaymentOrder(req, res) {
  try {
    const body = req.body || {};
    const entityType =
      body.entityType === 'distributor_order' || body.orderId
        ? 'distributor_order'
        : 'mentor_booking';

    const gw = getPaymentGatewayStatus();

    if (entityType === 'distributor_order') {
      const orderId = body.orderId || body.referenceId;
      if (!orderId) {
        return res.status(400).json({ error: 'orderId is required.' });
      }

      const { data: ord, error: oErr } = await supabaseAdmin
        .from('distributor_requests')
        .select('*')
        .eq('id', orderId)
        .maybeSingle();

      if (oErr || !ord || ord.request_type === 'enquiry') {
        return res.status(404).json({ error: 'Distributor order not found.' });
      }

      const isBuyer = req.profile?.role === 'admin' || (await resolveDistributorForBuyer(req.user.id, ord));
      if (!isBuyer) {
        return res.status(403).json({ error: 'Only the ordering distributor can pay for this order.' });
      }

      if (ord.payment_status === 'paid') {
        return res.status(409).json({
          error: 'Duplicate payment prevented: this order has already been paid.',
        });
      }

      const fStatus = ord.fulfilment_status || ord.request_status;
      if (['draft', 'submitted', 'pending', 'rejected', 'cancelled'].includes(fStatus)) {
        return res.status(400).json({
          error:
            fStatus === 'submitted' || fStatus === 'pending'
              ? 'Founder must accept this order before payment can proceed.'
              : `Order status (${fStatus}) is not eligible for payment.`,
        });
      }

      const amountInr = Math.max(0, Number(ord.total_amount) || 0);
      if (amountInr <= 0) {
        return res.status(400).json({ error: 'Invalid order total amount.' });
      }
      const amountPaise = Math.round(amountInr * 100);
      const orderCode = ord.request_code || ord.id;
      const recipientName = ord.founder_business || ord.founder_name || 'Founder Seller';
      const itemSummary = Array.isArray(ord.items) && ord.items.length
        ? ord.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')
        : 'Wholesale order';
      const paymentPurpose = `Wholesale Order ${orderCode} (${itemSummary})`;

      // Reuse active unverified 'created' order for identical amount if present
      const { data: existingCreated } = await supabaseAdmin
        .from('payments')
        .select('*')
        .eq('order_id', ord.id)
        .eq('status', 'created')
        .order('created_at', { ascending: false })
        .limit(1);

      let savedPayment = existingCreated?.[0];
      if (!savedPayment || Number(savedPayment.amount_paise) !== amountPaise) {
        const prefix = gw.configured ? 'order' : 'order_demo';
        const gatewayOrderId = gw.configured
          ? await createRealRazorpayOrder(amountPaise, orderCode, {
              orderId: ord.id,
              distributorUserId: req.user.id,
              founderId: ord.founder_id,
            })
          : `${prefix}_${crypto.randomBytes(8).toString('hex')}`;

        const { data: insertedPay, error: pErr } = await supabaseAdmin
          .from('payments')
          .insert({
            id: crypto.randomUUID(),
            entity_type: 'distributor_order',
            booking_id: null,
            order_id: ord.id,
            founder_id: ord.founder_id,
            mentor_id: null,
            mentor_user_id: null,
            distributor_id: ord.distributor_id,
            distributor_user_id: ord.distributor_user_id || req.user.id,
            payer_user_id: req.user.id,
            recipient_user_id: ord.founder_id,
            recipient_name: recipientName,
            payment_purpose: paymentPurpose,
            is_demo: !gw.configured,
            gateway: gw.configured ? 'razorpay' : 'demo_simulated',
            gateway_order_id: gatewayOrderId,
            amount_inr: amountInr,
            amount_paise: amountPaise,
            currency: 'INR',
            status: 'created',
          })
          .select()
          .single();

        if (pErr) return res.status(400).json({ error: pErr.message });
        savedPayment = insertedPay;
      }

      await supabaseAdmin
        .from('distributor_requests')
        .update({
          payment_id: savedPayment.id,
          payment_status: ord.payment_status === 'awaiting_payment' ? 'awaiting_payment' : 'created',
        })
        .eq('id', ord.id);

      return res.status(201).json({
        order: {
          paymentRecordId: savedPayment.id,
          gatewayOrderId: savedPayment.gateway_order_id,
          entityType: 'distributor_order',
          orderId: ord.id,
          referenceCode: orderCode,
          recipientName,
          paymentPurpose,
          amountInr,
          amountPaise,
          currency: 'INR',
          isDemo: !gw.configured,
        },
        gateway: gw,
      });
    }

    // Default: mentor_booking
    const bookingId = body.bookingId || body.referenceId;
    if (!bookingId) {
      return res.status(400).json({ error: 'bookingId is required.' });
    }

    const { data: booking, error: fetchErr } = await supabaseAdmin
      .from('mentor_requests')
      .select('*')
      .eq('id', bookingId)
      .maybeSingle();

    if (fetchErr || !booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (req.profile?.role !== 'admin' && booking.founder_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only pay for your own mentorship bookings.' });
    }
    if (booking.payment_status === 'paid' || booking.request_status === 'confirmed') {
      return res.status(409).json({
        error: 'Duplicate payment prevented: this booking has already been paid and confirmed.',
      });
    }
    if (booking.request_status !== 'accepted_awaiting_payment') {
      return res.status(400).json({
        error:
          booking.request_status === 'pending'
            ? 'Wait for the mentor to accept and provide meeting details before paying.'
            : `Booking status (${booking.request_status}) is not eligible for payment.`,
      });
    }

    const hasMeeting =
      (booking.meeting_mode === 'online' && Boolean(booking.meeting_url)) ||
      (booking.meeting_mode === 'in_person' &&
        Boolean(booking.meeting_venue_name && booking.meeting_address));

    if (!hasMeeting) {
      return res.status(400).json({
        error: 'Mentor must configure complete meeting details before payment can proceed.',
      });
    }

    const amountInr = Math.max(0, Number(booking.session_price) || 0);
    if (amountInr <= 0) {
      return res.status(400).json({ error: 'Invalid session fee amount.' });
    }
    const amountPaise = Math.round(amountInr * 100);
    const bookingCode = booking.booking_code || booking.id;
    const recipientName = booking.mentor_name || 'Mentor';
    const paymentPurpose = `Mentorship Session: ${booking.topic || bookingCode}`;

    // Reuse unverified open 'created' order if already created for the same booking & amount
    const { data: existingCreated } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('booking_id', booking.id)
      .eq('status', 'created')
      .order('created_at', { ascending: false })
      .limit(1);

    let savedPayment = existingCreated?.[0];
    if (!savedPayment || Number(savedPayment.amount_paise) !== amountPaise) {
      const gatewayOrderId = gw.configured
        ? await createRealRazorpayOrder(amountPaise, bookingCode, {
            bookingId: booking.id,
            founderId: booking.founder_id,
            mentorId: booking.mentor_id,
          })
        : `order_demo_${crypto.randomBytes(8).toString('hex')}`;

      const { data: insertedPay, error: pErr } = await supabaseAdmin
        .from('payments')
        .insert({
          id: crypto.randomUUID(),
          entity_type: 'mentor_booking',
          booking_id: booking.id,
          order_id: null,
          founder_id: booking.founder_id,
          mentor_id: booking.mentor_id,
          mentor_user_id: booking.mentor_user_id || null,
          distributor_id: null,
          distributor_user_id: null,
          payer_user_id: booking.founder_id,
          recipient_user_id: booking.mentor_user_id || null,
          recipient_name: recipientName,
          payment_purpose: paymentPurpose,
          is_demo: !gw.configured,
          gateway: gw.configured ? 'razorpay' : 'demo_simulated',
          gateway_order_id: gatewayOrderId,
          amount_inr: amountInr,
          amount_paise: amountPaise,
          currency: 'INR',
          status: 'created',
        })
        .select()
        .single();

      if (pErr) return res.status(400).json({ error: pErr.message });
      savedPayment = insertedPay;
    }

    await supabaseAdmin
      .from('mentor_requests')
      .update({
        payment_id: savedPayment.id,
        payment_status: 'order_created',
      })
      .eq('id', booking.id);

    return res.status(201).json({
      order: {
        paymentRecordId: savedPayment.id,
        gatewayOrderId: savedPayment.gateway_order_id,
        entityType: 'mentor_booking',
        bookingId: booking.id,
        bookingCode,
        referenceCode: bookingCode,
        recipientName,
        mentorName: recipientName,
        founderName: booking.founder_name,
        paymentPurpose,
        amountInr,
        amountPaise,
        currency: 'INR',
        isDemo: !gw.configured,
      },
      gateway: gw,
    });
  } catch (err) {
    console.error('[payments create-order] error:', err?.message || err);
    return res.status(502).json({ error: err?.message || 'Unable to initialize payment order.' });
  }
}

async function createRealRazorpayOrder(amountPaise, receiptCode, notes) {
  const auth = Buffer.from(
    `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
  ).toString('base64');

  const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: `udyora_${receiptCode}`.slice(0, 40),
      notes,
    }),
  });
  const rzpJson = await rzpRes.json().catch(() => ({}));
  if (!rzpRes.ok || !rzpJson.id) {
    throw new Error(rzpJson?.error?.description || 'Failed to create Razorpay order.');
  }
  return rzpJson.id;
}

// Unified verification & demo payment completion handler
async function handleVerifyOrCompletePayment(req, res) {
  try {
    const body = req.body || {};
    const entityType =
      body.entityType === 'distributor_order' || body.orderId
        ? 'distributor_order'
        : 'mentor_booking';

    const orderGatewayId = body.razorpay_order_id || body.gatewayOrderId;
    const action = body.sandboxAction || body.action || (req.path.includes('/demo/complete') ? 'succeed' : '');
    const gw = getPaymentGatewayStatus();
    const now = new Date().toISOString();

    if (entityType === 'distributor_order') {
      const orderId = body.orderId || body.referenceId;
      if (!orderId || !orderGatewayId) {
        return res.status(400).json({ error: 'orderId and gatewayOrderId are required.' });
      }

      const { data: ord } = await supabaseAdmin
        .from('distributor_requests')
        .select('*')
        .eq('id', orderId)
        .maybeSingle();

      if (!ord || ord.request_type === 'enquiry') {
        return res.status(404).json({ error: 'Order not found.' });
      }
      const isBuyer = req.profile?.role === 'admin' || (await resolveDistributorForBuyer(req.user.id, ord));
      if (!isBuyer) {
        return res.status(403).json({ error: 'Unauthorized order payment.' });
      }
      if (ord.payment_status === 'paid') {
        return res.status(409).json({
          error: 'Duplicate payment prevented: this order has already been paid.',
        });
      }

      const { data: paymentRow } = await supabaseAdmin
        .from('payments')
        .select('*')
        .eq('gateway_order_id', orderGatewayId)
        .eq('order_id', ord.id)
        .maybeSingle();

      if (!paymentRow) {
        return res.status(404).json({ error: 'Matching payment order not found.' });
      }
      if (paymentRow.status === 'paid') {
        return res.status(409).json({ error: 'Duplicate payment prevented: order already paid.' });
      }

      if (!gw.configured && action === 'fail') {
        const reason = String(body.failureReason || 'Simulated payment failure (Demo mode)').trim();
        await supabaseAdmin
          .from('payments')
          .update({ status: 'failed', failure_reason: reason })
          .eq('id', paymentRow.id);

        const nextHistory = [
          ...(Array.isArray(ord.history) ? ord.history : []),
          {
            status: 'payment_failed',
            by: 'Demo Payment System',
            note: `Demo payment failed: ${reason}`,
            at: now,
          },
        ];
        await supabaseAdmin
          .from('distributor_requests')
          .update({ payment_status: 'failed', history: nextHistory })
          .eq('id', ord.id);

        await createLocalizedNotification(supabaseAdmin, {
          userId: ord.distributor_user_id || req.user.id,
          templateKey: 'orderPaymentFailed',
          params: { orderCode: ord.request_code || ord.id, reason },
        });

        return res.status(402).json({ error: `Payment failed: ${reason}`, paymentStatus: 'failed' });
      }

      const secret = getSigningSecret();
      let paymentIdToVerify = String(body.razorpay_payment_id || '').trim();
      let signatureToVerify = String(body.razorpay_signature || '').trim();

      if (!gw.configured && action === 'succeed' && !signatureToVerify) {
        paymentIdToVerify = `pay_demo_${crypto.randomBytes(7).toString('hex')}`;
        signatureToVerify = computeRazorpaySignature(orderGatewayId, paymentIdToVerify, secret);
      }

      if (!paymentIdToVerify || !signatureToVerify) {
        await supabaseAdmin
          .from('payments')
          .update({ status: 'failed', failure_reason: 'Missing payment ID or signature' })
          .eq('id', paymentRow.id);
        return res.status(400).json({ error: 'Missing payment verification signature.' });
      }

      const expectedSignature = computeRazorpaySignature(orderGatewayId, paymentIdToVerify, secret);
      if (!verifyHmacHex(expectedSignature, signatureToVerify)) {
        await supabaseAdmin
          .from('payments')
          .update({ status: 'failed', failure_reason: 'Signature verification failed' })
          .eq('id', paymentRow.id);
        await supabaseAdmin
          .from('distributor_requests')
          .update({ payment_status: 'failed' })
          .eq('id', ord.id);
        return res.status(400).json({ error: 'Payment signature verification failed.' });
      }

      const txnId = paymentIdToVerify;
      const { data: verifiedPayment, error: pUpdErr } = await supabaseAdmin
        .from('payments')
        .update({
          status: 'paid',
          gateway_payment_id: paymentIdToVerify,
          gateway_signature: signatureToVerify,
          transaction_id: txnId,
          verified_at: now,
          is_demo: !gw.configured,
          failure_reason: '',
        })
        .eq('id', paymentRow.id)
        .select()
        .single();

      if (pUpdErr) return res.status(400).json({ error: pUpdErr.message });

      const currentFulfil = ord.fulfilment_status || 'accepted';
      const nextRequestStatus = ['processing', 'dispatched', 'delivered'].includes(currentFulfil)
        ? currentFulfil
        : 'paid';

      const nextHistory = [
        ...(Array.isArray(ord.history) ? ord.history : []),
        {
          status: 'paid',
          by: gw.configured ? 'Razorpay' : 'Demo Payment System',
          note: `${gw.configured ? 'Payment' : 'Demo payment'} verified ₹${ord.total_amount} (Txn: ${txnId}).`,
          at: now,
        },
      ];

      const { data: updatedOrder, error: oUpdErr } = await supabaseAdmin
        .from('distributor_requests')
        .update({
          payment_id: verifiedPayment.id,
          payment_status: 'paid',
          payment_transaction_id: txnId,
          paid_at: now,
          request_status: nextRequestStatus,
          history: nextHistory,
        })
        .eq('id', ord.id)
        .select()
        .single();

      if (oUpdErr) return res.status(400).json({ error: oUpdErr.message });

      // Notify Seller Founder and Buyer Distributor
      await createLocalizedNotification(supabaseAdmin, {
        userId: ord.founder_id,
        templateKey: 'orderPaid',
        params: {
          distributorName: ord.distributor_name || 'Distributor',
          orderCode: ord.request_code || ord.id,
          amount: ord.total_amount || 0,
          txnId,
        },
      });
      if (ord.distributor_user_id) {
        await createLocalizedNotification(supabaseAdmin, {
          userId: ord.distributor_user_id,
          templateKey: 'orderPaidBuyer',
          params: {
            orderCode: ord.request_code || ord.id,
            amount: ord.total_amount || 0,
            txnId,
          },
        });
      }

      return res.json({
        ok: true,
        isDemo: !gw.configured,
        payment: mapPaymentRow(verifiedPayment),
        order: updatedOrder,
      });
    }

    // Default: mentor_booking
    const bookingId = body.bookingId || body.referenceId;
    if (!bookingId || !orderGatewayId) {
      return res.status(400).json({ error: 'bookingId and razorpay_order_id are required.' });
    }

    const { data: booking } = await supabaseAdmin
      .from('mentor_requests')
      .select('*')
      .eq('id', bookingId)
      .maybeSingle();

    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (req.profile?.role !== 'admin' && booking.founder_id !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized payment verification.' });
    }
    if (booking.payment_status === 'paid' || booking.request_status === 'confirmed') {
      return res.status(409).json({
        error: 'Duplicate payment prevented: booking is already paid and confirmed.',
      });
    }

    const { data: paymentRow } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('gateway_order_id', orderGatewayId)
      .eq('booking_id', booking.id)
      .maybeSingle();

    if (!paymentRow) {
      return res.status(404).json({ error: 'Matching gateway payment order not found.' });
    }
    if (paymentRow.status === 'paid') {
      return res.status(409).json({ error: 'Duplicate payment prevented: order already verified.' });
    }

    if (!gw.configured && action === 'fail') {
      const reason = String(body.failureReason || 'Simulated payment failure (Demo mode)').trim();
      await supabaseAdmin
        .from('payments')
        .update({ status: 'failed', failure_reason: reason })
        .eq('id', paymentRow.id);

      const nextHistory = [
        ...(Array.isArray(booking.history) ? booking.history : []),
        {
          status: 'payment_failed',
          by: 'Demo Payment System',
          note: `Payment failed: ${reason}`,
          at: now,
        },
      ];
      await supabaseAdmin
        .from('mentor_requests')
        .update({ payment_status: 'failed', history: nextHistory })
        .eq('id', booking.id);

      await createLocalizedNotification(supabaseAdmin, {
        userId: booking.founder_id,
        templateKey: 'paymentFailed',
        params: {
          bookingCode: booking.booking_code || booking.id,
          reason,
        },
      });

      return res.status(402).json({ error: `Payment failed: ${reason}`, paymentStatus: 'failed' });
    }

    const secret = getSigningSecret();
    let paymentIdToVerify = String(body.razorpay_payment_id || '').trim();
    let signatureToVerify = String(body.razorpay_signature || '').trim();

    if (!gw.configured && action === 'succeed' && !signatureToVerify) {
      paymentIdToVerify = `pay_demo_${crypto.randomBytes(7).toString('hex')}`;
      signatureToVerify = computeRazorpaySignature(orderGatewayId, paymentIdToVerify, secret);
    }

    if (!paymentIdToVerify || !signatureToVerify) {
      await supabaseAdmin
        .from('payments')
        .update({ status: 'failed', failure_reason: 'Missing payment ID or signature' })
        .eq('id', paymentRow.id);
      await supabaseAdmin
        .from('mentor_requests')
        .update({ payment_status: 'failed' })
        .eq('id', booking.id);
      return res.status(400).json({ error: 'Missing payment signature for backend verification.' });
    }

    const expectedSignature = computeRazorpaySignature(orderGatewayId, paymentIdToVerify, secret);
    if (!verifyHmacHex(expectedSignature, signatureToVerify)) {
      await supabaseAdmin
        .from('payments')
        .update({
          status: 'failed',
          gateway_payment_id: paymentIdToVerify,
          failure_reason: 'Signature verification failed',
        })
        .eq('id', paymentRow.id);

      const nextHistory = [
        ...(Array.isArray(booking.history) ? booking.history : []),
        {
          status: 'payment_failed',
          by: 'Payment Security Guard',
          note: 'Rejected payment with invalid HMAC signature.',
          at: now,
        },
      ];
      await supabaseAdmin
        .from('mentor_requests')
        .update({ payment_status: 'failed', history: nextHistory })
        .eq('id', booking.id);

      await createLocalizedNotification(supabaseAdmin, {
        userId: booking.founder_id,
        templateKey: 'paymentFailed',
        params: {
          bookingCode: booking.booking_code || booking.id,
          reason: 'Invalid payment signature',
        },
      });

      return res.status(400).json({ error: 'Payment signature verification failed.' });
    }

    const hasMeeting =
      (booking.meeting_mode === 'online' && Boolean(booking.meeting_url)) ||
      (booking.meeting_mode === 'in_person' &&
        Boolean(booking.meeting_venue_name && booking.meeting_address));

    if (!hasMeeting) {
      return res.status(400).json({
        error: 'Booking cannot be confirmed without verified meeting details.',
      });
    }

    const txnId = paymentIdToVerify;
    const { data: verifiedPayment, error: updPayErr } = await supabaseAdmin
      .from('payments')
      .update({
        status: 'paid',
        gateway_payment_id: paymentIdToVerify,
        gateway_signature: signatureToVerify,
        transaction_id: txnId,
        verified_at: now,
        is_demo: !gw.configured,
        failure_reason: '',
      })
      .eq('id', paymentRow.id)
      .select()
      .single();

    if (updPayErr) return res.status(400).json({ error: updPayErr.message });

    const nextHistory = [
      ...(Array.isArray(booking.history) ? booking.history : []),
      {
        status: 'confirmed',
        by: gw.configured ? 'Payment Verification' : 'Demo Payment System',
        note: `${gw.configured ? 'Verified payment' : 'Demo payment verified'} ₹${booking.session_price} (Txn: ${txnId}). Booking confirmed.`,
        at: now,
      },
    ];

    const { data: updatedBooking, error: updBookErr } = await supabaseAdmin
      .from('mentor_requests')
      .update({
        request_status: 'confirmed',
        payment_id: verifiedPayment.id,
        payment_status: 'paid',
        payment_transaction_id: txnId,
        paid_at: now,
        history: nextHistory,
      })
      .eq('id', booking.id)
      .select()
      .single();

    if (updBookErr) return res.status(400).json({ error: updBookErr.message });

    await createLocalizedNotification(supabaseAdmin, {
      userId: booking.founder_id,
      templateKey: 'paymentSuccessFounder',
      params: {
        bookingCode: booking.booking_code || booking.id,
        amount: booking.session_price || 0,
        txnId,
      },
    });

    if (booking.mentor_user_id) {
      await createLocalizedNotification(supabaseAdmin, {
        userId: booking.mentor_user_id,
        templateKey: 'paymentSuccessMentor',
        params: {
          founderName: booking.founder_name || 'Founder',
          bookingCode: booking.booking_code || booking.id,
          amount: booking.session_price || 0,
          txnId,
        },
      });
    }

    return res.json({
      ok: true,
      isDemo: !gw.configured,
      payment: mapPaymentRow(verifiedPayment),
      booking: updatedBooking,
    });
  } catch (err) {
    console.error('[payments verify] error:', err?.message || err);
    return res.status(500).json({ error: 'Payment verification failed.' });
  }
}

router.post(
  '/razorpay/create-order',
  requireAuth,
  requireRole('founder', 'distributor', 'admin'),
  handleCreatePaymentOrder
);
router.post(
  '/demo/create-order',
  requireAuth,
  requireRole('founder', 'distributor', 'admin'),
  handleCreatePaymentOrder
);
router.post(
  '/razorpay/verify',
  requireAuth,
  requireRole('founder', 'distributor', 'admin'),
  handleVerifyOrCompletePayment
);
router.post(
  '/demo/complete',
  requireAuth,
  requireRole('founder', 'distributor', 'admin'),
  handleVerifyOrCompletePayment
);

// POST /api/payments/razorpay/refund
router.post(
  '/razorpay/refund',
  requireAuth,
  requireRole('founder', 'mentor', 'distributor', 'admin'),
  async (req, res) => {
    try {
      const { bookingId, orderId, reason = 'Cancelled transaction refund' } = req.body || {};
      if (orderId) {
        const { data: ord } = await supabaseAdmin
          .from('distributor_requests')
          .select('*')
          .eq('id', orderId)
          .maybeSingle();
        if (!ord) return res.status(404).json({ error: 'Order not found.' });
        const role = req.profile?.role;
        const isSeller = ord.founder_id === req.user.id;
        const isBuyer = ord.distributor_user_id === req.user.id;
        if (role !== 'admin' && !isSeller && !isBuyer) {
          return res.status(403).json({ error: 'Unauthorized order refund request.' });
        }
        if (ord.payment_status !== 'paid') {
          return res.status(400).json({ error: 'Only paid orders can be refunded.' });
        }
        const result = await processOrderRefund(ord, reason);
        return res.json({ ok: result.refunded, refundId: result.refundId });
      }

      if (!bookingId) return res.status(400).json({ error: 'bookingId or orderId is required.' });
      const { data: booking } = await supabaseAdmin
        .from('mentor_requests')
        .select('*')
        .eq('id', bookingId)
        .maybeSingle();

      if (!booking) return res.status(404).json({ error: 'Booking not found.' });

      const role = req.profile?.role;
      const isFounder = booking.founder_id === req.user.id;
      const isMentor = booking.mentor_user_id === req.user.id;
      if (role !== 'admin' && !isFounder && !isMentor) {
        return res.status(403).json({ error: 'Unauthorized refund request.' });
      }
      if (booking.payment_status !== 'paid') {
        return res.status(400).json({ error: 'Only paid bookings can be refunded.' });
      }

      const result = await processBookingRefund(booking, reason);
      return res.json({ ok: result.refunded, refundId: result.refundId });
    } catch {
      return res.status(500).json({ error: 'Refund processing failed.' });
    }
  }
);

// POST /api/payments/razorpay/webhook (Razorpay signed webhook handler)
router.post('/razorpay/webhook', async (req, res) => {
  try {
    const webhookSecret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret) {
      return res.status(503).json({ error: 'RAZORPAY_WEBHOOK_SECRET is not configured.' });
    }
    const sig = req.headers['x-razorpay-signature'];
    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(JSON.stringify(req.body || {}))
      .digest('hex');

    if (!verifyHmacHex(expected, sig)) {
      return res.status(400).json({ error: 'Invalid webhook signature.' });
    }

    const event = req.body?.event;
    const entity = req.body?.payload?.payment?.entity;
    if (event === 'payment.captured' && entity?.order_id) {
      const { data: payRow } = await supabaseAdmin
        .from('payments')
        .select('*')
        .eq('gateway_order_id', entity.order_id)
        .maybeSingle();

      if (payRow && payRow.status !== 'paid') {
        const now = new Date().toISOString();
        await supabaseAdmin
          .from('payments')
          .update({
            status: 'paid',
            gateway_payment_id: entity.id,
            transaction_id: entity.id,
            verified_at: now,
            is_demo: false,
          })
          .eq('id', payRow.id);
        if (payRow.booking_id) {
          await supabaseAdmin
            .from('mentor_requests')
            .update({
              request_status: 'confirmed',
              payment_status: 'paid',
              payment_transaction_id: entity.id,
              paid_at: now,
            })
            .eq('id', payRow.booking_id);
        }
        if (payRow.order_id) {
          await supabaseAdmin
            .from('distributor_requests')
            .update({
              payment_status: 'paid',
              payment_transaction_id: entity.id,
              paid_at: now,
            })
            .eq('id', payRow.order_id);
        }
      }
    }

    return res.json({ received: true });
  } catch {
    return res.status(500).json({ error: 'Webhook processing error.' });
  }
});

export default router;
