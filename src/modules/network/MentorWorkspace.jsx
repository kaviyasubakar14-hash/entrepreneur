import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  CreditCard,
  ExternalLink,
  IndianRupee,
  MapPin,
  Star,
  Video,
  X,
} from 'lucide-react';
import {
  canTransitionBooking,
  formatCurrency,
  formatShortDate,
  isSlotAvailable,
  isSlotInFuture,
  normalizeSlotKey,
} from './storage.js';
import {
  ConfirmModal,
  EmptyState,
  PaymentSummaryPanel,
  SectionHeader,
  StatusBadge,
} from './components.jsx';
import {
  BookingDetailsPanel,
  MeetingConfigModal,
  RazorpayCheckoutModal,
  RescheduleModal,
} from './MentorshipBookingModals.jsx';

export default function MentorWorkspace({
  view,
  mentors = [],
  bookings = [],
  payments = [],
  paymentConfig = null,
  activeRole,
  activeMentorId,
  currentIdentity,
  demoMode,
  onCreateBooking,
  onUpdateBookingStatus,
  onAcceptWithMeeting,
  onUpdateMeeting,
  onRequestReschedule,
  onDecideReschedule,
  onCreatePaymentOrder,
  onVerifyPayment,
  onSubmitReview,
}) {
  if (activeRole === 'mentor' && !activeMentorId) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="No mentor profile linked to this account"
        description="Your authenticated mentor user needs a mentorProfileId mapped by Udhyora Admin before accessing bookings, sessions, or earnings."
      />
    );
  }

  if (view === 'sessions') {
    return (
      <MentorSessionsView
        mentors={mentors}
        bookings={bookings}
        activeRole={activeRole}
        activeMentorId={activeMentorId}
        currentIdentity={currentIdentity}
        onUpdateBookingStatus={onUpdateBookingStatus}
        onRequestReschedule={onRequestReschedule}
        onDecideReschedule={onDecideReschedule}
        onSubmitReview={onSubmitReview}
      />
    );
  }

  if (view === 'earnings') {
    return (
      <MentorEarningsView
        mentors={mentors}
        bookings={bookings}
        payments={payments}
        paymentConfig={paymentConfig}
        activeRole={activeRole}
        activeMentorId={activeMentorId}
        currentIdentity={currentIdentity}
        demoMode={demoMode}
      />
    );
  }

  return (
    <MentorBookingsView
      mentors={mentors}
      bookings={bookings}
      payments={payments}
      activeRole={activeRole}
      activeMentorId={activeMentorId}
      currentIdentity={currentIdentity}
      paymentConfig={paymentConfig}
      onCreateBooking={onCreateBooking}
      onUpdateBookingStatus={onUpdateBookingStatus}
      onAcceptWithMeeting={onAcceptWithMeeting}
      onUpdateMeeting={onUpdateMeeting}
      onRequestReschedule={onRequestReschedule}
      onDecideReschedule={onDecideReschedule}
      onCreatePaymentOrder={onCreatePaymentOrder}
      onVerifyPayment={onVerifyPayment}
    />
  );
}

