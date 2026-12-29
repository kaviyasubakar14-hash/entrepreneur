import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Globe,
  GraduationCap,
  MapPin,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { EXPERTISE_OPTIONS, getRelativeDate } from './data.js';
import { BUSINESS_DOMAINS, getDomainMeta } from '../../../shared/complianceEngine.js';
import {
  formatCurrency,
  formatShortDate,
  getLocalTodayString,
  isSlotAvailable,
  isSlotInFuture,
  normalizeSlotKey,
} from './storage.js';
import {
  AvatarBadge,
  ConfirmModal,
  EmptyState,
  SectionHeader,
  StatusBadge,
  VerificationBadge,
} from './components.jsx';

export default function MentorProfile({
  mentors,
  bookings,
  activeRole,
  activeMentorId,
  demoMode,
  onUpdateMentor,
  onAddMentorSlot,
  onRemoveMentorSlot,
}) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const paramId = searchParams.get('id');
  if (activeRole === 'founder' && !paramId) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Select a mentor to view profile"
        description="Browse verified mentors in Mentor Connect to open a mentor profile."
        action={
          <Link
            to="/mentor/discover"
            className="inline-flex px-3.5 py-2 text-sm rounded-md bg-[#315C49] text-white"
          >
            Browse Verified Mentors
          </Link>
        }
      />
    );
  }
  const eligibleMentors = mentors.filter((m) => m.verificationStatus !== 'rejected');
  const fallbackId =
    activeRole === 'mentor' && activeMentorId
      ? activeMentorId
      : eligibleMentors[0]?.id;
  const targetId = paramId || fallbackId;
  const rawMentor = mentors.find((m) => m.id === targetId) || null;

  const isOwnProfile =
    activeRole === 'mentor' && Boolean(rawMentor) && rawMentor.id === activeMentorId;

  const canViewMentor =
    rawMentor && (rawMentor.verificationStatus !== 'rejected' || isOwnProfile);
  const mentor = canViewMentor ? rawMentor : null;

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState('');
  const [slotDate, setSlotDate] = useState(() => getRelativeDate(2));
  const [slotTime, setSlotTime] = useState('11:00 AM');
  const [slotError, setSlotError] = useState('');
  const [slotToRemove, setSlotToRemove] = useState(null);

  useEffect(() => {
    if (mentor) {
      setForm({
        name: mentor.name,
        businessDomain: mentor.businessDomain || 'other',
        secondaryDomains: Array.isArray(mentor.secondaryDomains) ? mentor.secondaryDomains : [],
        roleTitle: mentor.roleTitle,
        expertise: mentor.expertise,
        location: mentor.location,
        sessionPrice: String(mentor.sessionPrice),
        languages: (mentor.languages || ['English']).join(', '),
        background: mentor.background,
        availabilityStatus: mentor.availabilityStatus,
      });
      setEditing(false);
      setFormError('');
      setSlotError('');
    }
  }, [mentor?.id]);

  if (activeRole === 'mentor' && !activeMentorId && !paramId) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="No mentor profile linked to this account"
        description="Contact Udhyora Admin to link a mentorProfileId to your authenticated user account."
      />
    );
  }

  if (!mentor) {
    return (
      <EmptyState
        title="Mentor profile unavailable"
        description="Only verified mentor profiles are visible publicly. Choose a verified mentor from Udhyora Mentor Connect."
        action={
          <Link
            to="/mentor/discover"
            className="inline-flex px-3.5 py-2 text-sm rounded-md bg-[#315C49] text-white"
          >
            Back to Mentor Discovery
          </Link>
        }
      />
    );
  }

  // Reviews are public feedback attached to the mentor (no private founder email/notes).
  const mentorReviews = bookings.filter(
    (b) => b.mentorId === mentor.id && b.review
  );

  // Display only future slots; owning mentor also sees reserved state clearly.
  const futureSlots = mentor.availableSlots
    .filter((s) => isSlotInFuture(s.date, s.time))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!isOwnProfile) return;
    const priceNum = Number(form.sessionPrice);
    if (!form.name.trim() || !form.roleTitle.trim() || !form.location.trim()) {
      setFormError('Name, role title, and location are required.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 100) {
      setFormError('Enter a valid session price (at least Rs. 100).');
      return;
    }
    const langs = form.languages
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (langs.length === 0) {
      setFormError('Specify at least one language.');
      return;
    }
    setFormError('');
    const result = await onUpdateMentor(mentor.id, {
      name: form.name.trim(),
      businessDomain: form.businessDomain,
      secondaryDomains: (form.secondaryDomains || []).filter(
        (d) => d && d !== form.businessDomain
      ),
      roleTitle: form.roleTitle.trim(),
      expertise: form.expertise,
      location: form.location.trim(),
      sessionPrice: priceNum,
      languages: langs,
      background: form.background.trim(),
      availabilityStatus: form.availabilityStatus.trim() || 'Available',
    });
    if (result?.ok !== false) {
      setEditing(false);
    } else if (result?.error) {
      setFormError(result.error);
    }
  };

  const handleAddSlot = async (e) => {
    e.preventDefault();
    if (!isOwnProfile) return;
    if (!slotDate || !slotTime.trim()) {
      setSlotError('Choose both a future date and a time label.');
      return;
    }
    if (!isSlotInFuture(slotDate, slotTime.trim())) {
      setSlotError('Availability slots must be in the future.');
      return;
    }
    const duplicate = mentor.availableSlots.some(
      (s) =>
        normalizeSlotKey(s.date, s.time) ===
        normalizeSlotKey(slotDate, slotTime.trim())
    );
    if (duplicate) {
      setSlotError('This date and time slot already exists.');
      return;
    }
    setSlotError('');
    const result = await onAddMentorSlot(mentor.id, {
      date: slotDate,
      time: slotTime.trim(),
    });
    if (result?.ok === false && result.error) {
      setSlotError(result.error);
    }
  };

  const switchableMentors = demoMode
    ? eligibleMentors
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={activeRole === 'mentor' ? '/mentor-hub' : '/mentor/discover'}
          className="inline-flex items-center gap-1.5 text-sm text-[#315C49] font-medium hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {activeRole === 'mentor' ? 'Back to Mentor Hub' : 'All Verified Mentors'}
        </Link>

        {demoMode && switchableMentors.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="mentor-switch" className="text-xs text-[#24332B]/65">
              Preview Profile:
            </label>
            <select
              id="mentor-switch"
              value={mentor.id}
              onChange={(e) => navigate(`/mentor/profile?id=${e.target.value}`)}
              className="text-xs bg-white border border-[#789783]/35 rounded-md px-2.5 py-1.5 text-[#24332B]"
            >
              {switchableMentors.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {isOwnProfile && mentor.verificationStatus === 'pending' && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-xs text-amber-900">
          <strong>Application Status: Pending Admin Approval.</strong> Your mentor profile is linked to your account and awaiting review by Udyora Admin. It will appear in Mentor Discovery once approved.
        </div>
      )}

      {isOwnProfile && mentor.verificationStatus === 'rejected' && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg px-4 py-3 text-xs text-rose-900 space-y-1">
          <p>
            <strong>Application Status: Rejected.</strong> Your profile is currently hidden from Mentor Discovery.
          </p>
          {mentor.rejectionReason && (
            <p>
              <strong>Reason:</strong> {mentor.rejectionReason}
            </p>
          )}
        </div>
      )}

      {isOwnProfile && mentor.verificationStatus === 'approved' && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 text-xs text-emerald-900">
          <strong>Application Status: Approved.</strong> Your mentor profile is active and visible to founders in Mentor Discovery.
        </div>
      )}

      <SectionHeader
        title={mentor.name}
        subtitle={`${mentor.roleTitle}${demoMode && mentor.isDemo ? ' • Demo profile' : ''}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isOwnProfile && (
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="px-3.5 py-2 text-sm font-medium rounded-md border border-[#789783]/40 bg-white text-[#24332B] hover:bg-[#E8EFE9]"
              >
                {editing ? 'Cancel Edit' : 'Edit My Profile'}
              </button>
            )}
            {activeRole !== 'mentor' && mentor.verificationStatus !== 'rejected' && (
              <Link
                to={`/mentor/bookings?mentorId=${mentor.id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
              >
                <Calendar className="w-4 h-4" aria-hidden="true" />
                Request Booking
              </Link>
            )}
          </div>
        }
      />

      {editing && form && isOwnProfile && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-[#315C49]/35 rounded-lg p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-[#24332B]">
            Manage Mentor Profile
          </h2>
          {formError && (
            <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded px-3 py-2">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block text-xs font-medium text-[#24332B]/80">
              Full Name
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Title / Headline
              <input
                type="text"
                value={form.roleTitle}
                onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Area of Expertise
              <input
                type="text"
                value={form.expertise}
                onChange={(e) => setForm({ ...form, expertise: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Primary Business Domain
              <select
                value={form.businessDomain}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setForm({
                    ...form,
                    businessDomain: nextId,
                    secondaryDomains: (form.secondaryDomains || []).filter((d) => d !== nextId),
                  });
                }}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
              >
                {BUSINESS_DOMAINS.map((dom) => (
                  <option key={dom.id} value={dom.id}>
                    {dom.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="md:col-span-2 space-y-1.5">
              <span className="block text-xs font-medium text-[#24332B]/80">
                Additional Business Domains (optional multi-domain)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {BUSINESS_DOMAINS.filter(
                  (d) => d.id !== form.businessDomain && d.id !== 'other'
                ).map((dom) => {
                  const checked = (form.secondaryDomains || []).includes(dom.id);
                  return (
                    <button
                      key={dom.id}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          secondaryDomains: checked
                            ? (form.secondaryDomains || []).filter((x) => x !== dom.id)
                            : [...(form.secondaryDomains || []), dom.id],
                        })
                      }
                      className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer ${
                        checked
                          ? 'bg-[#E8EFE9] border-[#315C49] text-[#315C49]'
                          : 'bg-[#F7F8F5] border-[#789783]/35 text-[#24332B]/75 hover:bg-[#E8EFE9]/60'
                      }`}
                    >
                      {checked ? '✓ ' : '+ '}
                      {dom.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Session Price (INR)
              <input
                type="number"
                min="100"
                step="50"
                value={form.sessionPrice}
                onChange={(e) => setForm({ ...form, sessionPrice: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Location
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Languages (comma separated)
              <input
                type="text"
                value={form.languages}
                onChange={(e) => setForm({ ...form, languages: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80 md:col-span-2">
              Availability Label
              <input
                type="text"
                value={form.availabilityStatus}
                onChange={(e) =>
                  setForm({ ...form, availabilityStatus: e.target.value })
                }
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80 md:col-span-2">
              Professional Background
              <textarea
                rows="3"
                value={form.background}
                onChange={(e) => setForm({ ...form, background: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-3.5 py-2 text-sm rounded-md border border-[#789783]/40 text-[#24332B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
            >
              Save Profile
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5 min-w-0">
          <div className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <AvatarBadge initials={mentor.initials} size="lg" dark />
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-[#315C49]">
                    {mentor.expertise}
                  </span>
                  <StatusBadge
                    status="confirmed"
                    label={mentor.businessDomainLabel || getDomainMeta(mentor.businessDomain || 'other').label}
                  />
                  {(mentor.secondaryDomains || [])
                    .filter((d) => d && d !== mentor.businessDomain)
                    .map((secId) => (
                      <span
                        key={secId}
                        className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F7F8F5] text-[#24332B]/80 border border-[#789783]/30"
                      >
                        +{getDomainMeta(secId).label}
                      </span>
                    ))}
                  <VerificationBadge status={mentor.verificationStatus} />
                  <StatusBadge status="confirmed" label={mentor.availabilityStatus} />
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#24332B]/75">
                  <span>{mentor.experienceYears} years experience</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#789783]" aria-hidden="true" />
                    {mentor.location}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5 text-[#789783]" aria-hidden="true" />
                    {mentor.languages.join(', ')}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Star
                      className="w-3.5 h-3.5 text-[#315C49] fill-[#315C49]"
                      aria-hidden="true"
                    />
                    {mentor.rating.toFixed(1)} ({mentor.reviewCount} reviews)
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#789783]/15">
              <h2 className="text-sm font-semibold text-[#24332B] mb-1.5">
                Professional Background
              </h2>
              <p className="text-sm text-[#24332B]/80 leading-relaxed">
                {mentor.background}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#789783]/15">
              <div>
                <h3 className="text-sm font-semibold text-[#24332B] mb-2 flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-[#315C49]" aria-hidden="true" />
                  Qualifications
                </h3>
                <ul className="space-y-1.5 text-sm text-[#24332B]/80">
                  {mentor.qualifications.map((q) => (
                    <li key={q} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#789783] mt-2 shrink-0" />
                      <span>{q}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[#24332B] mb-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#315C49]" aria-hidden="true" />
                  Areas of Guidance
                </h3>
                <ul className="space-y-1.5 text-sm text-[#24332B]/80">
                  {mentor.areasOfGuidance.map((area) => (
                    <li key={area} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#315C49] mt-2 shrink-0" />
                      <span>{area}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#789783]/25 rounded-lg p-5">
            <h2 className="text-sm font-semibold text-[#24332B] mb-3">
              Ratings &amp; Reviews
            </h2>
            {mentorReviews.length === 0 ? (
              <p className="text-sm text-[#24332B]/65">
                No reviews published yet.
              </p>
            ) : (
              <div className="divide-y divide-[#789783]/15">
                {mentorReviews.map((b) => (
                  <div key={b.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#24332B]">
                        {b.founderBusiness}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#315C49]">
                        <Star
                          className="w-3.5 h-3.5 fill-[#315C49]"
                          aria-hidden="true"
                        />
                        {b.review.rating}/5
                      </span>
                    </div>
                    <p className="text-sm text-[#24332B]/75 mt-1">
                      {b.review.comment}
                    </p>
                    <p className="text-[11px] text-[#24332B]/50 mt-1">
                      {formatShortDate(b.review.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Price & Future Slots */}
        <div className="space-y-4">
          <div className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-4">
            <div className="pb-3 border-b border-[#789783]/20 flex items-baseline justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-[#789783]">
                Session Price
              </span>
              <span className="text-xl font-semibold text-[#315C49]">
                {formatCurrency(mentor.sessionPrice)}
              </span>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#24332B] mb-2">
                Upcoming Time Slots
              </h3>
              {futureSlots.length === 0 ? (
                <p className="text-xs text-[#24332B]/65">
                  No upcoming future slots published.
                </p>
              ) : (
                <div className="space-y-2">
                  {futureSlots.map((slot) => {
                    const available = isSlotAvailable(
                      mentor,
                      bookings,
                      slot.date,
                      slot.time
                    );
                    return (
                      <div
                        key={slot.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md border text-xs ${
                          !available
                            ? 'bg-[#F7F8F5] border-[#789783]/20 text-[#24332B]/55'
                            : 'bg-[#E8EFE9]/45 border-[#789783]/30 text-[#24332B]'
                        }`}
                      >
                        <div>
                          <div className="font-medium">
                            {formatShortDate(slot.date)}
                          </div>
                          <div className="text-[#24332B]/70">{slot.time}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          {isOwnProfile ? (
                            available ? (
                              <button
                                type="button"
                                onClick={() => setSlotToRemove(slot)}
                                className="p-1 text-rose-700 hover:bg-rose-50 rounded"
                                aria-label={`Remove slot on ${slot.date} at ${slot.time}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <span className="text-[11px] font-medium">Reserved</span>
                            )
                          ) : !available ? (
                            <span className="text-[11px] font-medium">Reserved</span>
                          ) : activeRole !== 'mentor' ? (
                            <Link
                              to={`/mentor/bookings?mentorId=${mentor.id}&date=${slot.date}&time=${encodeURIComponent(
                                slot.time
                              )}`}
                              className="px-2.5 py-1 rounded bg-[#315C49] text-white font-medium hover:bg-[#274b3b]"
                            >
                              Select
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {isOwnProfile && (
              <form
                onSubmit={handleAddSlot}
                className="pt-3 border-t border-[#789783]/20 space-y-2.5"
              >
                <h4 className="text-xs font-semibold text-[#24332B]">
                  Add Future Availability Slot
                </h4>
                {slotError && (
                  <p className="text-xs text-rose-700">{slotError}</p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    min={getLocalTodayString()}
                    value={slotDate}
                    onChange={(e) => setSlotDate(e.target.value)}
                    aria-label="Slot date"
                    className="px-2.5 py-1.5 text-xs bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                  />
                  <input
                    type="text"
                    value={slotTime}
                    onChange={(e) => setSlotTime(e.target.value)}
                    placeholder="e.g. 04:00 PM"
                    aria-label="Slot time"
                    className="px-2.5 py-1.5 text-xs bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add Slot
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(slotToRemove)}
        title="Remove availability slot?"
        message={
          slotToRemove
            ? `Remove ${formatShortDate(slotToRemove.date)} at ${slotToRemove.time} from your upcoming availability?`
            : ''
        }
        confirmLabel="Remove Slot"
        destructive
        onCancel={() => setSlotToRemove(null)}
        onConfirm={() => {
          const target = slotToRemove;
          setSlotToRemove(null);
          if (target) onRemoveMentorSlot(mentor.id, target.id);
        }}
      />
    </div>
  );
}
