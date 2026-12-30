import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { DEMO_USERS } from './data.js';
import { apiRequest, getAccessToken } from '../../services/apiClient.js';
import {
  BOOKING_TRANSITIONS,
  ORDER_SYNC_EVENT,
  ORDER_TRANSITIONS,
  PAYMENT_BACKEND_ENDPOINTS,
  buildRazorpayOrderPayload,
  clearNetworkState,
  emitOrderStatusChange,
  filterVisibleNotifications,
  getInitialState,
  getRazorpayConfigStatus,
  loadNetworkState,
  resolveDistributorProfileId,
  resolveMentorProfileId,
} from './storage.js';
import { NetworkShell } from './components.jsx';
import MentorDiscover from './MentorDiscover.jsx';
import MentorProfile from './MentorProfile.jsx';
import MentorWorkspace from './MentorWorkspace.jsx';
import DistributorDiscover from './DistributorDiscover.jsx';
import DistributorFounderDiscovery from './DistributorFounderDiscovery.jsx';
import DistributorOrders from './DistributorOrders.jsx';
import {
  MentorDashboardView,
  MentorStartupProgressView,
} from './MentorHubDashboard.jsx';
import {
  DistributorCatalogueView,
  DistributorDashboardView,
} from './DistributorHubDashboard.jsx';
import { AccessDeniedView } from '../../components/Layout.jsx';
import { NotFoundPage } from '../../pages/AdminAndModules.jsx';