function MentorBookingsView({
  mentors,
  bookings,
  payments = [],
  paymentConfig = null,
  activeRole,
  activeMentorId,
  currentIdentity,
  onCreateBooking,
  onUpdateBookingStatus,
  onAcceptWithMeeting,
  onUpdateMeeting,
  onRequestReschedule,
  onDecideReschedule,
  onCreatePaymentOrder,
  onVerifyPayment,
}) {
  const [searchParams] = useSearchParams();
  const approvedMentors = useMemo(
    () => mentors.filter((m) => m.verificationStatus !== 'rejected'),
    [mentors]
  );

  const paramMentorId = searchParams.get('mentorId') || '';
  const paramBookingId = searchParams.get('bookingId') || '';
  const paramDate = searchParams.get('date') || '';
  const paramTime = searchParams.get('time') || '';

  const defaultMentorId = useMemo(() => {
    if (paramMentorId && approvedMentors.some((m) => m.id === paramMentorId)) {
      return paramMentorId;
    }
    const founderDomain = String(currentIdentity?.businessDomain || '').trim().toLowerCase();
    if (founderDomain) {
      const domainMatch = approvedMentors.find(
        (m) =>
          (m.domainIds || [m.businessDomain]).some(
            (d) => String(d || '').toLowerCase() === founderDomain
          )
      );
      if (domainMatch) return domainMatch.id;
    }
    return approvedMentors[0]?.id || '';
  }, [paramMentorId, approvedMentors, currentIdentity?.businessDomain]);

  const [selectedMentorId, setSelectedMentorId] = useState(defaultMentorId);
  const [slotKey, setSlotKey] = useState('');
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [pendingAction, setPendingAction] = useState(null);

  const [selectedBookingId, setSelectedBookingId] = useState(paramBookingId || '');
  const [meetingModalState, setMeetingModalState] = useState({
    open: false,
    booking: null,
    mode: 'accept',
  });
  const [checkoutBooking, setCheckoutBooking] = useState(null);
  const [rescheduleBooking, setRescheduleBooking] = useState(null);

  useEffect(() => {
    if (paramMentorId && approvedMentors.some((m) => m.id === paramMentorId)) {
      setSelectedMentorId(paramMentorId);
    } else if (!selectedMentorId && defaultMentorId) {
      setSelectedMentorId(defaultMentorId);
    }
  }, [paramMentorId, defaultMentorId, approvedMentors, selectedMentorId]);

  const selectedMentor =
    approvedMentors.find((m) => m.id === selectedMentorId) || approvedMentors[0];

  const mentorFutureSlots = useMemo(() => {
    if (!selectedMentor) return [];
    return (selectedMentor.availableSlots || [])
      .filter((s) => isSlotInFuture(s.date, s.time))
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [selectedMentor]);

  useEffect(() => {
    if (!selectedMentor) {
      setSlotKey('');
      return;
    }
    if (
      paramDate &&
      paramTime &&
      selectedMentor.id === paramMentorId &&
      isSlotAvailable(selectedMentor, bookings, paramDate, paramTime)
    ) {
      setSlotKey(`${paramDate}|${paramTime}`);
      return;
    }
    const firstOpen = mentorFutureSlots.find((s) =>
      isSlotAvailable(selectedMentor, bookings, s.date, s.time)
    );
    setSlotKey(firstOpen ? `${firstOpen.date}|${firstOpen.time}` : '');
  }, [selectedMentor?.id, bookings.length, mentorFutureSlots.length]);

  const privateBookings = useMemo(() => {
    if (activeRole === 'mentor') {
      return bookings.filter((b) => b.mentorId === activeMentorId);
    }
    return bookings.filter((b) => b.founderId === currentIdentity?.id);
  }, [bookings, activeRole, activeMentorId, currentIdentity?.id]);

  const visibleBookings = useMemo(() => {
    const filtered =
      statusFilter === 'all'
        ? privateBookings
        : privateBookings.filter((b) => b.status === statusFilter);
    return [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [privateBookings, statusFilter]);

  useEffect(() => {
    if (paramBookingId && privateBookings.some((b) => b.id === paramBookingId)) {
      setSelectedBookingId(paramBookingId);
    } else if (
      (!selectedBookingId || !privateBookings.some((b) => b.id === selectedBookingId)) &&
      visibleBookings[0]?.id
    ) {
      setSelectedBookingId(visibleBookings[0].id);
    }
  }, [paramBookingId, privateBookings, visibleBookings, selectedBookingId]);

  const activeBooking =
    privateBookings.find((b) => b.id === selectedBookingId) || visibleBookings[0] || null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (activeRole === 'mentor') {
      setError('Mentors cannot submit founder booking requests.');
      return;
    }
    if (!selectedMentor || selectedMentor.verificationStatus === 'rejected') {
      setError('Please select an eligible mentor.');
      return;
    }
    if (!currentIdentity?.id) {
      setError('Authenticated founder identity is required to submit a booking.');
      return;
    }
    if (!slotKey) {
      setError('Choose an available future date and time slot.');
      return;
    }
    const [date, time] = slotKey.split('|');
    if (!isSlotInFuture(date, time)) {
      setError('Past dates cannot be booked. Select an upcoming slot.');
      return;
    }
    if (!isSlotAvailable(selectedMentor, bookings, date, time)) {
      setError('This slot was already reserved. Choose a different time slot.');
      return;
    }
    if (topic.trim().length < 5) {
      setError('Enter a brief session topic (at least 5 characters).');
      return;
    }
    setError('');
    const result = await onCreateBooking({
      mentorId: selectedMentor.id,
      date,
      time,
      topic: topic.trim(),
      notes: notes.trim(),
    });
    if (result?.ok) {
      setTopic('');
      setNotes('');
      if (result.booking?.id) {
        setSelectedBookingId(result.booking.id);
      }
    } else if (result?.error) {
      setError(result.error);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={
          activeRole === 'mentor'
            ? 'Mentorship Requests & Sessions'
            : 'My Bookings & Slots'
        }
        subtitle={
          activeRole === 'mentor'
            ? 'Accept requests with meeting details, track founder payments, and manage schedules.'
            : `Book sessions, view meeting links or venues, pay securely via Razorpay, and manage reschedules for ${currentIdentity?.name || 'your account'}.`
        }
      />

      {/* Founder New Booking Form */}
      {activeRole !== 'mentor' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-2 bg-white border border-[#789783]/25 rounded-lg p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold text-[#24332B]">
              New Booking Request
            </h2>
            {error && (
              <div
                role="alert"
                className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-md px-3 py-2"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs font-medium text-[#24332B]/80">
                Mentor Partner
                <select
                  value={selectedMentorId}
                  onChange={(e) => setSelectedMentorId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
                >
                  {approvedMentors.length === 0 && (
                    <option value="">No approved mentors available</option>
                  )}
                  {approvedMentors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.businessDomainLabel || m.expertise} ({formatCurrency(m.sessionPrice)})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-[#24332B]/80">
                Available Future Slot
                <select
                  value={slotKey}
                  onChange={(e) => setSlotKey(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
                >
                  <option value="">
                    {mentorFutureSlots.length === 0
                      ? 'No upcoming slots available yet'
                      : 'Select an upcoming slot'}
                  </option>
                  {mentorFutureSlots.map((s) => {
                    const available = isSlotAvailable(
                      selectedMentor,
                      bookings,
                      s.date,
                      s.time
                    );
                    const normalized = normalizeSlotKey(s.date, s.time);
                    return (
                      <option
                        key={normalized}
                        value={`${s.date}|${s.time}`}
                        disabled={!available}
                      >
                        {formatShortDate(s.date)} • {s.time}
                        {!available ? ' (Reserved)' : ''}
                      </option>
                    );
                  })}
                </select>
              </label>

              <label className="block text-xs font-medium text-[#24332B]/80 sm:col-span-2">
                Session Topic *
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Distributor margins for regional supermarkets"
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
                />
              </label>

              <label className="block text-xs font-medium text-[#24332B]/80 sm:col-span-2">
                Context / Notes (optional)
                <textarea
                  rows="2"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share goals, current stage, or questions for the mentor."
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-[#315C49] text-white text-sm font-medium hover:bg-[#274b3b] cursor-pointer"
              >
                Submit Booking Request
              </button>
            </div>
          </form>

          <PaymentSummaryPanel
            title="Session Fee & Payment Flow"
            referenceLabel="Duration"
            referenceId="45 minutes"
            gatewayConfig={paymentConfig}
            lineItems={[
              {
                label: selectedMentor
                  ? `${selectedMentor.name} (45 min)`
                  : 'Mentor session',
                amount: selectedMentor?.sessionPrice || 0,
              },
              { label: 'Platform fee', amount: 0 },
            ]}
            totalAmount={selectedMentor?.sessionPrice || 0}
            paymentStatus="pending"
          />
        </div>
      )}

      {/* Selected Booking Complete Details View */}
      {activeBooking && (
        <BookingDetailsPanel
          booking={activeBooking}
          activeRole={activeRole}
          onPayNow={(b) => setCheckoutBooking(b)}
          onAcceptRequest={(b) =>
            setMeetingModalState({ open: true, booking: b, mode: 'accept' })
          }
          onRejectRequest={(b) =>
            setPendingAction({
              booking: b,
              nextStatus: 'rejected',
              title: 'Reject booking request?',
              message: `Decline ${b.bookingId || b.id} from ${b.founderBusiness}? The reserved time slot will be released immediately.`,
              confirmLabel: 'Reject Request',
            })
          }
          onEditMeeting={(b) =>
            setMeetingModalState({ open: true, booking: b, mode: 'edit' })
          }
          onCancelBooking={(b) =>
            setPendingAction({
              booking: b,
              nextStatus: 'cancelled',
              title: b.paymentStatus === 'paid' ? 'Cancel & refund session?' : 'Cancel booking?',
              message:
                b.paymentStatus === 'paid'
                  ? `Cancel ${b.bookingId || b.id} on ${formatShortDate(b.date)}? A refund of ${formatCurrency(b.sessionPrice)} will be processed and the slot released.`
                  : `Cancel ${b.bookingId || b.id} on ${formatShortDate(b.date)}? The reserved slot will be released.`,
              confirmLabel: b.paymentStatus === 'paid' ? 'Cancel & Process Refund' : 'Cancel Booking',
            })
          }
          onRequestReschedule={(b) => setRescheduleBooking(b)}
          onDecideReschedule={onDecideReschedule}
          onMarkCompleted={(id) => onUpdateBookingStatus(id, 'completed')}
        />
      )}

      {/* Bookings List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
            {activeRole === 'mentor' ? 'Assigned Bookings' : 'All My Bookings'} (
            {visibleBookings.length})
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All' },
              { id: 'pending', label: 'Requested' },
              { id: 'accepted_awaiting_payment', label: 'Awaiting Payment' },
              { id: 'confirmed', label: 'Confirmed' },
              { id: 'reschedule_requested', label: 'Reschedule' },
              { id: 'completed', label: 'Completed' },
              { id: 'rejected', label: 'Rejected' },
              { id: 'cancelled', label: 'Cancelled' },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  statusFilter === st.id
                    ? 'bg-[#315C49] text-white'
                    : 'bg-white border border-[#789783]/30 text-[#24332B]/75 hover:bg-[#E8EFE9]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        {visibleBookings.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No bookings found"
            description="No bookings match your account and selected status filter."
          />
        ) : (
          <div className="bg-white border border-[#789783]/25 rounded-lg overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[820px]">
              <thead className="bg-[#F7F8F5] text-xs uppercase tracking-wide text-[#24332B]/65 border-b border-[#789783]/20">
                <tr>
                  <th className="px-4 py-3 font-medium">Booking ID</th>
                  <th className="px-4 py-3 font-medium">
                    {activeRole === 'mentor' ? 'Founder' : 'Mentor'}
                  </th>
                  <th className="px-4 py-3 font-medium">Schedule</th>
                  <th className="px-4 py-3 font-medium">Meeting Mode</th>
                  <th className="px-4 py-3 font-medium">Fee / Payment</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#789783]/15">
                {visibleBookings.map((b) => {
                  const isSelected = activeBooking?.id === b.id;
                  const canMentorAccept =
                    activeRole === 'mentor' && b.status === 'pending';
                  const canReject =
                    activeRole === 'mentor' && b.status === 'pending';
                  const canPay =
                    activeRole !== 'mentor' &&
                    b.status === 'accepted_awaiting_payment' &&
                    b.paymentStatus !== 'paid' &&
                    Boolean(b.meetingMode);

                  return (
                    <tr
                      key={b.id}
                      onClick={() => setSelectedBookingId(b.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#E8EFE9]/45' : 'hover:bg-[#F7F8F5]/60'
                      }`}
                    >
                      <td className="px-4 py-3 font-mono text-xs text-[#315C49] font-semibold">
                        {b.bookingId || b.id}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#24332B]">
                          {activeRole === 'mentor' ? b.founderName : b.mentorName}
                        </div>
                        <div className="text-xs text-[#24332B]/60 truncate max-w-[200px]">
                          {b.topic}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#24332B]/80">
                        <div>{formatShortDate(b.date)}</div>
                        <div className="text-[#24332B]/60">
                          {b.time} · {b.sessionDurationMinutes || 45}m
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#24332B]/80">
                        {b.meetingMode === 'online' ? (
                          <span className="inline-flex items-center gap-1">
                            <Video className="w-3.5 h-3.5 text-[#315C49]" />
                            {b.meetingPlatform || 'Online'}
                          </span>
                        ) : b.meetingMode === 'in_person' ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#315C49]" />
                            {b.meetingVenueName || 'In-person'}
                          </span>
                        ) : (
                          <span className="text-[#24332B]/50">Pending setup</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#24332B] text-xs">
                          {formatCurrency(b.sessionPrice)}
                        </div>
                        <div className="mt-0.5">
                          <StatusBadge status={b.paymentStatus || 'pending'} />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={b.status} />
                      </td>
                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedBookingId(b.id)}
                            className="px-2.5 py-1 text-xs font-medium rounded border border-[#789783]/40 text-[#24332B] hover:bg-[#E8EFE9] cursor-pointer"
                          >
                            Details
                          </button>
                          {canPay && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBookingId(b.id);
                                setCheckoutBooking(b);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                            >
                              <CreditCard className="w-3 h-3" />
                              Pay Now
                            </button>
                          )}
                          {canMentorAccept && (
                            <button
                              type="button"
                              onClick={() =>
                                setMeetingModalState({ open: true, booking: b, mode: 'accept' })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              Accept
                            </button>
                          )}
                          {canReject && (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingAction({
                                  booking: b,
                                  nextStatus: 'rejected',
                                  title: 'Reject booking request?',
                                  message: `Decline ${b.bookingId || b.id} from ${b.founderBusiness}? The reserved time slot will be released immediately.`,
                                  confirmLabel: 'Reject Request',
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-rose-200 text-rose-800 hover:bg-rose-50 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Founder Payment History Ledger */}
      {activeRole !== 'mentor' && payments.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
            Payment History ({payments.length})
          </h2>
          <div className="bg-white border border-[#789783]/25 rounded-lg overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[600px]">
              <thead className="bg-[#F7F8F5] uppercase tracking-wide text-[#24332B]/65 border-b border-[#789783]/20">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Transaction / Order ID</th>
                  <th className="px-4 py-2.5 font-medium">Amount</th>
                  <th className="px-4 py-2.5 font-medium">Gateway Mode</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#789783]/15">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-mono text-[#24332B]">
                      <div>{p.transaction_id || p.gateway_payment_id || '—'}</div>
                      <div className="text-[11px] text-[#789783]">{p.gateway_order_id}</div>
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#24332B]">
                      {formatCurrency(p.amount_inr)}
                    </td>
                    <td className="px-4 py-2.5 text-[#24332B]/75">
                      {p.gateway === 'demo_simulated' ? 'Demo Payment' : p.gateway}
                      {p.isDemo && (
                        <span className="ml-1.5 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100 text-amber-900">
                          DEMO
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={p.status} />
                      {p.refund_id && (
                        <div className="font-mono text-[11px] text-[#24332B]/60 mt-0.5">
                          Refund: {p.refund_id}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-[#24332B]/70">
                      {formatShortDate(p.verified_at || p.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ConfirmModal
        open={Boolean(pendingAction)}
        title={pendingAction?.title}
        message={pendingAction?.message}
        confirmLabel={pendingAction?.confirmLabel}
        destructive
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          const action = pendingAction;
          setPendingAction(null);
          if (action) {
            onUpdateBookingStatus(action.booking.id, action.nextStatus);
          }
        }}
      />

      <MeetingConfigModal
        open={meetingModalState.open}
        booking={meetingModalState.booking}
        mode={meetingModalState.mode}
        onClose={() =>
          setMeetingModalState({ open: false, booking: null, mode: 'accept' })
        }
        onSubmit={async (bookingId, payload) => {
          if (meetingModalState.mode === 'accept' && onAcceptWithMeeting) {
            return onAcceptWithMeeting(bookingId, payload);
          }
          if (onUpdateMeeting) {
            return onUpdateMeeting(bookingId, payload);
          }
          return { ok: false, error: 'Action handler unavailable.' };
        }}
      />

      <RazorpayCheckoutModal
        open={Boolean(checkoutBooking)}
        booking={checkoutBooking}
        onClose={() => setCheckoutBooking(null)}
        onCreateOrder={onCreatePaymentOrder}
        onVerifyPayment={onVerifyPayment}
      />

      <RescheduleModal
        open={Boolean(rescheduleBooking)}
        booking={rescheduleBooking}
        onClose={() => setRescheduleBooking(null)}
        onSubmit={async (bookingId, payload) =>
          onRequestReschedule ? onRequestReschedule(bookingId, payload) : { ok: false }
        }
      />
    </div>
  );
}

function MentorSessionsView({
  mentors,
  bookings,
  activeRole,
  activeMentorId,
  currentIdentity,
  onUpdateBookingStatus,
  onRequestReschedule,
  onDecideReschedule,
  onSubmitReview,
}) {
  const [reviewingId, setReviewingId] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);

  const scoped = useMemo(() => {
    if (activeRole === 'mentor') {
      return bookings.filter((b) => b.mentorId === activeMentorId);
    }
    return bookings.filter((b) => b.founderId === currentIdentity?.id);
  }, [bookings, activeRole, activeMentorId, currentIdentity?.id]);

  const upcoming = scoped.filter(
    (b) => b.status === 'confirmed' || b.status === 'reschedule_requested'
  );
  const completed = scoped.filter((b) => b.status === 'completed');
  const activeMentor = mentors.find((m) => m.id === activeMentorId);

  const handleReviewSubmit = async (e, bookingId) => {
    e.preventDefault();
    if (comment.trim().length < 5) {
      setReviewError('Add a short review (at least 5 characters).');
      return;
    }
    setReviewError('');
    const result = await onSubmitReview(bookingId, {
      rating: Number(rating),
      comment: comment.trim(),
    });
    if (result?.ok) {
      setReviewingId(null);
      setComment('');
      setRating(5);
    } else if (result?.error) {
      setReviewError(result.error);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Mentor Sessions"
        subtitle={
          activeRole === 'mentor'
            ? `Confirmed upcoming and completed mentoring sessions for ${activeMentor?.name || 'your profile'}.`
            : 'Your paid & confirmed upcoming sessions, meeting links/venues, completed sessions, and reviews.'
        }
        actions={
          activeRole === 'mentor' ? (
            <Link
              to="/mentor/profile"
              className="px-3.5 py-2 text-sm font-medium rounded-md border border-[#789783]/40 bg-white text-[#24332B] hover:bg-[#E8EFE9]"
            >
              Manage Availability
            </Link>
          ) : (
            <Link
              to="/mentor/bookings"
              className="px-3.5 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
            >
              My Bookings &amp; Payments
            </Link>
          )
        }
      />

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[#24332B] flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#315C49]" aria-hidden="true" />
          Upcoming Confirmed Sessions ({upcoming.length})
        </h2>
        {upcoming.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No upcoming confirmed sessions"
            description="Sessions become Confirmed once accepted by the mentor and paid by the founder."
          />
        ) : (
          <div className="bg-white border border-[#789783]/25 rounded-lg divide-y divide-[#789783]/15">
            {upcoming.map((s) => {
              const mapUrl =
                s.meetingMode === 'in_person'
                  ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      [s.meetingVenueName, s.meetingAddress, s.meetingCity]
                        .filter(Boolean)
                        .join(', ')
                    )}`
                  : '';
              return (
                <div
                  key={s.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-[#315C49] font-semibold">
                        {s.bookingId || s.id}
                      </span>
                      <span className="text-sm font-semibold text-[#24332B]">
                        {s.topic}
                      </span>
                      <StatusBadge status={s.status} />
                      <StatusBadge status={s.paymentStatus || 'pending'} />
                    </div>
                    <p className="text-xs text-[#24332B]/70">
                      {s.mentorName} with {s.founderName} ({s.founderBusiness}) •{' '}
                      {formatShortDate(s.date)} at {s.time} ({s.sessionDurationMinutes || 45} mins)
                    </p>
                    {s.meetingMode === 'online' && (
                      <p className="text-xs text-[#315C49]">
                        Online ({s.meetingPlatform}): {s.meetingUrl}
                      </p>
                    )}
                    {s.meetingMode === 'in_person' && (
                      <p className="text-xs text-[#24332B]/80">
                        Venue: {s.meetingVenueName} — {s.meetingAddress}, {s.meetingCity}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {s.meetingMode === 'online' && s.meetingUrl && (
                      <a
                        href={s.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
                      >
                        Join Meeting
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {s.meetingMode === 'in_person' && mapUrl && (
                      <a
                        href={mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-[#315C49]/40 text-[#315C49] hover:bg-[#E8EFE9]"
                      >
                        Map Directions
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {s.status === 'reschedule_requested' &&
                      s.rescheduleInfo?.requestedBy !== activeRole &&
                      onDecideReschedule && (
                        <>
                          <button
                            type="button"
                            onClick={() => onDecideReschedule(s.id, 'approve')}
                            className="px-2.5 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white"
                          >
                            Approve Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() => onDecideReschedule(s.id, 'decline')}
                            className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-rose-200 text-rose-800"
                          >
                            Decline
                          </button>
                        </>
                      )}
                    {activeRole === 'mentor' &&
                      canTransitionBooking(s.status, 'completed') && (
                        <button
                          type="button"
                          onClick={() => onUpdateBookingStatus(s.id, 'completed')}
                          className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                        >
                          Mark Completed
                        </button>
                      )}
                    {onRequestReschedule && s.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => setRescheduleTarget(s)}
                        className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#789783]/35 text-[#24332B] hover:bg-[#E8EFE9] cursor-pointer"
                      >
                        Reschedule
                      </button>
                    )}
                    {canTransitionBooking(s.status, 'cancelled') && (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(s)}
                        className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#789783]/35 text-[#24332B]/80 hover:bg-[#F7F8F5] cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[#24332B] flex items-center gap-2">
          <Star className="w-4 h-4 text-[#315C49]" aria-hidden="true" />
          Completed Sessions &amp; Reviews ({completed.length})
        </h2>
        {completed.length === 0 ? (
          <EmptyState
            icon={Star}
            title="No completed sessions yet"
            description="Completed sessions become eligible for founder reviews."
          />
        ) : (
          <div className="bg-white border border-[#789783]/25 rounded-lg divide-y divide-[#789783]/15">
            {completed.map((s) => (
              <div key={s.id} className="p-4 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-[#789783]">
                        {s.bookingId || s.id}
                      </span>
                      <span className="text-sm font-semibold text-[#24332B]">
                        {s.topic}
                      </span>
                      <StatusBadge status="completed" />
                      <StatusBadge status={s.paymentStatus || 'paid'} />
                    </div>
                    <p className="text-xs text-[#24332B]/70 mt-0.5">
                      {s.mentorName} • {s.founderName} ({s.founderBusiness}) •{' '}
                      {formatShortDate(s.date)}
                    </p>
                  </div>
                  <div className="text-sm font-semibold text-[#24332B]">
                    {formatCurrency(s.sessionPrice)}
                  </div>
                </div>

                {s.review ? (
                  <div className="bg-[#F7F8F5] border border-[#789783]/20 rounded-md p-3 text-xs">
                    <div className="flex items-center gap-1 font-semibold text-[#315C49] mb-1">
                      <Star className="w-3.5 h-3.5 fill-[#315C49]" aria-hidden="true" />
                      {s.review.rating}/5 rating (Submitted)
                    </div>
                    <p className="text-[#24332B]/80">{s.review.comment}</p>
                  </div>
                ) : activeRole !== 'mentor' &&
                  s.founderId === currentIdentity?.id ? (
                  reviewingId === s.id ? (
                    <form
                      onSubmit={(e) => handleReviewSubmit(e, s.id)}
                      className="bg-[#F7F8F5] border border-[#789783]/25 rounded-md p-3 space-y-2"
                    >
                      {reviewError && (
                        <p className="text-xs text-rose-700">{reviewError}</p>
                      )}
                      <div className="flex items-center gap-2 text-xs">
                        <label htmlFor={`rating-${s.id}`} className="font-medium text-[#24332B]">
                          Rating:
                        </label>
                        <select
                          id={`rating-${s.id}`}
                          value={rating}
                          onChange={(e) => setRating(e.target.value)}
                          className="px-2 py-1 bg-white border border-[#789783]/35 rounded"
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {n} / 5
                            </option>
                          ))}
                        </select>
                      </div>
                      <textarea
                        rows="2"
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        aria-label="Session review"
                        placeholder="Share feedback on how this mentoring session helped..."
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#789783]/35 rounded"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setReviewingId(null)}
                          className="px-2.5 py-1 text-xs rounded border border-[#789783]/35"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-3 py-1 text-xs font-medium rounded bg-[#315C49] text-white"
                        >
                          Submit Review
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setReviewingId(s.id)}
                      className="text-xs font-medium text-[#315C49] hover:underline"
                    >
                      Leave a rating &amp; review
                    </button>
                  )
                ) : (
                  <p className="text-xs text-[#24332B]/55">Awaiting founder review.</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel confirmed session?"
        message={
          cancelTarget
            ? `Cancel ${cancelTarget.bookingId || cancelTarget.id} scheduled for ${formatShortDate(cancelTarget.date)} at ${cancelTarget.time}?${
                cancelTarget.paymentStatus === 'paid'
                  ? ` A refund of ${formatCurrency(cancelTarget.sessionPrice)} will be triggered.`
                  : ''
              }`
            : ''
        }
        confirmLabel="Cancel Session"
        destructive
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          const target = cancelTarget;
          setCancelTarget(null);
          if (target) onUpdateBookingStatus(target.id, 'cancelled');
        }}
      />

      <RescheduleModal
        open={Boolean(rescheduleTarget)}
        booking={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onSubmit={async (bookingId, payload) =>
          onRequestReschedule ? onRequestReschedule(bookingId, payload) : { ok: false }
        }
      />
    </div>
  );
}

function MentorEarningsView({
  mentors,
  bookings,
  payments = [],
  paymentConfig = null,
  activeRole,
  activeMentorId,
  currentIdentity,
  demoMode,
}) {
  const scoped = useMemo(() => {
    if (activeRole === 'mentor') {
      return bookings.filter((b) => b.mentorId === activeMentorId);
    }
    return bookings.filter((b) => b.founderId === currentIdentity?.id);
  }, [bookings, activeRole, activeMentorId, currentIdentity?.id]);

  const paidValue = scoped
    .filter((b) => b.paymentStatus === 'paid')
    .reduce((sum, b) => sum + b.sessionPrice, 0);
  const completedValue = scoped
    .filter((b) => b.status === 'completed' && b.paymentStatus === 'paid')
    .reduce((sum, b) => sum + b.sessionPrice, 0);
  const awaitingPaymentValue = scoped
    .filter((b) => b.status === 'accepted_awaiting_payment')
    .reduce((sum, b) => sum + b.sessionPrice, 0);

  const reviewed = scoped.filter((b) => b.review);
  const avgRating = reviewed.length
    ? (
        reviewed.reduce((sum, b) => sum + b.review.rating, 0) / reviewed.length
      ).toFixed(1)
    : '—';

  const activeMentor = mentors.find((m) => m.id === activeMentorId);

  return (
    <div className="space-y-5">
      <SectionHeader
        title={activeRole === 'mentor' ? 'Mentor Earnings & Payments' : 'My Session Payment Summary'}
        subtitle={
          activeRole === 'mentor'
            ? `Verified Razorpay payments and upcoming session fees for ${activeMentor?.name || 'your profile'}.`
            : `Private payment summary for ${currentIdentity?.name || 'your account'}.`
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Paid & Verified', value: formatCurrency(paidValue) },
          { label: 'Completed Sessions', value: formatCurrency(completedValue) },
          { label: 'Awaiting Founder Payment', value: formatCurrency(awaitingPaymentValue) },
          { label: 'Avg Review Rating', value: avgRating === '—' ? '—' : `${avgRating} / 5` },
        ].map((metric) => (
          <div
            key={metric.label}
            className="bg-white border border-[#789783]/25 rounded-lg p-4"
          >
            <div className="text-xs text-[#24332B]/65">{metric.label}</div>
            <div className="text-xl font-semibold text-[#24332B] mt-1">
              {metric.value}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-[#789783]/25 rounded-lg overflow-x-auto">
          <div className="px-4 py-3 border-b border-[#789783]/20 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#24332B]">
              Session Payment Ledger{demoMode ? ' (Demo)' : ''}
            </h2>
            <span className="text-xs text-[#789783]">
              {scoped.length} bookings · {payments.length} gateway records
            </span>
          </div>
          {scoped.length === 0 ? (
            <div className="p-6 text-sm text-[#24332B]/65 text-center">
              No session records found for this account.
            </div>
          ) : (
            <table className="w-full text-left text-sm min-w-[620px]">
              <thead className="bg-[#F7F8F5] text-xs uppercase text-[#24332B]/65 border-b border-[#789783]/15">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Booking</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Amount</th>
                  <th className="px-4 py-2.5 font-medium">Booking Status</th>
                  <th className="px-4 py-2.5 font-medium">Payment / Txn ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#789783]/15">
                {scoped.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs text-[#24332B]">
                        {b.bookingId || b.id}
                      </div>
                      <div className="text-xs text-[#24332B]/65">
                        {activeRole === 'mentor' ? b.founderBusiness : b.mentorName}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#24332B]/75">
                      {formatShortDate(b.date)}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#24332B]">
                      {formatCurrency(b.sessionPrice)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.paymentStatus || 'pending'} />
                      {b.paymentTransactionId && (
                        <div className="font-mono text-[11px] text-[#24332B]/65 mt-0.5">
                          {b.paymentTransactionId}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <PaymentSummaryPanel
          title="Gateway & Settlement Status"
          referenceLabel="Gateway Mode"
          gatewayConfig={paymentConfig}
          referenceId={
            paymentConfig?.configured
              ? `Razorpay (${paymentConfig.mode})`
              : 'Simulated Demo Payment Mode'
          }
          lineItems={[
            { label: 'Verified & Paid', amount: paidValue },
            { label: 'Awaiting Founder Payment', amount: awaitingPaymentValue },
          ]}
          totalAmount={paidValue}
          paymentStatus={paidValue > 0 ? 'paid' : 'pending'}
        />
      </div>

      <div className="text-xs text-[#24332B]/65 flex items-center gap-1.5">
        <IndianRupee className="w-3.5 h-3.5 text-[#789783] shrink-0" aria-hidden="true" />
        <span>
          {paymentConfig?.configured
            ? 'Live/Test Razorpay Checkout & HMAC signature verification active via backend environment credentials.'
            : 'Development Sandbox active (HMAC-verified server-side). Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET in backend/.env for live Razorpay Checkout.'}
        </span>
      </div>
    </div>
  );
}
