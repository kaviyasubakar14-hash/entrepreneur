import React, { useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { DEMO_USERS } from './data.js';
import {
  BOOKING_TRANSITIONS,
  ORDER_SYNC_EVENT,
  ORDER_TRANSITIONS,
  PAYMENT_BACKEND_ENDPOINTS,
  buildRazorpayOrderPayload,
  canTransitionBooking,
  canTransitionOrder,
  clearNetworkState,
  createNotification,
  emitOrderStatusChange,
  filterVisibleNotifications,
  getRazorpayConfigStatus,
  isSlotAvailable,
  isSlotInFuture,
  loadNetworkState,
  normalizeSlotKey,
  resolveDistributorProfileId,
  resolveMentorProfileId,
  saveNetworkState,
} from './storage.js';
import { NetworkShell } from './components.jsx';
import MentorDiscover from './MentorDiscover.jsx';
import MentorProfile from './MentorProfile.jsx';
import MentorWorkspace from './MentorWorkspace.jsx';
import DistributorDiscover from './DistributorDiscover.jsx';
import DistributorOrders from './DistributorOrders.jsx';

export const NETWORK_ROUTES = [
  '/mentor/discover',
  '/mentor/profile',
  '/mentor/bookings',
  '/mentor/sessions',
  '/mentor/earnings',
  '/distributor/discover',
  '/distributor/profile',
  '/distributor/orders',
  '/distributor/order-history',
];

export {
  ORDER_SYNC_EVENT,
  BOOKING_TRANSITIONS,
  ORDER_TRANSITIONS,
  PAYMENT_BACKEND_ENDPOINTS,
  buildRazorpayOrderPayload,
  getRazorpayConfigStatus,
  MentorDiscover,
  MentorProfile,
  MentorWorkspace,
  DistributorDiscover,
  DistributorOrders,
};

export function useNetworkState({
  currentUser = null,
  onOrderStatusChange,
  demoMode,
} = {}) {
  const isDemoMode = demoMode !== undefined ? Boolean(demoMode) : !currentUser;

  const [state, setState] = useState(() => loadNetworkState());
  const [toast, setToast] = useState(null);

  useEffect(() => {
    saveNetworkState(state);
  }, [state]);

  useEffect(() => {
    if (!toast) return undefined;
    const id = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Resolve authenticated identity & linked profile IDs without assuming user.id === profile.id.
  const currentIdentity = useMemo(() => {
    if (currentUser) {
      return {
        id: currentUser.id,
        name: currentUser.name || 'Udhyora User',
        business: currentUser.business || currentUser.companyName || '',
        email: currentUser.email || '',
        role: currentUser.role || 'founder',
        mentorProfileId: currentUser.mentorProfileId || null,
        distributorProfileId: currentUser.distributorProfileId || null,
      };
    }
    if (isDemoMode) {
      if (state.activeDemoRole === 'mentor') return DEMO_USERS.mentor;
      if (state.activeDemoRole === 'distributor') return DEMO_USERS.distributor;
      return DEMO_USERS[state.activeDemoFounderKey] || DEMO_USERS.founder;
    }
    return null;
  }, [currentUser, isDemoMode, state.activeDemoRole, state.activeDemoFounderKey]);

  const effectiveRole = currentIdentity?.role || 'founder';
  const activeMentorId = resolveMentorProfileId(currentUser, state, isDemoMode);
  const activeDistributorId = resolveDistributorProfileId(
    currentUser,
    state,
    isDemoMode
  );

  const demoRoleValue =
    state.activeDemoRole === 'founder'
      ? state.activeDemoFounderKey
      : state.activeDemoRole;

  const visibleNotifications = useMemo(
    () =>
      filterVisibleNotifications(state.notifications, {
        role: effectiveRole,
        userId: currentIdentity?.id,
        mentorProfileId: activeMentorId,
        distributorProfileId: activeDistributorId,
      }),
    [
      state.notifications,
      effectiveRole,
      currentIdentity?.id,
      activeMentorId,
      activeDistributorId,
    ]
  );

  const pushToast = (message, tone = 'success') => setToast({ message, tone });

  const setDemoAccount = (key) => {
    if (!isDemoMode) return;
    if (key === 'founder' || key === 'founder2') {
      setState((prev) => ({
        ...prev,
        activeDemoRole: 'founder',
        activeDemoFounderKey: key,
      }));
      pushToast(`Switched demo view to ${DEMO_USERS[key].name} (Founder).`, 'info');
      return;
    }
    if (key === 'mentor') {
      setState((prev) => ({ ...prev, activeDemoRole: 'mentor' }));
      pushToast(`Switched demo view to ${DEMO_USERS.mentor.name} (Mentor).`, 'info');
      return;
    }
    if (key === 'distributor') {
      setState((prev) => ({ ...prev, activeDemoRole: 'distributor' }));
      pushToast(
        `Switched demo view to ${DEMO_USERS.distributor.business} (Distributor).`,
        'info'
      );
    }
  };

  const resetDemoData = () => {
    if (!isDemoMode) return;
    const fresh = clearNetworkState();
    setState(fresh);
    pushToast('Prototype demo data reset to initial seed values.', 'info');
  };

  const markNotificationRead = (id) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    const allowedIds = new Set(visibleNotifications.map((n) => n.id));
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        allowedIds.has(n.id) ? { ...n, read: true } : n
      ),
    }));
  };

  const updateMentor = (mentorId, patch) => {
    if (effectiveRole !== 'mentor' || activeMentorId !== mentorId) {
      pushToast('You can only edit your own mentor profile.', 'error');
      return { ok: false, error: 'Not authorized to edit this mentor profile.' };
    }
    // Prevent self-approving verificationStatus from the mentor UI.
    const safePatch = { ...patch };
    delete safePatch.verificationStatus;
    delete safePatch.ownerUserId;
    delete safePatch.id;

    setState((prev) => ({
      ...prev,
      mentors: prev.mentors.map((m) =>
        m.id === mentorId ? { ...m, ...safePatch } : m
      ),
    }));
    pushToast('Mentor profile updated.');
    return { ok: true };
  };

  const addMentorSlot = (mentorId, { date, time }) => {
    if (effectiveRole !== 'mentor' || activeMentorId !== mentorId) {
      return { ok: false, error: 'You can only manage your own availability.' };
    }
    if (!isSlotInFuture(date, time)) {
      return { ok: false, error: 'Availability slots must be in the future.' };
    }
    const mentor = state.mentors.find((m) => m.id === mentorId);
    if (!mentor) return { ok: false, error: 'Mentor profile not found.' };

    const duplicate = mentor.availableSlots.some(
      (s) => normalizeSlotKey(s.date, s.time) === normalizeSlotKey(date, time)
    );
    if (duplicate) {
      return { ok: false, error: 'This date and time slot already exists.' };
    }

    setState((prev) => ({
      ...prev,
      mentors: prev.mentors.map((m) =>
        m.id !== mentorId
          ? m
          : {
              ...m,
              availableSlots: [
                ...m.availableSlots,
                {
                  id: `s-${Date.now()}-${Math.floor(Math.random() * 100)}`,
                  date,
                  time,
                  isBooked: false,
                },
              ],
            }
      ),
    }));
    pushToast(`Added availability slot for ${date} at ${time}.`);
    return { ok: true };
  };

  const removeMentorSlot = (mentorId, slotId) => {
    if (effectiveRole !== 'mentor' || activeMentorId !== mentorId) {
      pushToast('You can only manage your own availability.', 'error');
      return { ok: false, error: 'Not authorized.' };
    }
    const mentor = state.mentors.find((m) => m.id === mentorId);
    const slot = mentor?.availableSlots.find((s) => s.id === slotId);
    if (!slot) return { ok: false, error: 'Slot not found.' };
    if (slot.isBooked) {
      pushToast('Cannot remove a slot that has an active booking.', 'error');
      return { ok: false, error: 'Slot is currently reserved.' };
    }
    setState((prev) => ({
      ...prev,
      mentors: prev.mentors.map((m) =>
        m.id !== mentorId
          ? m
          : {
              ...m,
              availableSlots: m.availableSlots.filter((s) => s.id !== slotId),
            }
      ),
    }));
    pushToast('Availability slot removed.', 'info');
    return { ok: true };
  };

  const createBooking = ({ mentorId, date, time, topic, notes }) => {
    if (!currentIdentity?.id || effectiveRole === 'mentor') {
      return { ok: false, error: 'Only founders can create booking requests.' };
    }
    const mentor = state.mentors.find((m) => m.id === mentorId);
    if (!mentor || mentor.verificationStatus !== 'approved') {
      return { ok: false, error: 'Selected mentor is not verified for booking.' };
    }
    if (!isSlotInFuture(date, time)) {
      return { ok: false, error: 'Cannot book a past date or time slot.' };
    }
    if (!isSlotAvailable(mentor, state.bookings, date, time)) {
      return { ok: false, error: 'Selected slot is no longer available.' };
    }
    if (!topic || topic.trim().length < 5) {
      return { ok: false, error: 'Provide a session topic (at least 5 characters).' };
    }

    const id = `BK-${1000 + state.bookings.length + Math.floor(Math.random() * 90 + 10)}`;
    const targetKey = normalizeSlotKey(date, time);
    const newBooking = {
      id,
      bookingId: id,
      mentorId: mentor.id,
      mentorName: mentor.name,
      founderId: currentIdentity.id,
      founderName: currentIdentity.name,
      founderBusiness: currentIdentity.business || 'Udhyora Founder',
      date,
      time,
      topic: topic.trim(),
      notes: (notes || '').trim(),
      sessionPrice: mentor.sessionPrice,
      platformFee: 0,
      status: 'pending',
      paymentStatus: 'awaiting_backend',
      paymentReference: 'RAZORPAY_PENDING_BACKEND',
      review: null,
      createdAt: new Date().toISOString(),
      isDemo: isDemoMode,
    };

    const notif = createNotification({
      type: 'new_booking',
      title: 'New mentor booking request',
      message: `${currentIdentity.name} (${newBooking.founderBusiness}) requested ${id} on ${date} at ${time}.`,
      route: '/mentor/bookings',
      targetRole: 'mentor',
      targetProfileId: mentor.id,
    });

    setState((prev) => ({
      ...prev,
      bookings: [newBooking, ...prev.bookings],
      notifications: [notif, ...prev.notifications],
      mentors: prev.mentors.map((m) =>
        m.id !== mentor.id
          ? m
          : {
              ...m,
              availableSlots: m.availableSlots.map((s) =>
                normalizeSlotKey(s.date, s.time) === targetKey
                  ? { ...s, isBooked: true }
                  : s
              ),
            }
      ),
    }));
    pushToast(
      `Booking request ${id} submitted. Payment remains pending backend Razorpay integration.`
    );
    return { ok: true, booking: newBooking };
  };

  const updateBookingStatus = (bookingId, nextStatus) => {
    const existing = state.bookings.find((b) => b.id === bookingId);
    if (!existing) return { ok: false, error: 'Booking not found.' };

    if (!canTransitionBooking(existing.status, nextStatus)) {
      pushToast(
        `Invalid booking status change (${existing.status} → ${nextStatus}).`,
        'error'
      );
      return { ok: false, error: 'Invalid status transition.' };
    }

    // Strict ownership enforcement
    if (nextStatus === 'confirmed' || nextStatus === 'rejected' || nextStatus === 'completed') {
      if (effectiveRole !== 'mentor' || existing.mentorId !== activeMentorId) {
        pushToast('Only the assigned mentor can perform this action.', 'error');
        return { ok: false, error: 'Not authorized.' };
      }
    }
    if (nextStatus === 'cancelled') {
      const isOwningFounder =
        effectiveRole !== 'mentor' && existing.founderId === currentIdentity?.id;
      const isOwningMentor =
        effectiveRole === 'mentor' && existing.mentorId === activeMentorId;
      if (!isOwningFounder && !isOwningMentor) {
        pushToast('You can only cancel your own eligible bookings.', 'error');
        return { ok: false, error: 'Not authorized.' };
      }
    }

    const notifType =
      nextStatus === 'confirmed' || nextStatus === 'completed'
        ? 'booking_confirmed'
        : 'booking_cancelled';

    const notifTitle =
      nextStatus === 'confirmed'
        ? 'Booking confirmed'
        : nextStatus === 'completed'
          ? 'Session completed'
          : nextStatus === 'rejected'
            ? 'Booking rejected'
            : 'Booking cancelled';

    const notif = createNotification({
      type: notifType,
      title: notifTitle,
      message: `${existing.id} (${existing.mentorName} • ${existing.date} ${existing.time}) is now ${nextStatus}.`,
      route: nextStatus === 'completed' ? '/mentor/sessions' : '/mentor/bookings',
      targetRole: 'founder',
      targetUserId: existing.founderId,
    });

    const releaseSlot = nextStatus === 'cancelled' || nextStatus === 'rejected';
    const targetKey = normalizeSlotKey(existing.date, existing.time);

    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId ? { ...b, status: nextStatus } : b
      ),
      notifications: [notif, ...prev.notifications],
      mentors: !releaseSlot
        ? prev.mentors
        : prev.mentors.map((m) =>
            m.id !== existing.mentorId
              ? m
              : {
                  ...m,
                  availableSlots: m.availableSlots.map((s) =>
                    normalizeSlotKey(s.date, s.time) === targetKey
                      ? { ...s, isBooked: false }
                      : s
                  ),
                }
          ),
    }));

    pushToast(`Booking ${bookingId} updated to ${nextStatus}.`);
    return { ok: true };
  };

  const submitReview = (bookingId, { rating, comment }) => {
    const existing = state.bookings.find((b) => b.id === bookingId);
    if (!existing) return { ok: false, error: 'Booking not found.' };
    if (existing.founderId !== currentIdentity?.id) {
      return { ok: false, error: 'You can only review your own completed sessions.' };
    }
    if (existing.status !== 'completed') {
      return { ok: false, error: 'Only completed sessions can be reviewed.' };
    }
    if (existing.review) {
      return { ok: false, error: 'A review has already been submitted for this booking.' };
    }
    const numericRating = Number(rating);
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      return { ok: false, error: 'Rating must be between 1 and 5.' };
    }
    if (!comment || comment.trim().length < 5) {
      return { ok: false, error: 'Review must be at least 5 characters.' };
    }

    const review = {
      rating: numericRating,
      comment: comment.trim(),
      createdAt: new Date().toISOString(),
    };

    setState((prev) => {
      const targetBooking = prev.bookings.find((b) => b.id === bookingId);
      if (!targetBooking || targetBooking.review) return prev;
      const updatedBookings = prev.bookings.map((b) =>
        b.id === bookingId ? { ...b, review } : b
      );
      const updatedMentors = prev.mentors.map((m) => {
        if (m.id !== existing.mentorId) return m;
        const newCount = m.reviewCount + 1;
        const newRating = (m.rating * m.reviewCount + numericRating) / newCount;
        return {
          ...m,
          reviewCount: newCount,
          rating: Number(newRating.toFixed(1)),
        };
      });
      return {
        ...prev,
        bookings: updatedBookings,
        mentors: updatedMentors,
      };
    });
    pushToast('Review submitted and mentor rating updated.');
    return { ok: true };
  };

  const updateDistributor = (distributorId, patch) => {
    if (effectiveRole !== 'distributor' || activeDistributorId !== distributorId) {
      pushToast('You can only edit your own distributor profile.', 'error');
      return { ok: false, error: 'Not authorized to edit this distributor profile.' };
    }
    const safePatch = { ...patch };
    delete safePatch.verificationStatus;
    delete safePatch.ownerUserId;
    delete safePatch.id;

    setState((prev) => ({
      ...prev,
      distributors: prev.distributors.map((d) =>
        d.id === distributorId ? { ...d, ...safePatch } : d
      ),
    }));
    pushToast('Distributor profile updated.');
    return { ok: true };
  };

  const createEnquiry = ({ distributorId, distributorName, subject, message }) => {
    if (!currentIdentity?.id) return { ok: false, error: 'Sign in required.' };
    const newEnquiry = {
      id: `ENQ-${300 + state.enquiries.length + 1}`,
      distributorId,
      distributorName,
      senderId: currentIdentity.id,
      senderName: currentIdentity.name,
      senderEmail: currentIdentity.email || 'hidden@udhyora.example',
      subject,
      message,
      status: 'open',
      createdAt: new Date().toISOString(),
      isDemo: isDemoMode,
    };
    const notif = createNotification({
      type: 'new_order',
      title: 'Distributor enquiry received',
      message: `${currentIdentity.name} sent "${subject}".`,
      route: `/distributor/profile?id=${distributorId}`,
      targetRole: 'distributor',
      targetProfileId: distributorId,
    });
    setState((prev) => ({
      ...prev,
      enquiries: [newEnquiry, ...prev.enquiries],
      notifications: [notif, ...prev.notifications],
    }));
    pushToast(`Enquiry saved for ${distributorName}.`);
    return { ok: true, enquiry: newEnquiry };
  };

  const createOrder = ({ distributorId, deliveryDistrict, notes, items, totalAmount }) => {
    if (!currentIdentity?.id || effectiveRole === 'distributor') {
      return { ok: false, error: 'Only founders can create order requests.' };
    }
    const distributor = state.distributors.find((d) => d.id === distributorId);
    if (!distributor || distributor.verificationStatus !== 'approved') {
      return { ok: false, error: 'Selected distributor is not verified for orders.' };
    }
    if (!Array.isArray(items) || items.length === 0) {
      return { ok: false, error: 'Add at least one item before submitting.' };
    }

    const computedTotal = items.reduce(
      (sum, i) => sum + Number(i.quantity) * Number(i.unitPrice),
      0
    );
    const id = `ORD-${2050 + state.orders.length + Math.floor(Math.random() * 50)}`;
    const now = new Date().toISOString();
    const newOrder = {
      id,
      orderId: id,
      distributorId: distributor.id,
      distributorName: distributor.companyName,
      founderId: currentIdentity.id,
      founderName: currentIdentity.name,
      founderBusiness: currentIdentity.business || 'Udhyora Founder',
      deliveryDistrict,
      notes: (notes || '').trim(),
      items,
      totalAmount: computedTotal || totalAmount,
      status: 'pending',
      paymentStatus: 'awaiting_backend',
      paymentReference: 'RAZORPAY_PENDING_BACKEND',
      stockSyncStatus: 'awaiting_acceptance',
      lastStockEventId: null,
      createdAt: now,
      updatedAt: now,
      isDemo: isDemoMode,
    };
    const notif = createNotification({
      type: 'new_order',
      title: 'New distributor order request',
      message: `${newOrder.founderBusiness} placed ${id} for ${deliveryDistrict}.`,
      route: '/distributor/orders',
      targetRole: 'distributor',
      targetProfileId: distributor.id,
    });
    setState((prev) => ({
      ...prev,
      orders: [newOrder, ...prev.orders],
      notifications: [notif, ...prev.notifications],
    }));
    pushToast(`Order request ${id} submitted to ${distributor.companyName}.`);
    return { ok: true, order: newOrder };
  };

  const updateOrderStatus = (orderId, nextStatus) => {
    const existing = state.orders.find((o) => o.id === orderId);
    if (!existing) return { ok: false, error: 'Order not found.' };

    if (effectiveRole !== 'distributor' || existing.distributorId !== activeDistributorId) {
      pushToast('Only the assigned distributor can update this order.', 'error');
      return { ok: false, error: 'Not authorized to update this order.' };
    }

    if (!canTransitionOrder(existing.status, nextStatus)) {
      pushToast(
        `Invalid order status transition (${existing.status} → ${nextStatus}).`,
        'error'
      );
      return { ok: false, error: 'Invalid status transition.' };
    }

    const updatedOrder = {
      ...existing,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };

    const syncResult = emitOrderStatusChange(
      updatedOrder,
      existing.status,
      onOrderStatusChange,
      state.emittedStockEvents
    );

    let nextEmittedEvents = state.emittedStockEvents;
    if (!syncResult.skipped) {
      updatedOrder.stockSyncStatus =
        syncResult.stockAction === 'RESERVE_OR_DEDUCT'
          ? 'reserved_or_deducted'
          : syncResult.stockAction === 'RELEASE_STOCK'
            ? 'released'
            : existing.stockSyncStatus;
      updatedOrder.lastStockEventId = syncResult.eventId;
      nextEmittedEvents = [...state.emittedStockEvents, syncResult.eventId];
    } else if (nextStatus === 'rejected') {
      updatedOrder.stockSyncStatus = 'no_stock_deducted';
    }

    const notifType =
      nextStatus === 'accepted'
        ? 'order_accepted'
        : nextStatus === 'rejected'
          ? 'order_rejected'
          : 'order_status';

    const notifTitle =
      nextStatus === 'accepted'
        ? 'Order accepted by distributor'
        : nextStatus === 'rejected'
          ? 'Order rejected by distributor'
          : nextStatus === 'cancelled'
            ? 'Order cancelled'
            : `Order ${nextStatus}`;

    const stockNote = syncResult.skipped
      ? ' No additional stock change.'
      : ` Inventory event: ${syncResult.stockAction} (${syncResult.eventId}).`;

    const notif = createNotification({
      type: notifType,
      title: notifTitle,
      message: `${orderId} is now ${nextStatus}.${stockNote}`,
      route:
        nextStatus === 'delivered' ||
        nextStatus === 'rejected' ||
        nextStatus === 'cancelled'
          ? '/distributor/order-history'
          : '/distributor/orders',
      targetRole: 'founder',
      targetUserId: existing.founderId,
    });

    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
      emittedStockEvents: nextEmittedEvents,
      notifications: [notif, ...prev.notifications],
    }));

    pushToast(`Order ${orderId} updated to ${nextStatus}.${stockNote}`);
    return { ok: true, syncResult };
  };

  return {
    state,
    isDemoMode,
    currentIdentity,
    effectiveRole,
    activeMentorId,
    activeDistributorId,
    demoRoleValue,
    visibleNotifications,
    toast,
    dismissToast: () => setToast(null),
    setDemoAccount,
    resetDemoData,
    markNotificationRead,
    markAllNotificationsRead,
    updateMentor,
    addMentorSlot,
    removeMentorSlot,
    createBooking,
    updateBookingStatus,
    submitReview,
    updateDistributor,
    createEnquiry,
    createOrder,
    updateOrderStatus,
  };
}