export const NETWORK_ROUTES = [
  '/mentor-hub',
  '/mentor/dashboard',
  '/mentor/discover',
  '/mentor/profile',
  '/mentor/bookings',
  '/mentor/sessions',
  '/mentor/mentees',
  '/mentor/earnings',
  '/distributor-hub',
  '/distributor/dashboard',
  '/distributor/founders',
  '/distributor/discover',
  '/distributor/profile',
  '/distributor/catalogue',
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

function createEmptyNetworkState() {
  return {
    schemaVersion: 2,
    mentors: [],
    mentorDomainCounts: {},
    totalEligibleMentors: 0,
    distributors: [],
    founderSellers: [],
    sellerProducts: [],
    products: [],
    bookings: [],
    payments: [],
    paymentConfig: null,
    orders: [],
    notifications: [],
    enquiries: [],
    emittedStockEvents: [],
    activeDemoRole: 'founder',
    activeDemoFounderKey: 'founder',
    activeMentorId: null,
    activeDistributorId: null,
  };
}

export function useNetworkState({
  currentUser = null,
  onOrderStatusChange,
  demoMode,
} = {}) {
  const isDemoMode = demoMode !== undefined ? Boolean(demoMode) : !currentUser;

  const [state, setState] = useState(() =>
    isDemoMode ? loadNetworkState() : createEmptyNetworkState()
  );
  const [loading, setLoading] = useState(() => !isDemoMode && Boolean(currentUser));
  const [toast, setToast] = useState(null);

  const pushToast = useCallback(
    (message, tone = 'success') => setToast({ message, tone }),
    []
  );

  useEffect(() => {
    if (!toast) return undefined;
    const id = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(id);
  }, [toast]);

  const refreshFromBackend = useCallback(async () => {
    if (isDemoMode || !currentUser || !getAccessToken()) return;
    setLoading(true);
    try {
      const [mRes, mrRes, payRes, payCfgRes, dRes, fRes, drRes, nRes] = await Promise.all([
        apiRequest('/mentors?includeAllDomains=true').catch((e) => {
          console.error('[network] /mentors failed:', e?.message || e);
          return { mentors: [], domainCounts: {}, totalEligible: 0 };
        }),
        apiRequest('/mentor-requests').catch((e) => {
          console.error('[network] /mentor-requests failed:', e?.message || e);
          return { bookings: [] };
        }),
        apiRequest('/payments/history').catch(() => ({ payments: [] })),
        apiRequest('/payments/config').catch(() => null),
        apiRequest('/distributors?includeAllDomains=true').catch((e) => {
          console.error('[network] /distributors failed:', e?.message || e);
          return { distributors: [], products: [] };
        }),
        apiRequest('/distributors/founders?includeAllDomains=true').catch(() => ({
          founders: [],
          products: [],
        })),
        apiRequest('/distributor-requests').catch((e) => {
          console.error('[network] /distributor-requests failed:', e?.message || e);
          return { enquiries: [], orders: [] };
        }),
        apiRequest('/notifications').catch(() => ({ notifications: [] })),
      ]);

      setState((prev) => ({
        ...prev,
        mentors: mRes.mentors || [],
        mentorDomainCounts: mRes.domainCounts || {},
        totalEligibleMentors: mRes.totalEligible ?? (mRes.mentors || []).length,
        bookings: mrRes.bookings || [],
        payments: payRes.payments || [],
        paymentConfig: payCfgRes,
        distributors: dRes.distributors || [],
        founderSellers: fRes.founders || [],
        sellerProducts: fRes.products || [],
        products: dRes.products || [],
        enquiries: drRes.enquiries || [],
        orders: drRes.orders || [],
        notifications: (nRes.notifications || []).map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          read: Boolean(n.is_read),
          createdAt: n.created_at,
        })),
      }));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('udyora:notifications-updated'));
      }
    } catch (err) {
      console.error('[network] failed to load database state:', err?.message || err);
    } finally {
      setLoading(false);
    }
  }, [isDemoMode, currentUser?.id]);

  useEffect(() => {
    if (!isDemoMode && currentUser) {
      refreshFromBackend();
    } else if (isDemoMode) {
      setState(loadNetworkState());
    }
  }, [isDemoMode, currentUser?.id, refreshFromBackend]);

  const currentIdentity = useMemo(() => {
    if (currentUser) {
      return {
        id: currentUser.id,
        name: currentUser.name || 'Udhyora User',
        business: currentUser.business || currentUser.companyName || '',
        email: currentUser.email || '',
        role: currentUser.role || 'founder',
        city: currentUser.city || '',
        district: currentUser.district || '',
        state: currentUser.state || '',
        verificationStatus: currentUser.verificationStatus || 'verified',
        details: currentUser.details || {},
        businessDomain:
          currentUser.details?.businessDomain || currentUser.details?.industry || '',
        secondaryDomains: Array.isArray(currentUser.details?.secondaryDomains)
          ? currentUser.details.secondaryDomains
          : [],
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

  const visibleNotifications = useMemo(() => {
    if (!isDemoMode) return state.notifications || [];
    return filterVisibleNotifications(state.notifications, {
      role: effectiveRole,
      userId: currentIdentity?.id,
      mentorProfileId: activeMentorId,
      distributorProfileId: activeDistributorId,
    });
  }, [
    isDemoMode,
    state.notifications,
    effectiveRole,
    currentIdentity?.id,
    activeMentorId,
    activeDistributorId,
  ]);

  const setDemoAccount = (key) => {
    if (!isDemoMode) return;
    if (key === 'founder' || key === 'founder2') {
      setState((prev) => ({
        ...prev,
        activeDemoRole: 'founder',
        activeDemoFounderKey: key,
      }));
    } else if (key === 'mentor' || key === 'distributor') {
      setState((prev) => ({ ...prev, activeDemoRole: key }));
    }
  };

  const resetDemoData = () => {
    if (!isDemoMode) return;
    setState(clearNetworkState() || getInitialState());
  };

  const markNotificationRead = async (id) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    }));
    if (!isDemoMode && getAccessToken()) {
      apiRequest(`/notifications/${id}/read`, { method: 'PUT' }).catch(() => {});
    }
  };

  const markAllNotificationsRead = async () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    if (!isDemoMode && getAccessToken()) {
      apiRequest('/notifications/read-all', { method: 'PUT' }).catch(() => {});
    }
  };

  const fetchMentorsByFilters = useCallback(
    async ({
      domain = 'All',
      verificationStatus = 'all',
      expertise = 'All',
      language = 'All',
      location = 'All',
      search = '',
    } = {}) => {
      if (isDemoMode || !getAccessToken()) {
        return {
          mentors: state.mentors || [],
          domainCounts: state.mentorDomainCounts || {},
          totalEligible: (state.mentors || []).filter((m) => m.verificationStatus !== 'rejected').length,
        };
      }
      const params = new URLSearchParams();
      if (!domain || domain === 'All') {
        params.set('includeAllDomains', 'true');
      } else {
        params.set('domain', domain);
      }
      if (verificationStatus && verificationStatus !== 'all') {
        params.set('verificationStatus', verificationStatus);
      }
      if (expertise && expertise !== 'All') params.set('expertise', expertise);
      if (language && language !== 'All') params.set('language', language);
      if (location && location !== 'All') params.set('location', location);
      if (search && search.trim()) params.set('search', search.trim());

      const res = await apiRequest(`/mentors?${params.toString()}`);
      return {
        mentors: res.mentors || [],
        domainCounts: res.domainCounts || {},
        totalEligible: res.totalEligible ?? (res.mentors || []).length,
      };
    },
    [isDemoMode, state.mentors, state.mentorDomainCounts]
  );

  const updateMentor = async (mentorId, patch) => {
    if (effectiveRole !== 'mentor' || activeMentorId !== mentorId) {
      pushToast('You can only edit your own mentor profile.', 'error');
      return { ok: false, error: 'Not authorized to edit this mentor profile.' };
    }
    try {
      const res = await apiRequest('/mentors/me', {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      if (res.mentor) {
        setState((prev) => ({
          ...prev,
          mentors: prev.mentors.map((m) => (m.id === res.mentor.id ? res.mentor : m)),
        }));
      }
      pushToast('Mentor profile updated and saved.');
      return { ok: true, mentor: res.mentor };
    } catch (err) {
      pushToast(err.message || 'Failed to update mentor profile.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const addMentorSlot = async (mentorId, { date, time }) => {
    if (effectiveRole !== 'mentor' || activeMentorId !== mentorId) {
      return { ok: false, error: 'You can only manage your own availability.' };
    }
    try {
      const res = await apiRequest('/mentors/me/slots', {
        method: 'POST',
        body: JSON.stringify({ date, time }),
      });
      if (res.mentor) {
        setState((prev) => ({
          ...prev,
          mentors: prev.mentors.map((m) => (m.id === res.mentor.id ? res.mentor : m)),
        }));
      }
      pushToast(`Added availability slot for ${date} at ${time}.`);
      return { ok: true };
    } catch (err) {
      pushToast(err.message || 'Unable to add slot.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const removeMentorSlot = async (mentorId, slotId) => {
    if (effectiveRole !== 'mentor' || activeMentorId !== mentorId) {
      pushToast('You can only manage your own availability.', 'error');
      return { ok: false, error: 'Not authorized.' };
    }
    try {
      const res = await apiRequest(`/mentors/me/slots/${slotId}`, { method: 'DELETE' });
      if (res.mentor) {
        setState((prev) => ({
          ...prev,
          mentors: prev.mentors.map((m) => (m.id === res.mentor.id ? res.mentor : m)),
        }));
      }
      pushToast('Availability slot removed.', 'info');
      return { ok: true };
    } catch (err) {
      pushToast(err.message || 'Unable to remove slot.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const createBooking = async ({ mentorId, date, time, topic, notes }) => {
    if (!currentIdentity?.id || effectiveRole === 'mentor') {
      return { ok: false, error: 'Only founders can create booking requests.' };
    }
    try {
      const res = await apiRequest('/mentor-requests', {
        method: 'POST',
        body: JSON.stringify({ mentorId, date, time, topic, notes }),
      });
      await refreshFromBackend();
      pushToast(
        `Booking request ${res.booking?.bookingId || ''} saved to database.`
      );
      return { ok: true, booking: res.booking };
    } catch (err) {
      pushToast(err.message || 'Unable to submit booking.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const updateBookingStatus = async (bookingId, nextStatus, extraPayload = {}) => {
    try {
      await apiRequest(`/mentor-requests/${bookingId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus, ...extraPayload }),
      });
      await refreshFromBackend();
      pushToast(`Booking updated to ${nextStatus.replace(/_/g, ' ')}.`);
      return { ok: true };
    } catch (err) {
      pushToast(err.message || 'Unable to update booking status.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const acceptBookingWithMeeting = async (bookingId, meetingData) => {
    try {
      await apiRequest(`/mentor-requests/${bookingId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'accepted_awaiting_payment', ...meetingData }),
      });
      await refreshFromBackend();
      pushToast('Booking accepted with meeting details. Payment requested from founder.');
      return { ok: true };
    } catch (err) {
      pushToast(err.message || 'Unable to accept booking.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const updateBookingMeeting = async (bookingId, meetingData) => {
    try {
      await apiRequest(`/mentor-requests/${bookingId}/meeting`, {
        method: 'PUT',
        body: JSON.stringify(meetingData),
      });
      await refreshFromBackend();
      pushToast('Meeting details saved and founder notified.');
      return { ok: true };
    } catch (err) {
      pushToast(err.message || 'Unable to save meeting details.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const requestBookingReschedule = async (bookingId, payload) => {
    try {
      await apiRequest(`/mentor-requests/${bookingId}/reschedule`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await refreshFromBackend();
      pushToast('Reschedule request sent.');
      return { ok: true };
    } catch (err) {
      pushToast(err.message || 'Unable to request reschedule.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const decideBookingReschedule = async (bookingId, decision) => {
    try {
      await apiRequest(`/mentor-requests/${bookingId}/reschedule-decision`, {
        method: 'PUT',
        body: JSON.stringify({ decision }),
      });
      await refreshFromBackend();
      pushToast(`Reschedule request ${decision}d.`);
      return { ok: true };
    } catch (err) {
      pushToast(err.message || 'Unable to process reschedule.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const createPaymentOrder = async (bookingOrPayload) => {
    try {
      const body =
        typeof bookingOrPayload === 'object' && bookingOrPayload !== null
          ? bookingOrPayload
          : { entityType: 'mentor_booking', bookingId: bookingOrPayload };

      const res = await apiRequest('/payments/demo/create-order', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (body.entityType === 'mentor_booking' && body.bookingId) {
        setState((prev) => ({
          ...prev,
          bookings: prev.bookings.map((b) =>
            b.id === body.bookingId
              ? {
                  ...b,
                  paymentId: res?.order?.paymentRecordId || b.paymentId,
                  paymentStatus:
                    b.paymentStatus === 'paid' ? 'paid' : 'order_created',
                }
              : b
          ),
        }));
      }
      refreshFromBackend().catch(() => {});
      return { ok: true, order: res.order, gateway: res.gateway };
    } catch (err) {
      return { ok: false, error: err.message || 'Unable to create payment order.' };
    }
  };

  const verifyBookingPayment = async (payload) => {
    try {
      const endpoint =
        payload?.razorpay_signature || state.paymentConfig?.configured
          ? '/payments/razorpay/verify'
          : '/payments/demo/complete';
      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await refreshFromBackend();
      pushToast(
        payload?.entityType === 'distributor_order'
          ? 'Demo payment completed and recorded permanently!'
          : 'Demo payment completed! Mentorship session is now Confirmed.'
      );
      return {
        ok: true,
        payment: res.payment,
        booking: res.booking,
        order: res.order,
      };
    } catch (err) {
      await refreshFromBackend();
      pushToast(err.message || 'Payment verification failed.', 'error');
      return { ok: false, error: err.message || 'Payment failed.' };
    }
  };

  const submitReview = async (bookingId, { rating, comment }) => {
    try {
      await apiRequest(`/mentor-requests/${bookingId}/review`, {
        method: 'POST',
        body: JSON.stringify({ rating, comment }),
      });
      await refreshFromBackend();
      pushToast('Review saved and mentor rating updated.');
      return { ok: true };
    } catch (err) {
      pushToast(err.message || 'Unable to submit review.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const updateDistributor = async (distributorId, patch) => {
    if (effectiveRole !== 'distributor' || activeDistributorId !== distributorId) {
      pushToast('You can only edit your own distributor profile.', 'error');
      return { ok: false, error: 'Not authorized to edit this distributor profile.' };
    }
    try {
      const res = await apiRequest('/distributors/me', {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      if (res.distributor) {
        setState((prev) => ({
          ...prev,
          distributors: prev.distributors.map((d) =>
            d.id === res.distributor.id ? res.distributor : d
          ),
        }));
      }
      pushToast('Distributor profile updated and saved.');
      return { ok: true, distributor: res.distributor };
    } catch (err) {
      pushToast(err.message || 'Unable to update distributor profile.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const createEnquiry = async ({ distributorId, distributorName, subject, message }) => {
    if (!currentIdentity?.id) return { ok: false, error: 'Sign in required.' };
    try {
      const res = await apiRequest('/distributor-requests', {
        method: 'POST',
        body: JSON.stringify({
          requestType: 'enquiry',
          distributorId,
          subject,
          message,
        }),
      });
      await refreshFromBackend();
      pushToast(`Enquiry sent to ${distributorName} and saved permanently.`);
      return { ok: true, enquiry: res.enquiry };
    } catch (err) {
      pushToast(err.message || 'Unable to submit enquiry.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const updateEnquiryStatus = async (enquiryId, status, responseNote = '') => {
    try {
      await apiRequest(`/distributor-requests/${enquiryId}`, {
        method: 'PUT',
        body: JSON.stringify({ status, responseNote }),
      });
      await refreshFromBackend();
      pushToast(`Enquiry status updated to ${status}.`);
      return { ok: true };
    } catch (err) {
      pushToast(err.message || 'Unable to update enquiry status.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const createOrder = async ({
    founderId,
    deliveryDistrict,
    deliveryInstructions,
    notes,
    paymentTerms,
    items,
    totalAmount,
    saveAsDraft,
    idempotencyKey,
  }) => {
    if (!currentIdentity?.id || (effectiveRole !== 'distributor' && effectiveRole !== 'admin')) {
      return {
        ok: false,
        error: 'Wholesale purchase orders must be placed by an authenticated Distributor.',
      };
    }
    try {
      const res = await apiRequest('/distributor-requests', {
        method: 'POST',
        body: JSON.stringify({
          requestType: 'order',
          founderId,
          deliveryDistrict,
          deliveryInstructions: deliveryInstructions || notes || '',
          paymentTerms,
          items,
          totalAmount,
          saveAsDraft: Boolean(saveAsDraft),
          idempotencyKey,
        }),
      });
      await refreshFromBackend();
      pushToast(
        saveAsDraft
          ? `Order draft ${res.order?.orderId || ''} saved.`
          : `Order ${res.order?.orderId || ''} submitted to Founder Seller.`
      );
      return { ok: true, order: res.order };
    } catch (err) {
      pushToast(err.message || 'Unable to submit order request.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const updateOrderStatus = async (orderId, nextStatus, extraPayload = {}) => {
    const existing = state.orders.find((o) => o.id === orderId);
    const body =
      typeof extraPayload === 'string'
        ? { status: nextStatus, responseNote: extraPayload }
        : { status: nextStatus, ...extraPayload };
    try {
      const res = await apiRequest(`/distributor-requests/${orderId}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      });
      if (existing && res.order) {
        emitOrderStatusChange(
          res.order,
          existing.status,
          onOrderStatusChange,
          state.emittedStockEvents
        );
      }
      await refreshFromBackend();
      pushToast(
        `Order ${existing?.orderId || ''} updated (${nextStatus.replace(/_/g, ' ')}).`
      );
      return { ok: true };
    } catch (err) {
      pushToast(err.message || 'Unable to update order status.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const addDistributorProduct = async (distributorId, payload) => {
    if (effectiveRole !== 'distributor' || activeDistributorId !== distributorId) {
      return { ok: false, error: 'Only the owning distributor can manage this catalogue.' };
    }
    try {
      const res = await apiRequest('/distributors/me/products', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await refreshFromBackend();
      pushToast(`Added "${payload.name}" to your catalogue.`);
      return { ok: true, product: res.product };
    } catch (err) {
      pushToast(err.message || 'Unable to add catalogue SKU.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const updateDistributorProduct = async (productId, payload) => {
    if (effectiveRole !== 'distributor') return { ok: false };
    try {
      const res = await apiRequest(`/distributors/me/products/${productId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      await refreshFromBackend();
      pushToast('Catalogue product updated.');
      return { ok: true, product: res.product };
    } catch (err) {
      pushToast(err.message || 'Unable to update product.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const removeDistributorProduct = async (distributorId, productId) => {
    if (effectiveRole !== 'distributor' || activeDistributorId !== distributorId) {
      return { ok: false };
    }
    try {
      await apiRequest(`/distributors/me/products/${productId}`, { method: 'DELETE' });
      await refreshFromBackend();
      pushToast('Product removed from catalogue.', 'info');
      return { ok: true };
    } catch (err) {
      pushToast(err.message || 'Unable to remove product.', 'error');
      return { ok: false, error: err.message };
    }
  };

  return {
    state,
    loading,
    isDemoMode,
    currentIdentity,
    effectiveRole,
    activeMentorId,
    activeDistributorId,
    demoRoleValue,
    visibleNotifications,
    toast,
    dismissToast: () => setToast(null),
    refreshFromBackend,
    fetchMentorsByFilters,
    setDemoAccount,
    resetDemoData,
    markNotificationRead,
    markAllNotificationsRead,
    updateMentor,
    addMentorSlot,
    removeMentorSlot,
    createBooking,
    updateBookingStatus,
    acceptBookingWithMeeting,
    updateBookingMeeting,
    requestBookingReschedule,
    decideBookingReschedule,
    createPaymentOrder,
    verifyBookingPayment,
    submitReview,
    updateDistributor,
    createEnquiry,
    updateEnquiryStatus,
    addDistributorProduct,
    updateDistributorProduct,
    removeDistributorProduct,
    createOrder,
    updateOrderStatus,
  };
}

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

  const renderPage = (node, allowedRoles = null) => {
    if (
      !isDemoMode &&
      Array.isArray(allowedRoles) &&
      !allowedRoles.includes(effectiveRole)
    ) {
      return withShell ? (
        <NetworkShell {...shellProps}>
          <AccessDeniedView allowedRoles={allowedRoles} />
        </NetworkShell>
      ) : (
        <AccessDeniedView allowedRoles={allowedRoles} />
      );
    }
    return withShell ? (
      <NetworkShell {...shellProps}>
        {node}
      </NetworkShell>
    ) : (
      <div>
        {net.toast && (
          <div
            role="status"
            className={`mb-4 rounded-md border px-4 py-2.5 text-sm flex items-center justify-between gap-2 ${
              net.toast.tone === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-[#E8EFE9] border-[#789783]/40 text-[#24332B]'
            }`}
          >
            <span>{net.toast.message}</span>
            <button
              type="button"
              onClick={net.dismissToast}
              className="text-xs font-medium underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
        {node}
      </div>
    );
  };

  const activeMentorObj =
    state.mentors.find((m) => m.id === net.activeMentorId) || null;
  const activeDistributorObj =
    state.distributors.find((d) => d.id === net.activeDistributorId) || null;

  return (
    <Routes>
      {/* Dedicated Mentor Hub (Mentor + Admin only) */}
      <Route
        path="/mentor-hub"
        element={renderPage(
          <MentorDashboardView
            mentor={activeMentorObj}
            bookings={state.bookings}
            notifications={net.visibleNotifications}
            currentIdentity={currentIdentity}
            onUpdateBookingStatus={net.updateBookingStatus}
            onAcceptWithMeeting={net.acceptBookingWithMeeting}
            onUpdateMeeting={net.updateBookingMeeting}
            onRequestReschedule={net.requestBookingReschedule}
            onDecideReschedule={net.decideBookingReschedule}
          />,
          ['mentor', 'admin']
        )}
      />
      <Route
        path="/mentor/dashboard"
        element={renderPage(
          <MentorDashboardView
            mentor={activeMentorObj}
            bookings={state.bookings}
            notifications={net.visibleNotifications}
            currentIdentity={currentIdentity}
            onUpdateBookingStatus={net.updateBookingStatus}
            onAcceptWithMeeting={net.acceptBookingWithMeeting}
            onUpdateMeeting={net.updateBookingMeeting}
            onRequestReschedule={net.requestBookingReschedule}
            onDecideReschedule={net.decideBookingReschedule}
          />,
          ['mentor', 'admin']
        )}
      />
      <Route
        path="/mentor/mentees"
        element={renderPage(
          <MentorStartupProgressView
            mentor={activeMentorObj}
            bookings={state.bookings}
          />,
          ['mentor', 'admin']
        )}
      />

      {/* Founder-facing Mentor Discovery */}
      <Route
        path="/mentor/discover"
        element={renderPage(
          <MentorDiscover
            mentors={state.mentors}
            domainCounts={state.mentorDomainCounts}
            totalEligibleMentors={state.totalEligibleMentors}
            bookings={state.bookings}
            activeRole={effectiveRole}
            founderDomain={currentIdentity?.businessDomain || ''}
            founderSecondaryDomains={currentIdentity?.secondaryDomains || []}
            demoMode={isDemoMode}
            onFetchMentors={net.fetchMentorsByFilters}
          />,
          ['founder', 'admin']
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
          />,
          ['founder', 'mentor', 'admin']
        )}
      />
      <Route
        path="/mentor/bookings"
        element={renderPage(
          <MentorWorkspace
            view="bookings"
            mentors={state.mentors}
            bookings={state.bookings}
            payments={state.payments}
            paymentConfig={state.paymentConfig}
            activeRole={effectiveRole}
            activeMentorId={net.activeMentorId}
            currentIdentity={currentIdentity}
            demoMode={isDemoMode}
            onCreateBooking={net.createBooking}
            onUpdateBookingStatus={net.updateBookingStatus}
            onAcceptWithMeeting={net.acceptBookingWithMeeting}
            onUpdateMeeting={net.updateBookingMeeting}
            onRequestReschedule={net.requestBookingReschedule}
            onDecideReschedule={net.decideBookingReschedule}
            onCreatePaymentOrder={net.createPaymentOrder}
            onVerifyPayment={net.verifyBookingPayment}
            onSubmitReview={net.submitReview}
          />,
          ['founder', 'mentor', 'admin']
        )}
      />
      <Route
        path="/mentor/sessions"
        element={renderPage(
          <MentorWorkspace
            view="sessions"
            mentors={state.mentors}
            bookings={state.bookings}
            payments={state.payments}
            paymentConfig={state.paymentConfig}
            activeRole={effectiveRole}
            activeMentorId={net.activeMentorId}
            currentIdentity={currentIdentity}
            demoMode={isDemoMode}
            onCreateBooking={net.createBooking}
            onUpdateBookingStatus={net.updateBookingStatus}
            onAcceptWithMeeting={net.acceptBookingWithMeeting}
            onUpdateMeeting={net.updateBookingMeeting}
            onRequestReschedule={net.requestBookingReschedule}
            onDecideReschedule={net.decideBookingReschedule}
            onCreatePaymentOrder={net.createPaymentOrder}
            onVerifyPayment={net.verifyBookingPayment}
            onSubmitReview={net.submitReview}
          />,
          ['founder', 'mentor', 'admin']
        )}
      />
      <Route
        path="/mentor/earnings"
        element={renderPage(
          <MentorWorkspace
            view="earnings"
            mentors={state.mentors}
            bookings={state.bookings}
            payments={state.payments}
            paymentConfig={state.paymentConfig}
            activeRole={effectiveRole}
            activeMentorId={net.activeMentorId}
            currentIdentity={currentIdentity}
            demoMode={isDemoMode}
            onCreateBooking={net.createBooking}
            onUpdateBookingStatus={net.updateBookingStatus}
            onAcceptWithMeeting={net.acceptBookingWithMeeting}
            onUpdateMeeting={net.updateBookingMeeting}
            onRequestReschedule={net.requestBookingReschedule}
            onDecideReschedule={net.decideBookingReschedule}
            onCreatePaymentOrder={net.createPaymentOrder}
            onVerifyPayment={net.verifyBookingPayment}
            onSubmitReview={net.submitReview}
          />,
          ['founder', 'mentor', 'admin']
        )}
      />

      {/* Dedicated Distributor Hub (Distributor + Admin only) */}
      <Route
        path="/distributor-hub"
        element={renderPage(
          <DistributorDashboardView
            distributor={activeDistributorObj}
            founderSellers={state.founderSellers}
            sellerProducts={state.sellerProducts}
            orders={state.orders}
            enquiries={state.enquiries}
            notifications={net.visibleNotifications}
            currentIdentity={currentIdentity}
            onUpdateEnquiryStatus={net.updateEnquiryStatus}
          />,
          ['distributor', 'admin']
        )}
      />
      <Route
        path="/distributor/dashboard"
        element={renderPage(
          <DistributorDashboardView
            distributor={activeDistributorObj}
            founderSellers={state.founderSellers}
            sellerProducts={state.sellerProducts}
            orders={state.orders}
            enquiries={state.enquiries}
            notifications={net.visibleNotifications}
            currentIdentity={currentIdentity}
            onUpdateEnquiryStatus={net.updateEnquiryStatus}
          />,
          ['distributor', 'admin']
        )}
      />
      <Route
        path="/distributor/founders"
        element={renderPage(
          <DistributorFounderDiscovery
            founderSellers={state.founderSellers}
            sellerProducts={state.sellerProducts}
            distributor={activeDistributorObj}
            paymentConfig={state.paymentConfig}
            onCreateOrder={net.createOrder}
          />,
          ['distributor', 'admin']
        )}
      />
      <Route
        path="/distributor/catalogue"
        element={renderPage(
          <DistributorCatalogueView
            distributor={activeDistributorObj}
            products={state.products}
            onAddProduct={net.addDistributorProduct}
            onUpdateProduct={net.updateDistributorProduct}
            onRemoveProduct={net.removeDistributorProduct}
          />,
          ['distributor', 'admin']
        )}
      />

      {/* Founder-facing Distributor Discovery */}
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
            founderDomain={currentIdentity?.businessDomain || ''}
            founderSecondaryDomains={currentIdentity?.secondaryDomains || []}
            demoMode={isDemoMode}
            onUpdateDistributor={net.updateDistributor}
            onCreateEnquiry={net.createEnquiry}
          />,
          ['founder', 'admin']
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
            founderDomain={currentIdentity?.businessDomain || ''}
            founderSecondaryDomains={currentIdentity?.secondaryDomains || []}
            demoMode={isDemoMode}
            onUpdateDistributor={net.updateDistributor}
            onCreateEnquiry={net.createEnquiry}
          />,
          ['founder', 'distributor', 'admin']
        )}
      />
      <Route
        path="/distributor/orders"
        element={renderPage(
          <DistributorOrders
            view="orders"
            distributors={state.distributors}
            founderSellers={state.founderSellers}
            sellerProducts={state.sellerProducts}
            products={state.products}
            orders={state.orders}
            enquiries={state.enquiries}
            payments={state.payments}
            paymentConfig={state.paymentConfig}
            activeRole={effectiveRole}
            activeDistributorId={net.activeDistributorId}
            currentIdentity={currentIdentity}
            onCreateOrder={net.createOrder}
            onUpdateOrderStatus={net.updateOrderStatus}
            onUpdateEnquiryStatus={net.updateEnquiryStatus}
            onCreatePaymentOrder={net.createPaymentOrder}
            onVerifyPayment={net.verifyBookingPayment}
          />,
          ['founder', 'distributor', 'admin']
        )}
      />
      <Route
        path="/distributor/order-history"
        element={renderPage(
          <DistributorOrders
            view="history"
            distributors={state.distributors}
            founderSellers={state.founderSellers}
            sellerProducts={state.sellerProducts}
            products={state.products}
            orders={state.orders}
            payments={state.payments}
            paymentConfig={state.paymentConfig}
            activeRole={effectiveRole}
            activeDistributorId={net.activeDistributorId}
            currentIdentity={currentIdentity}
            onCreateOrder={net.createOrder}
            onUpdateOrderStatus={net.updateOrderStatus}
          />,
          ['founder', 'distributor', 'admin']
        )}
      />
      {withFallback ? (
        <Route path="*" element={<Navigate to="/mentor/discover" replace />} />
      ) : (
        <Route path="*" element={<NotFoundPage />} />
      )}
    </Routes>
  );
}

export default NetworkModule;
