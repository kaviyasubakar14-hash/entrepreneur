import {
  INITIAL_ENQUIRIES,
  INITIAL_PRODUCTS,
  buildInitialBookings,
  buildInitialDistributors,
  buildInitialMentors,
  buildInitialNotifications,
  buildInitialOrders,
} from './data.js';

// Preserve internal keys for backward compatibility across Udhyora modules.
export const STORAGE_KEY = 'udyora_network_v1';
export const ORDER_SYNC_EVENT = 'udyora:order-status-changed';

export const BOOKING_TRANSITIONS = {
  pending: ['accepted_awaiting_payment', 'confirmed', 'rejected', 'cancelled', 'reschedule_requested'],
  accepted_awaiting_payment: ['confirmed', 'cancelled', 'reschedule_requested'],
  confirmed: ['completed', 'cancelled', 'reschedule_requested'],
  reschedule_requested: ['pending', 'accepted_awaiting_payment', 'confirmed', 'cancelled'],
  completed: [],
  rejected: [],
  cancelled: [],
};

export const ORDER_TRANSITIONS = {
  draft: ['submitted', 'cancelled'],
  submitted: ['accepted', 'rejected', 'cancelled'],
  pending: ['accepted', 'rejected', 'cancelled'],
  accepted: ['processing', 'dispatched', 'cancelled'],
  awaiting_payment: ['processing', 'dispatched', 'cancelled'],
  paid: ['processing', 'dispatched', 'delivered', 'cancelled'],
  processing: ['dispatched', 'cancelled'],
  dispatched: ['delivered'],
  delivered: [],
  rejected: [],
  cancelled: [],
};

export function canTransitionBooking(fromStatus, toStatus) {
  const allowed = BOOKING_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

export function canTransitionOrder(fromStatus, toStatus) {
  const allowed = ORDER_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

export function getLocalTodayString() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isFutureDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return false;
  return dateStr >= getLocalTodayString();
}

export function parseSlotDateTime(dateStr, timeStr) {
  if (!dateStr) return null;
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [y, m, d] = parts;
  let hours = 23;
  let minutes = 59;

  if (timeStr && typeof timeStr === 'string') {
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (match) {
      hours = Number(match[1]);
      minutes = Number(match[2]);
      const meridiem = (match[3] || '').toUpperCase();
      if (meridiem === 'PM' && hours < 12) hours += 12;
      if (meridiem === 'AM' && hours === 12) hours = 0;
    }
  }
  return new Date(y, m - 1, d, hours, minutes, 0, 0);
}

export function isSlotInFuture(dateStr, timeStr) {
  const dt = parseSlotDateTime(dateStr, timeStr);
  if (!dt || Number.isNaN(dt.getTime())) return false;
  return dt.getTime() > Date.now();
}

export function normalizeSlotKey(date, time) {
  return `${String(date || '').trim()}|${String(time || '').trim().toLowerCase()}`;
}

export function isSlotAvailable(mentor, bookings, date, time) {
  if (!mentor || !isSlotInFuture(date, time)) return false;
  const targetKey = normalizeSlotKey(date, time);
  const slot = mentor.availableSlots.find(
    (s) => normalizeSlotKey(s.date, s.time) === targetKey
  );
  if (!slot || slot.isBooked) return false;
  const conflictingBooking = bookings.some(
    (b) =>
      b.mentorId === mentor.id &&
      (b.status === 'pending' ||
        b.status === 'accepted_awaiting_payment' ||
        b.status === 'confirmed' ||
        b.status === 'reschedule_requested') &&
      normalizeSlotKey(b.date, b.time) === targetKey
  );
  return !conflictingBooking;
}

export function getInitialState() {
  return {
    schemaVersion: 2,
    mentors: buildInitialMentors(),
    distributors: buildInitialDistributors(),
    products: INITIAL_PRODUCTS,
    bookings: buildInitialBookings(),
    orders: buildInitialOrders(),
    notifications: buildInitialNotifications(),
    enquiries: INITIAL_ENQUIRIES,
    emittedStockEvents: [
      'ORD-2041:accepted:RESERVE_OR_DEDUCT',
      'ORD-2034:accepted:RESERVE_OR_DEDUCT',
    ],
    // Used ONLY when demoMode is active without an authenticated currentUser.
    activeDemoRole: 'founder',
    activeDemoFounderKey: 'founder',
    activeMentorId: 'm1',
    activeDistributorId: 'd1',
  };
}

function migrateState(parsed) {
  const base = getInitialState();
  // Reset older v1 cached entries lacking owner/verification fields.
  if (!parsed || parsed.schemaVersion !== 2) {
    return base;
  }
  return {
    ...base,
    ...parsed,
    mentors: Array.isArray(parsed.mentors) ? parsed.mentors : base.mentors,
    distributors: Array.isArray(parsed.distributors)
      ? parsed.distributors
      : base.distributors,
    products: Array.isArray(parsed.products) ? parsed.products : base.products,
    bookings: Array.isArray(parsed.bookings) ? parsed.bookings : base.bookings,
    orders: Array.isArray(parsed.orders) ? parsed.orders : base.orders,
    notifications: Array.isArray(parsed.notifications)
      ? parsed.notifications
      : base.notifications,
    enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : base.enquiries,
    emittedStockEvents: Array.isArray(parsed.emittedStockEvents)
      ? parsed.emittedStockEvents
      : base.emittedStockEvents,
  };
}

export function loadNetworkState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getInitialState();
    const parsed = JSON.parse(raw);
    return migrateState(parsed);
  } catch {
    return getInitialState();
  }
}

