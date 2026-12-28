import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Calendar,
  Check,
  ClipboardList,
  Clock,
  IndianRupee,
  MessageSquarePlus,
  Sparkles,
  Star,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  AvatarBadge,
  EmptyState,
  SectionHeader,
  StatusBadge,
  VerificationBadge,
} from './components.jsx';
import { formatCurrency, formatShortDate, isSlotInFuture } from './storage.js';
import { MeetingConfigModal, RescheduleModal } from './MentorshipBookingModals.jsx';

const GUIDANCE_STORAGE_PREFIX = 'udyora_mentor_guidance_v1';

const STARTUP_STAGES = [
  'Idea Validation',
  'Early Operations',
  'Growing Sales',
  'Compliance & Funding Ready',
];

function loadGuidance(mentorId) {
  try {
    const raw = window.localStorage.getItem(`${GUIDANCE_STORAGE_PREFIX}_${mentorId}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveGuidance(mentorId, data) {
  try {
    window.localStorage.setItem(`${GUIDANCE_STORAGE_PREFIX}_${mentorId}`, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export function MentorDashboardView({
  mentor,
  bookings = [],
  notifications = [],
  currentIdentity,
  onUpdateBookingStatus,
  onAcceptWithMeeting,
  onUpdateMeeting,
  onRequestReschedule,
  onDecideReschedule,
}) {
  const [meetingModalState, setMeetingModalState] = useState({ open: false, booking: null, mode: 'accept' });
  const [rescheduleTarget, setRescheduleTarget] = useState(null);

  const mentorBookings = useMemo(
    () => bookings.filter((b) => b.mentorId === mentor?.id),
    [bookings, mentor?.id]
  );

  const pendingRequests = mentorBookings.filter((b) => b.status === 'pending');
  const awaitingPayment = mentorBookings.filter(
    (b) => b.status === 'accepted_awaiting_payment'
  );
  const rescheduleRequests = mentorBookings.filter(
    (b) => b.status === 'reschedule_requested'
  );
  const upcomingSessions = mentorBookings.filter((b) => b.status === 'confirmed');
  const completedSessions = mentorBookings.filter((b) => b.status === 'completed');

  const assignedFoundersCount = useMemo(() => {
    const ids = new Set(
      mentorBookings
        .filter((b) =>
          ['pending', 'accepted_awaiting_payment', 'confirmed', 'reschedule_requested', 'completed'].includes(b.status)
        )
        .map((b) => b.founderId || b.founderBusiness)
    );
    return ids.size;
  }, [mentorBookings]);

  const totalEarned = completedSessions.reduce(
    (sum, b) => sum + (Number(b.sessionPrice) || 0),
    0
  );

  const openSlotsCount = (mentor?.availableSlots || []).filter(
    (s) => !s.isBooked && isSlotInFuture(s.date, s.time)
  ).length;

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Mentor Hub"
        subtitle={`Welcome back, ${mentor?.name || currentIdentity?.name || 'Mentor'}. Manage mentorship requests, sessions, assigned startups, and availability.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/mentor/profile"
              className="px-3.5 py-2 text-sm font-medium rounded-md border border-[#789783]/40 bg-white text-[#24332B] hover:bg-[#E8EFE9]"
            >
              Profile &amp; Slots ({openSlotsCount} open)
            </Link>
            <Link
              to="/mentor/mentees"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
            >
              <TrendingUp className="w-4 h-4" />
              Startup Progress
            </Link>
          </div>
        }
      />

      {/* Mentor Verification & Expertise Summary */}
      {mentor && (
        <div className="bg-white border border-[#789783]/25 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <AvatarBadge initials={mentor.initials} size="lg" dark />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-[#24332B]">{mentor.name}</h2>
                <VerificationBadge status={mentor.verificationStatus} />
                {mentor.businessDomainLabel && (
                  <StatusBadge status="confirmed" label={mentor.businessDomainLabel} />
                )}
                <StatusBadge status="confirmed" label={mentor.availabilityStatus} />
              </div>
              <p className="text-sm text-[#24332B]/75">{mentor.roleTitle}</p>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#24332B]/70">
                <span className="font-medium text-[#315C49]">{mentor.expertise}</span>
                <span>•</span>
                <span>{mentor.location}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 text-[#315C49] fill-[#315C49]" />
                  {Number(mentor.rating || 0).toFixed(1)} ({mentor.reviewCount || 0} reviews)
                </span>
              </div>
            </div>
          </div>
          <div className="sm:text-right shrink-0">
            <div className="text-xs text-[#24332B]/60">Session Rate</div>
            <div className="text-lg font-semibold text-[#315C49]">
              {formatCurrency(mentor.sessionPrice)}
            </div>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/mentor/mentees"
          className="bg-white border border-[#789783]/25 rounded-lg p-4 hover:border-[#315C49] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#24332B]/65">
            <span>Assigned Founders</span>
            <Users className="w-4 h-4 text-[#315C49]" />
          </div>
          <div className="text-2xl font-semibold text-[#24332B] mt-1.5">
            {assignedFoundersCount}
          </div>
          <div className="text-[11px] text-[#315C49] mt-1">Track startup progress →</div>
        </Link>

        <Link
          to="/mentor/bookings"
          className="bg-white border border-[#789783]/25 rounded-lg p-4 hover:border-[#315C49] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#24332B]/65">
            <span>Pending Requests</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-semibold text-[#24332B] mt-1.5">
            {pendingRequests.length}
          </div>
          <div className="text-[11px] text-[#24332B]/60 mt-1">Awaiting your response</div>
        </Link>

        <Link
          to="/mentor/sessions"
          className="bg-white border border-[#789783]/25 rounded-lg p-4 hover:border-[#315C49] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#24332B]/65">
            <span>Upcoming Sessions</span>
            <Calendar className="w-4 h-4 text-[#315C49]" />
          </div>
          <div className="text-2xl font-semibold text-[#24332B] mt-1.5">
            {upcomingSessions.length}
          </div>
          <div className="text-[11px] text-[#24332B]/60 mt-1">Confirmed on schedule</div>
        </Link>

        <Link
          to="/mentor/earnings"
          className="bg-white border border-[#789783]/25 rounded-lg p-4 hover:border-[#315C49] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#24332B]/65">
            <span>Completed &amp; Earnings</span>
            <IndianRupee className="w-4 h-4 text-[#315C49]" />
          </div>
          <div className="text-2xl font-semibold text-[#315C49] mt-1.5">
            {formatCurrency(totalEarned)}
          </div>
          <div className="text-[11px] text-[#24332B]/60 mt-1">
            {completedSessions.length} session(s) completed
          </div>
        </Link>
      </div>

      {/* Main Split: Incoming Requests + Upcoming Sessions & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-5">
          {/* Pending Mentorship Requests */}
          <section className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#24332B] flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#315C49]" />
                Pending Mentorship Requests ({pendingRequests.length})
              </h3>
              <Link to="/mentor/bookings" className="text-xs font-medium text-[#315C49] hover:underline">
                View all
              </Link>
            </div>

            {pendingRequests.length === 0 ? (
              <p className="text-xs text-[#24332B]/65 py-4 text-center bg-[#F7F8F5] rounded-md">
                No pending mentorship requests right now.
              </p>
            ) : (
              <div className="divide-y divide-[#789783]/15">
                {pendingRequests.map((b) => (
                  <div key={b.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] text-[#789783]">{b.bookingId || b.id}</span>
                        <p className="text-sm font-medium text-[#24332B] truncate">
                          {b.founderName} · <span className="text-[#315C49]">{b.founderBusiness}</span>
                        </p>
                      </div>
                      <p className="text-xs text-[#24332B]/75 mt-0.5">{b.topic}</p>
                      <p className="text-[11px] text-[#24332B]/60 mt-0.5">
                        {formatShortDate(b.date)} at {b.time} · {b.sessionDurationMinutes || 45} mins · Fee: {formatCurrency(b.sessionPrice)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setMeetingModalState({ open: true, booking: b, mode: 'accept' })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Accept &amp; Set Meeting
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateBookingStatus(b.id, 'rejected')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-rose-200 text-rose-800 hover:bg-rose-50 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Accepted Bookings Awaiting Founder Payment */}
          {awaitingPayment.length > 0 && (
            <section className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#24332B]">
                  Accepted — Awaiting Founder Payment ({awaitingPayment.length})
                </h3>
                <Link to="/mentor/bookings" className="text-xs font-medium text-[#315C49] hover:underline">
                  Manage details
                </Link>
              </div>
              <div className="divide-y divide-[#789783]/15">
                {awaitingPayment.map((b) => (
                  <div key={b.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] text-[#789783]">{b.bookingId || b.id}</span>
                        <span className="text-sm font-medium text-[#24332B]">{b.founderName} ({b.founderBusiness})</span>
                        <StatusBadge status={b.paymentStatus} />
                      </div>
                      <p className="text-xs text-[#24332B]/70">
                        {formatShortDate(b.date)} at {b.time} ·{' '}
                        {b.meetingMode === 'online'
                          ? `Online (${b.meetingPlatform})`
                          : `In-person (${b.meetingVenueName}, ${b.meetingCity})`}{' '}
                        · {formatCurrency(b.sessionPrice)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setMeetingModalState({ open: true, booking: b, mode: 'edit' })
                      }
                      className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#789783]/40 text-[#24332B] hover:bg-[#E8EFE9] shrink-0 cursor-pointer"
                    >
                      Edit Meeting
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Reschedule Requests */}
          {rescheduleRequests.length > 0 && (
            <section className="bg-amber-50/70 border border-amber-200 rounded-lg p-5 space-y-3">
              <h3 className="text-sm font-semibold text-amber-950">
                Reschedule Requests ({rescheduleRequests.length})
              </h3>
              <div className="space-y-2.5">
                {rescheduleRequests.map((b) => (
                  <div key={b.id} className="bg-white border border-amber-200 rounded-md p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#24332B]">
                        {b.bookingId || b.id} · {b.founderName} ({b.founderBusiness})
                      </div>
                      <div className="text-[#24332B]/75">
                        Proposed: {formatShortDate(b.rescheduleInfo?.requestedDate)} at {b.rescheduleInfo?.requestedTime}
                        {b.rescheduleInfo?.reason ? ` — "${b.rescheduleInfo.reason}"` : ''}
                      </div>
                    </div>
                    {b.rescheduleInfo?.requestedBy !== 'mentor' && onDecideReschedule && (
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onDecideReschedule(b.id, 'approve')}
                          className="px-2.5 py-1 rounded bg-[#315C49] text-white font-medium cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => onDecideReschedule(b.id, 'decline')}
                          className="px-2.5 py-1 rounded border border-rose-200 text-rose-800 font-medium cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Upcoming Confirmed Sessions */}
          <section className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#24332B] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#315C49]" />
                Upcoming Confirmed Sessions ({upcomingSessions.length})
              </h3>
              <Link to="/mentor/sessions" className="text-xs font-medium text-[#315C49] hover:underline">
                Manage sessions
              </Link>
            </div>

            {upcomingSessions.length === 0 ? (
              <p className="text-xs text-[#24332B]/65 py-4 text-center bg-[#F7F8F5] rounded-md">
                No upcoming confirmed sessions scheduled.
              </p>
            ) : (
              <div className="divide-y divide-[#789783]/15">
                {upcomingSessions.map((s) => (
                  <div key={s.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-[#24332B] truncate">{s.topic}</p>
                        <StatusBadge status={s.paymentStatus || 'paid'} />
                      </div>
                      <p className="text-xs text-[#24332B]/70">
                        {s.founderName} ({s.founderBusiness}) · {formatShortDate(s.date)} at {s.time} ·{' '}
                        {s.meetingMode === 'online'
                          ? `${s.meetingPlatform || 'Online'}`
                          : `${s.meetingVenueName || 'In-person'}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setMeetingModalState({ open: true, booking: s, mode: 'edit' })
                        }
                        className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#789783]/35 text-[#24332B] hover:bg-[#E8EFE9] cursor-pointer"
                      >
                        Meeting
                      </button>
                      {onRequestReschedule && (
                        <button
                          type="button"
                          onClick={() => setRescheduleTarget(s)}
                          className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#789783]/35 text-[#24332B] hover:bg-[#E8EFE9] cursor-pointer"
                        >
                          Reschedule
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onUpdateBookingStatus(s.id, 'completed')}
                        className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] shrink-0 cursor-pointer"
                      >
                        Mark Completed
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Mentor Notifications & Quick Links */}
        <div className="lg:col-span-5 space-y-5">
          <section className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#24332B] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#315C49]" />
              Mentor Notifications ({notifications.length})
            </h3>
            {notifications.length === 0 ? (
              <p className="text-xs text-[#24332B]/65 py-4 text-center bg-[#F7F8F5] rounded-md">
                No mentor notifications yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {notifications.slice(0, 5).map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-md border p-3 text-xs ${
                      n.read ? 'bg-white border-[#789783]/20' : 'bg-[#E8EFE9]/60 border-[#315C49]/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#24332B]">{n.title}</span>
                      <span className="text-[11px] text-[#24332B]/55">{formatShortDate(n.createdAt)}</span>
                    </div>
                    <p className="text-[#24332B]/75 mt-1">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-[#24332B]">Mentor Tools</h3>
            <div className="grid grid-cols-1 gap-2 text-xs">
              <Link to="/mentor/profile" className="rounded-md border border-[#789783]/25 px-3 py-2.5 font-medium text-[#24332B] hover:bg-[#E8EFE9] flex items-center justify-between">
                <span>Update Expertise &amp; Time Slots</span>
                <span className="text-[#315C49]">→</span>
              </Link>
              <Link to="/mentor/mentees" className="rounded-md border border-[#789783]/25 px-3 py-2.5 font-medium text-[#24332B] hover:bg-[#E8EFE9] flex items-center justify-between">
                <span>Startup Progress &amp; Feedback Log</span>
                <span className="text-[#315C49]">→</span>
              </Link>
              <Link to="/mentor/earnings" className="rounded-md border border-[#789783]/25 px-3 py-2.5 font-medium text-[#24332B] hover:bg-[#E8EFE9] flex items-center justify-between">
                <span>Session Earnings Summary</span>
                <span className="text-[#315C49]">→</span>
              </Link>
            </div>
          </section>
        </div>
      </div>

      <MeetingConfigModal
        open={meetingModalState.open}
        booking={meetingModalState.booking}
        mode={meetingModalState.mode}
        onClose={() => setMeetingModalState({ open: false, booking: null, mode: 'accept' })}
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

export function MentorStartupProgressView({ mentor, bookings = [] }) {
  const mentorId = mentor?.id || 'default';
  const [guidanceByFounder, setGuidanceByFounder] = useState(() => loadGuidance(mentorId));
  const [selectedFounderKey, setSelectedFounderKey] = useState('');
  const [stage, setStage] = useState(STARTUP_STAGES[1]);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setGuidanceByFounder(loadGuidance(mentorId));
  }, [mentorId]);

  useEffect(() => {
    saveGuidance(mentorId, guidanceByFounder);
  }, [mentorId, guidanceByFounder]);

  const mentees = useMemo(() => {
    const map = new Map();
    bookings
      .filter((b) => b.mentorId === mentor?.id && b.status !== 'rejected' && b.status !== 'cancelled')
      .forEach((b) => {
        const key = b.founderId || b.founderBusiness;
        if (!map.has(key)) {
          map.set(key, {
            key,
            founderName: b.founderName,
            founderBusiness: b.founderBusiness,
            sessions: [],
          });
        }
        map.get(key).sessions.push(b);
      });
    return Array.from(map.values());
  }, [bookings, mentor?.id]);

  useEffect(() => {
    if (!selectedFounderKey && mentees.length > 0) {
      setSelectedFounderKey(mentees[0].key);
    }
  }, [mentees, selectedFounderKey]);

  const activeMentee = mentees.find((m) => m.key === selectedFounderKey) || mentees[0] || null;
  const activeGuidance = activeMentee ? guidanceByFounder[activeMentee.key] || { stage: STARTUP_STAGES[1], entries: [] } : null;

  const handleAddGuidance = (e) => {
    e.preventDefault();
    if (!activeMentee) return;
    if (feedbackNote.trim().length < 8) {
      setError('Enter actionable mentoring feedback (at least 8 characters).');
      return;
    }
    setError('');
    const newEntry = {
      id: `g-${Date.now()}`,
      stage,
      feedbackNote: feedbackNote.trim(),
      nextAction: nextAction.trim(),
      createdAt: new Date().toISOString(),
    };
    setGuidanceByFounder((prev) => {
      const current = prev[activeMentee.key] || { stage, entries: [] };
      return {
        ...prev,
        [activeMentee.key]: {
          stage,
          entries: [newEntry, ...(current.entries || [])],
        },
      };
    });
    setFeedbackNote('');
    setNextAction('');
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Startup Progress & Guidance History"
        subtitle="Track milestones for assigned founders and maintain structured session feedback."
        actions={
          <Link
            to="/mentor-hub"
            className="px-3.5 py-2 text-sm font-medium rounded-md border border-[#789783]/40 bg-white text-[#24332B] hover:bg-[#E8EFE9]"
          >
            Back to Mentor Hub
          </Link>
        }
      />

      {mentees.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No assigned startups yet"
          description="Accepted or completed mentorship sessions with founders will appear here for progress tracking and feedback history."
          action={
            <Link
              to="/mentor/bookings"
              className="inline-flex px-3.5 py-2 text-sm rounded-md bg-[#315C49] text-white"
            >
              Review Booking Requests
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Assigned Startups List */}
          <aside className="lg:col-span-4 space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[#24332B]/65">
              Assigned Startups ({mentees.length})
            </h2>
            {mentees.map((m) => {
              const saved = guidanceByFounder[m.key];
              const isSelected = activeMentee?.key === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setSelectedFounderKey(m.key)}
                  className={`w-full text-left rounded-lg border p-4 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#E8EFE9] border-[#315C49]'
                      : 'bg-white border-[#789783]/25 hover:bg-[#F7F8F5]'
                  }`}
                >
                  <div className="font-semibold text-sm text-[#24332B]">{m.founderBusiness}</div>
                  <div className="text-xs text-[#24332B]/70 mt-0.5">{m.founderName}</div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#315C49] font-medium">
                    <span>{saved?.stage || 'Early Operations'}</span>
                    <span>{m.sessions.length} session(s)</span>
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Progress & Feedback History */}
          {activeMentee && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#789783]/15">
                  <div>
                    <h2 className="text-base font-semibold text-[#24332B]">
                      {activeMentee.founderBusiness}
                    </h2>
                    <p className="text-xs text-[#24332B]/70">
                      Founder: {activeMentee.founderName} · {activeMentee.sessions.length} mentoring session(s)
                    </p>
                  </div>
                  <StatusBadge status="confirmed" label={activeGuidance?.stage || 'Early Operations'} />
                </div>

                <form onSubmit={handleAddGuidance} className="space-y-3 bg-[#F7F8F5] border border-[#789783]/20 rounded-lg p-4">
                  <h3 className="text-xs font-semibold text-[#24332B] flex items-center gap-1.5">
                    <MessageSquarePlus className="w-4 h-4 text-[#315C49]" />
                    Record Feedback &amp; Next Milestone
                  </h3>
                  {error && <p className="text-xs text-rose-700">{error}</p>}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="block text-xs font-medium text-[#24332B]/80">
                      Startup Stage
                      <select
                        value={stage}
                        onChange={(e) => setStage(e.target.value)}
                        className="mt-1 w-full px-3 py-1.5 text-xs bg-white border border-[#789783]/35 rounded-md"
                      >
                        {STARTUP_STAGES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-medium text-[#24332B]/80">
                      Agreed Next Action Item
                      <input
                        type="text"
                        value={nextAction}
                        onChange={(e) => setNextAction(e.target.value)}
                        placeholder="e.g., Finalize FSSAI & retail margin sheet"
                        className="mt-1 w-full px-3 py-1.5 text-xs bg-white border border-[#789783]/35 rounded-md"
                      />
                    </label>
                  </div>
                  <label className="block text-xs font-medium text-[#24332B]/80">
                    Session Guidance &amp; Feedback *
                    <textarea
                      rows="2"
                      value={feedbackNote}
                      onChange={(e) => setFeedbackNote(e.target.value)}
                      placeholder="Summarize advice given, risks flagged, and metrics reviewed..."
                      className="mt-1 w-full px-3 py-1.5 text-xs bg-white border border-[#789783]/35 rounded-md"
                    />
                  </label>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                    >
                      Save Guidance Entry
                    </button>
                  </div>
                </form>

                {/* Chronological Guidance & Session History */}
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#24332B]/65">
                    Guidance &amp; Session History
                  </h3>
                  {(activeGuidance?.entries || []).length === 0 ? (
                    <p className="text-xs text-[#24332B]/60">
                      No feedback notes recorded yet. Add your first guidance entry above.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {activeGuidance.entries.map((entry) => (
                        <div key={entry.id} className="rounded-md border border-[#789783]/20 p-3 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#315C49] inline-flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5" />
                              {entry.stage}
                            </span>
                            <span className="text-[11px] text-[#24332B]/55">
                              {formatShortDate(entry.createdAt)}
                            </span>
                          </div>
                          <p className="text-[#24332B] leading-relaxed">{entry.feedbackNote}</p>
                          {entry.nextAction && (
                            <p className="text-[#24332B]/75">
                              <strong>Next step:</strong> {entry.nextAction}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#789783]/15 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#24332B]/60">
                      Booked Mentoring Sessions
                    </p>
                    {activeMentee.sessions.map((s) => (
                      <div key={s.id} className="flex items-center justify-between text-xs bg-[#F7F8F5] px-3 py-2 rounded">
                        <div>
                          <span className="font-medium text-[#24332B]">{s.topic}</span>
                          <span className="text-[#24332B]/60"> · {formatShortDate(s.date)} {s.time}</span>
                        </div>
                        <StatusBadge status={s.status} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