/**
 * Drop-in route group for Kaviya's App.jsx.
 * Must be rendered inside the main application's <BrowserRouter> (creates no extra BrowserRouter).
 */
export function NetworkModule({
  currentUser = null,
  onOrderStatusChange,
  demoMode,
  withFallback = true,
  withShell = true,
}) {
  const net = useNetworkState({ currentUser, onOrderStatusChange, demoMode });
  const { state, effectiveRole, currentIdentity, isDemoMode } = net;

  const identityLabel = currentIdentity
    ? `${currentIdentity.name} (${effectiveRole})`
    : '';

  const shellProps = {
    demoMode: isDemoMode,
    activeRole: effectiveRole,
    demoRoleValue: net.demoRoleValue,
    onDemoRoleChange: net.setDemoAccount,
    identityLabel,
    notifications: net.visibleNotifications,
    onMarkNotificationRead: net.markNotificationRead,
    onMarkAllNotificationsRead: net.markAllNotificationsRead,
    onResetDemo: net.resetDemoData,
    toast: net.toast,
    onDismissToast: net.dismissToast,
  };

 const renderPage = (node) =>
  withShell ? (
    <NetworkShell {...shellProps}>{node}</NetworkShell>
  ) : (
    node
  );

  return (
    <Routes>
      <Route
        path="/mentor/discover"
        element={renderPage(
          <MentorDiscover
            mentors={state.mentors}
            bookings={state.bookings}
            activeRole={effectiveRole}
            demoMode={isDemoMode}
          />
        )}
      />
      <Route
        path="/mentor/profile"
        element={renderPage(
          <MentorProfile
            mentors={state.mentors}
            bookings={state.bookings}
            activeRole={effectiveRole}
            activeMentorId={net.activeMentorId}
            demoMode={isDemoMode}
            onUpdateMentor={net.updateMentor}
            onAddMentorSlot={net.addMentorSlot}
            onRemoveMentorSlot={net.removeMentorSlot}
          />
        )}
      />
      <Route
        path="/mentor/bookings"
        element={renderPage(
          <MentorWorkspace
            view="bookings"
            mentors={state.mentors}
            bookings={state.bookings}
            activeRole={effectiveRole}
            activeMentorId={net.activeMentorId}
            currentIdentity={currentIdentity}
            demoMode={isDemoMode}
            onCreateBooking={net.createBooking}
            onUpdateBookingStatus={net.updateBookingStatus}
            onSubmitReview={net.submitReview}
          />
        )}
      />
      <Route
        path="/mentor/sessions"
        element={renderPage(
          <MentorWorkspace
            view="sessions"
            mentors={state.mentors}
            bookings={state.bookings}
            activeRole={effectiveRole}
            activeMentorId={net.activeMentorId}
            currentIdentity={currentIdentity}
            demoMode={isDemoMode}
            onCreateBooking={net.createBooking}
            onUpdateBookingStatus={net.updateBookingStatus}
            onSubmitReview={net.submitReview}
          />
        )}
      />
      <Route
        path="/mentor/earnings"
        element={renderPage(
          <MentorWorkspace
            view="earnings"
            mentors={state.mentors}
            bookings={state.bookings}
            activeRole={effectiveRole}
            activeMentorId={net.activeMentorId}
            currentIdentity={currentIdentity}
            demoMode={isDemoMode}
            onCreateBooking={net.createBooking}
            onUpdateBookingStatus={net.updateBookingStatus}
            onSubmitReview={net.submitReview}
          />
        )}
      />
      <Route
        path="/distributor/discover"
        element={renderPage(
          <DistributorDiscover
            view="discover"
            distributors={state.distributors}
            products={state.products}
            enquiries={state.enquiries}
            activeRole={effectiveRole}
            activeDistributorId={net.activeDistributorId}
            currentIdentity={currentIdentity}
            demoMode={isDemoMode}
            onUpdateDistributor={net.updateDistributor}
            onCreateEnquiry={net.createEnquiry}
          />
        )}
      />
      <Route
        path="/distributor/profile"
        element={renderPage(
          <DistributorDiscover
            view="profile"
            distributors={state.distributors}
            products={state.products}
            enquiries={state.enquiries}
            activeRole={effectiveRole}
            activeDistributorId={net.activeDistributorId}
            currentIdentity={currentIdentity}
            demoMode={isDemoMode}
            onUpdateDistributor={net.updateDistributor}
            onCreateEnquiry={net.createEnquiry}
          />
        )}
      />
      <Route
        path="/distributor/orders"
        element={renderPage(
          <DistributorOrders
            view="orders"
            distributors={state.distributors}
            products={state.products}
            orders={state.orders}
            activeRole={effectiveRole}
            activeDistributorId={net.activeDistributorId}
            currentIdentity={currentIdentity}
            onCreateOrder={net.createOrder}
            onUpdateOrderStatus={net.updateOrderStatus}
          />
        )}
      />
      <Route
        path="/distributor/order-history"
        element={renderPage(
          <DistributorOrders
            view="history"
            distributors={state.distributors}
            products={state.products}
            orders={state.orders}
            activeRole={effectiveRole}
            activeDistributorId={net.activeDistributorId}
            currentIdentity={currentIdentity}
            onCreateOrder={net.createOrder}
            onUpdateOrderStatus={net.updateOrderStatus}
          />
        )}
      />
      {withFallback && (
        <Route path="*" element={<Navigate to="/mentor/discover" replace />} />
      )}
    </Routes>
  );
}

export default NetworkModule;