export function saveNetworkState(state) {
  try {
    // Safety invariant: never persist card/payment secrets in localStorage.
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or restricted context errors in prototype mode.
  }
}

export function clearNetworkState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return getInitialState();
}

export function resolveMentorProfileId(currentUser, state, demoMode) {
  if (currentUser) {
    if (currentUser.role !== 'mentor') return null;
    if (currentUser.mentorProfileId) return currentUser.mentorProfileId;
    const owned = state.mentors.find((m) => m.ownerUserId === currentUser.id);
    return owned ? owned.id : null;
  }
  return demoMode ? state.activeMentorId : null;
}

export function resolveDistributorProfileId(currentUser, state, demoMode) {
  if (currentUser) {
    if (currentUser.role !== 'distributor') return null;
    if (currentUser.distributorProfileId) return currentUser.distributorProfileId;
    const owned = state.distributors.find((d) => d.ownerUserId === currentUser.id);
    return owned ? owned.id : null;
  }
  return demoMode ? state.activeDistributorId : null;
}

export function filterVisibleNotifications(
  notifications,
  { role, userId, mentorProfileId, distributorProfileId }
) {
  return notifications.filter((n) => {
    if (!n.targetRole && !n.targetUserId && !n.targetProfileId) return true;
    if (n.targetUserId && userId) return n.targetUserId === userId;
    if (role === 'mentor' && n.targetRole === 'mentor') {
      return !n.targetProfileId || n.targetProfileId === mentorProfileId;
    }
    if (role === 'distributor' && n.targetRole === 'distributor') {
      return !n.targetProfileId || n.targetProfileId === distributorProfileId;
    }
    return false;
  });
}

