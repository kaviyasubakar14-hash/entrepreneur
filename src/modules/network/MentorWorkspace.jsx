import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  IndianRupee,
  Star,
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

export default function MentorWorkspace({
  view,
  mentors,
  bookings,
  activeRole,
  activeMentorId,
  currentIdentity,
  demoMode,
  onCreateBooking,
  onUpdateBookingStatus,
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
        onSubmitReview={onSubmitReview}
      />
    );
  }

  if (view === 'earnings') {
    return (
      <MentorEarningsView
        mentors={mentors}
        bookings={bookings}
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
      activeRole={activeRole}
      activeMentorId={activeMentorId}
      currentIdentity={currentIdentity}
      onCreateBooking={onCreateBooking}
      onUpdateBookingStatus={onUpdateBookingStatus}
    />
  );
}

function MentorBookingsView({
  mentors,
  bookings,
  activeRole,
  activeMentorId,
  currentIdentity,
  onCreateBooking,
  onUpdateBookingStatus,
}) {
  const [searchParams] = useSearchParams();
  const approvedMentors = useMemo(
    () => mentors.filter((m) => m.verificationStatus === 'approved'),
    [mentors]
  );

  const paramMentorId = searchParams.get('mentorId') || '';
  const paramDate = searchParams.get('date') || '';
  const paramTime = searchParams.get('time') || '';

  const defaultMentorId = approvedMentors.some((m) => m.id === paramMentorId)
    ? paramMentorId
    : approvedMentors[0]?.id || '';

  const [selectedMentorId, setSelectedMentorId] = useState(defaultMentorId);
  const [slotKey, setSlotKey] = useState('');
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [pendingAction, setPendingAction] = useState(null);

  const selectedMentor =
    approvedMentors.find((m) => m.id === selectedMentorId) || approvedMentors[0];

  const mentorFutureSlots = useMemo(() => {
    if (!selectedMentor) return [];
    return selectedMentor.availableSlots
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
  }, [selectedMentorId, bookings.length]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (activeRole === 'mentor') {
      setError('Mentors cannot submit founder booking requests.');
      return;
    }
    if (!selectedMentor || selectedMentor.verificationStatus !== 'approved') {
      setError('Please select a verified mentor.');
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
    const result = onCreateBooking({
      mentorId: selectedMentor.id,
      date,
      time,
      topic: topic.trim(),
      notes: notes.trim(),
    });
    if (result?.ok) {
      setTopic('');
      setNotes('');
    } else if (result?.error) {
      setError(result.error);
    }
  };

  // Strict identity-based privacy filtering.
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

  return (
    <div className="space-y-5">
      <SectionHeader
        title={
          activeRole === 'mentor'
            ? 'Incoming Booking Requests'
            : 'My Mentor Bookings'
        }
        subtitle={
          activeRole === 'mentor'
            ? 'Only booking requests assigned to your mentor profile are shown.'
            : `Showing private bookings for ${currentIdentity?.name || 'your account'} (${currentIdentity?.business || 'Founder'}).`
        }
      />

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
                Verified Mentor
                <select
                  value={selectedMentorId}
                  onChange={(e) => setSelectedMentorId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
                >
                  {approvedMentors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {formatCurrency(m.sessionPrice)}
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
                  <option value="">Select an upcoming slot</option>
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

              <div className="text-xs text-[#24332B]/75 bg-[#F7F8F5] border border-[#789783]/20 rounded-md px-3 py-2">
                <div className="text-[11px] text-[#789783]">Founder Identity</div>
                <div className="font-medium text-[#24332B] mt-0.5">
                  {currentIdentity?.name}
                </div>
              </div>

              <div className="text-xs text-[#24332B]/75 bg-[#F7F8F5] border border-[#789783]/20 rounded-md px-3 py-2">
                <div className="text-[11px] text-[#789783]">Business</div>
                <div className="font-medium text-[#24332B] mt-0.5">
                  {currentIdentity?.business || '—'}
                </div>
              </div>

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
                className="px-4 py-2 rounded-md bg-[#315C49] text-white text-sm font-medium hover:bg-[#274b3b]"
              >
                Submit Booking Request
              </button>
            </div>
          </form>

          <PaymentSummaryPanel
            title="Session Payment Summary"
            referenceLabel="Booking Status"
            referenceId="Pending mentor review"
            lineItems={[
              {
                label: selectedMentor
                  ? `${selectedMentor.name} (45 min)`
                  : 'Mentor session',
                amount: selectedMentor?.sessionPrice || 0,
              },
              { label: 'Platform fee (demo)', amount: 0 },
            ]}
            totalAmount={selectedMentor?.sessionPrice || 0}
            paymentStatus="awaiting_backend"
          />
        </div>
      )}

      {/* Bookings List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#24332B]">
            {activeRole === 'mentor' ? 'Assigned Requests' : 'Your Booking Requests'} (
            {visibleBookings.length})
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {['all', 'pending', 'confirmed', 'completed', 'rejected', 'cancelled'].map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize ${
                    statusFilter === st
                      ? 'bg-[#315C49] text-white'
                      : 'bg-white border border-[#789783]/30 text-[#24332B]/75 hover:bg-[#E8EFE9]'
                  }`}
                >
                  {st}
                </button>
              )
            )}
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
            <table className="w-full text-left text-sm min-w-[720px]">
              <thead className="bg-[#F7F8F5] text-xs uppercase tracking-wide text-[#24332B]/65 border-b border-[#789783]/20">
                <tr>
                  <th className="px-4 py-3 font-medium">Booking ID</th>
                  <th className="px-4 py-3 font-medium">
                    {activeRole === 'mentor' ? 'Founder' : 'Mentor'}
                  </th>
                  <th className="px-4 py-3 font-medium">Schedule</th>
                  <th className="px-4 py-3 font-medium">Topic</th>
                  <th className="px-4 py-3 font-medium">Fee</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#789783]/15">
                {visibleBookings.map((b) => {
                  const canConfirm =
                    activeRole === 'mentor' && canTransitionBooking(b.status, 'confirmed');
                  const canReject =
                    activeRole === 'mentor' && canTransitionBooking(b.status, 'rejected');
                  const canCancel =
                    activeRole !== 'mentor' &&
                    b.founderId === currentIdentity?.id &&
                    canTransitionBooking(b.status, 'cancelled');

                  return (
                    <tr key={b.id} className="hover:bg-[#F7F8F5]/50">
                      <td className="px-4 py-3 font-mono text-xs text-[#24332B]">
                        {b.bookingId || b.id}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#24332B]">
                          {activeRole === 'mentor' ? b.founderName : b.mentorName}
                        </div>
                        <div className="text-xs text-[#24332B]/60">
                          {activeRole === 'mentor'
                            ? b.founderBusiness
                            : b.founderBusiness}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#24332B]/80">
                        <div>{formatShortDate(b.date)}</div>
                        <div className="text-[#24332B]/60">{b.time}</div>
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="text-[#24332B] truncate">{b.topic}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#24332B]">
                        {formatCurrency(b.sessionPrice)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canConfirm && (
                            <button
                              type="button"
                              onClick={() => onUpdateBookingStatus(b.id, 'confirmed')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded bg-[#315C49] text-white hover:bg-[#274b3b]"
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
                                  message: `Decline ${b.id} from ${b.founderBusiness}? The reserved time slot will be released immediately.`,
                                  confirmLabel: 'Reject Request',
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-rose-200 text-rose-800 hover:bg-rose-50"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                              Reject
                            </button>
                          )}
                          {canCancel && (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingAction({
                                  booking: b,
                                  nextStatus: 'cancelled',
                                  title: 'Cancel booking?',
                                  message: `Cancel ${b.id} with ${b.mentorName} on ${formatShortDate(b.date)}? The reserved slot will be released.`,
                                  confirmLabel: 'Cancel Booking',
                                })
                              }
                              className="px-2.5 py-1 text-xs font-medium rounded border border-[#789783]/35 text-[#24332B]/80 hover:bg-[#F7F8F5]"
                            >
                              Cancel
                            </button>
                          )}
                          {!canConfirm && !canReject && !canCancel && (
                            <span className="text-xs text-[#24332B]/45">—</span>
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
  onSubmitReview,
}) {
  const [reviewingId, setReviewingId] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);

  const scoped = useMemo(() => {
    if (activeRole === 'mentor') {
      return bookings.filter((b) => b.mentorId === activeMentorId);
    }
    return bookings.filter((b) => b.founderId === currentIdentity?.id);
  }, [bookings, activeRole, activeMentorId, currentIdentity?.id]);

  const upcoming = scoped.filter((b) => b.status === 'confirmed');
  const completed = scoped.filter((b) => b.status === 'completed');
  const activeMentor = mentors.find((m) => m.id === activeMentorId);

  const handleReviewSubmit = (e, bookingId) => {
    e.preventDefault();
    if (comment.trim().length < 5) {
      setReviewError('Add a short review (at least 5 characters).');
      return;
    }
    setReviewError('');
    const result = onSubmitReview(bookingId, {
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
            ? `Upcoming and completed mentoring sessions for ${activeMentor?.name || 'your profile'}.`
            : 'Your confirmed upcoming sessions, completed sessions, and reviews.'
        }
        actions={
          activeRole === 'mentor' ? (
            <Link
              to="/mentor/profile"
              className="px-3.5 py-2 text-sm font-medium rounded-md border border-[#789783]/40 bg-white text-[#24332B] hover:bg-[#E8EFE9]"
            >
              Manage Availability
            </Link>
          ) : null
        }
      />

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[#24332B] flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#315C49]" aria-hidden="true" />
          Upcoming Sessions ({upcoming.length})
        </h2>
        {upcoming.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No upcoming confirmed sessions"
            description="Confirmed bookings will appear here once accepted by the mentor."
          />
        ) : (
          <div className="bg-white border border-[#789783]/25 rounded-lg divide-y divide-[#789783]/15">
            {upcoming.map((s) => (
              <div
                key={s.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-[#789783]">
                      {s.bookingId || s.id}
                    </span>
                    <span className="text-sm font-semibold text-[#24332B]">
                      {s.topic}
                    </span>
                    <StatusBadge status={s.status} />
                  </div>
                  <p className="text-xs text-[#24332B]/70">
                    {s.mentorName} with {s.founderName} ({s.founderBusiness}) •{' '}
                    {formatShortDate(s.date)} at {s.time}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {activeRole === 'mentor' &&
                    canTransitionBooking(s.status, 'completed') && (
                      <button
                        type="button"
                        onClick={() => onUpdateBookingStatus(s.id, 'completed')}
                        className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
                      >
                        Mark Completed
                      </button>
                    )}
                  {canTransitionBooking(s.status, 'cancelled') && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(s)}
                      className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#789783]/35 text-[#24332B]/80 hover:bg-[#F7F8F5]"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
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
                      {s.isDemo && (
                        <span className="text-[11px] text-[#789783]">Demo record</span>
                      )}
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
            ? `Cancel ${cancelTarget.id} scheduled for ${formatShortDate(cancelTarget.date)} at ${cancelTarget.time}? The slot will be released.`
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
    </div>
  );
}

function MentorEarningsView({
  mentors,
  bookings,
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

  const completedValue = scoped
    .filter((b) => b.status === 'completed')
    .reduce((sum, b) => sum + b.sessionPrice, 0);
  const confirmedValue = scoped
    .filter((b) => b.status === 'confirmed')
    .reduce((sum, b) => sum + b.sessionPrice, 0);
  const pendingValue = scoped
    .filter((b) => b.status === 'pending')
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
        title={activeRole === 'mentor' ? 'Mentor Earnings Summary' : 'My Session Payment Summary'}
        subtitle={
          activeRole === 'mentor'
            ? `Session value overview for ${activeMentor?.name || 'your profile'}. Actual payouts require backend Razorpay settlement.`
            : `Private booking estimates for ${currentIdentity?.name || 'your account'}. Real payments are pending backend integration.`
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Completed Estimate', value: formatCurrency(completedValue) },
          { label: 'Confirmed Upcoming', value: formatCurrency(confirmedValue) },
          { label: 'Pending Requests', value: formatCurrency(pendingValue) },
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
            <span className="text-xs text-[#789783]">{scoped.length} records</span>
          </div>
          {scoped.length === 0 ? (
            <div className="p-6 text-sm text-[#24332B]/65 text-center">
              No session records found for this account.
            </div>
          ) : (
            <table className="w-full text-left text-sm min-w-[560px]">
              <thead className="bg-[#F7F8F5] text-xs uppercase text-[#24332B]/65 border-b border-[#789783]/15">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Booking</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Amount</th>
                  <th className="px-4 py-2.5 font-medium">Session</th>
                  <th className="px-4 py-2.5 font-medium">Payment Status</th>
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
                      <StatusBadge
                        status={b.paymentStatus}
                        label="Pending backend"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <PaymentSummaryPanel
          title="Gateway & Settlement Status"
          referenceLabel="Gateway"
          referenceId="Razorpay (not connected)"
          lineItems={[
            { label: 'Completed session estimate', amount: completedValue },
            { label: 'Confirmed upcoming estimate', amount: confirmedValue },
          ]}
          totalAmount={completedValue + confirmedValue}
          paymentStatus="awaiting_backend"
        />
      </div>

      <div className="text-xs text-[#24332B]/65 flex items-center gap-1.5">
        <IndianRupee className="w-3.5 h-3.5 text-[#789783] shrink-0" aria-hidden="true" />
        <span>
          Displayed figures are prototype estimates and do not represent verified or settled real-world payouts.
        </span>
      </div>
    </div>
  );
}