export function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatShortDate(isoOrDate) {
  if (!isoOrDate) return '—';
  const date = new Date(isoOrDate.length === 10 ? `${isoOrDate}T00:00:00` : isoOrDate);
  if (Number.isNaN(date.getTime())) return isoOrDate;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function createNotification({
  type,
  title,
  message,
  route,
  targetRole,
  targetUserId,
  targetProfileId,
}) {
  return {
    id: `n-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    type,
    title,
    message,
    route,
    targetRole: targetRole || null,
    targetUserId: targetUserId || null,
    targetProfileId: targetProfileId || null,
    read: false,
    createdAt: new Date().toISOString(),
  };
}

// Coordination contract with Madhu's Inventory module.
// Keeps existing ORDER_SYNC_EVENT name ('udyora:order-status-changed') for backward compatibility.
export function getStockActionForTransition(previousStatus, nextStatus) {
  if (previousStatus === 'pending' && nextStatus === 'accepted') {
    return 'RESERVE_OR_DEDUCT';
  }
  if (previousStatus === 'accepted' && nextStatus === 'cancelled') {
    return 'RELEASE_STOCK';
  }
  // Pending rejections, dispatches, and deliveries do NOT deduct stock again.
  return 'NONE';
}

export function getOrderSyncEventId(orderId, nextStatus, stockAction) {
  return `${orderId}:${nextStatus}:${stockAction}`;
}

export function emitOrderStatusChange(
  order,
  previousStatus,
  onOrderStatusChange,
  emittedEventIds = []
) {
  const stockAction = getStockActionForTransition(previousStatus, order.status);
  const eventId = getOrderSyncEventId(order.id, order.status, stockAction);

  if (stockAction === 'NONE') {
    return { skipped: true, reason: 'NO_STOCK_CHANGE', eventId, stockAction };
  }

  if (emittedEventIds.includes(eventId)) {
    return { skipped: true, reason: 'DUPLICATE_EVENT', eventId, stockAction };
  }

  const payload = {
    eventId,
    orderId: order.id,
    distributorId: order.distributorId,
    previousStatus,
    nextStatus: order.status,
    stockAction,
    items: order.items.map((item) => ({
      productId: item.productId,
      sku: item.sku,
      quantity: item.quantity,
    })),
    timestamp: new Date().toISOString(),
    source: 'udyora-network-module',
  };

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(ORDER_SYNC_EVENT, { detail: payload }));
  }
  if (typeof onOrderStatusChange === 'function') {
    onOrderStatusChange(payload);
  }
  return { skipped: false, ...payload };
}

// Backend-ready Razorpay integration interface.
// Intentionally does NOT accept or store card details, secrets, or fake real charges.
export const PAYMENT_STATUS_META = {
  pending: {
    label: 'Pending Payment',
    shortLabel: 'Pending',
    description:
      'Complete demo payment via backend verification to confirm.',
  },
  awaiting_payment: {
    label: 'Awaiting Payment',
    shortLabel: 'Awaiting Payment',
    description:
      'Agreed order terms require demo/gateway payment before dispatch.',
  },
  awaiting_backend: {
    label: 'Simulated Demo Payment Ready',
    shortLabel: 'Demo Mode Ready',
    description:
      'Demo payment orders and verification execute securely via the backend server.',
  },
  created: {
    label: 'Created',
    shortLabel: 'Created',
    description: 'Payment order created on the server; click Complete Demo Payment to finish.',
  },
  order_created: {
    label: 'Created',
    shortLabel: 'Created',
    description: 'Payment order created on the server; awaiting payment completion.',
  },
  paid: {
    label: 'Paid (Demo Verified)',
    shortLabel: 'Paid',
    description: 'Payment verified and recorded permanently on the backend.',
  },
  verified_paid: {
    label: 'Paid & Verified',
    shortLabel: 'Paid',
    description: 'Signature verified via backend.',
  },
  failed: {
    label: 'Payment Failed',
    shortLabel: 'Failed',
    description: 'Previous payment attempt failed. You can retry checkout.',
  },
  refunded: {
    label: 'Refunded',
    shortLabel: 'Refunded',
    description: 'Refund confirmed and recorded by backend.',
  },
  not_required: {
    label: 'Pay Per Terms',
    shortLabel: 'Net / COD Terms',
    description: 'Deferred payment terms agreed between buyer and seller.',
  },
};

export const PAYMENT_BACKEND_ENDPOINTS = {
  createOrder: 'POST /api/payments/razorpay/create-order',
  completeDemo: 'POST /api/payments/demo/complete',
  verifySignature: 'POST /api/payments/razorpay/verify',
  webhook: 'POST /api/payments/razorpay/webhook',
  refund: 'POST /api/payments/razorpay/refund',
};

export function getRazorpayConfigStatus(serverConfig = null) {
  if (serverConfig && typeof serverConfig === 'object') {
    return {
      configured: Boolean(serverConfig.configured),
      demoMode: Boolean(serverConfig.demoMode ?? !serverConfig.configured),
      mode:
        serverConfig.label ||
        (serverConfig.configured
          ? 'Razorpay Checkout Ready'
          : 'Simulated Demo Payment Mode (Active)'),
    };
  }
  const keyConfigured =
    typeof import.meta !== 'undefined' &&
    Boolean(import.meta.env && import.meta.env.VITE_RAZORPAY_KEY_ID);
  const apiBaseConfigured =
    typeof import.meta !== 'undefined' &&
    Boolean(import.meta.env && import.meta.env.VITE_API_BASE_URL);

  return {
    configured: keyConfigured && apiBaseConfigured,
    demoMode: !(keyConfigured && apiBaseConfigured),
    keyConfigured,
    apiBaseConfigured,
    mode:
      keyConfigured && apiBaseConfigured
        ? 'Razorpay Checkout Ready'
        : 'Simulated Demo Payment Mode (Active)',
  };
}

export function buildRazorpayOrderPayload({
  referenceId,
  referenceType,
  amountInInr,
  customerName,
}) {
  return {
    referenceId,
    referenceType, // 'mentor_booking' | 'distributor_order'
    amountPaise: Math.round((Number(amountInInr) || 0) * 100),
    currency: 'INR',
    receipt: `udhyora_${referenceId}`,
    notes: {
      customerName: customerName || 'Udhyora User',
      environment: 'prototype_prepared',
    },
    endpoint: '/api/payments/razorpay/create-order',
    verifyEndpoint: '/api/payments/razorpay/verify',
  };
}
