import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Globe,
  Layers,
  MapPin,
  Search,
  Star,
  X,
} from 'lucide-react';
import {
  BUSINESS_DOMAINS,
  findDomainByIdOrLabel,
  getDomainMeta,
} from '../../../shared/complianceEngine.js';
import {
  EXPERTISE_OPTIONS,
  LANGUAGE_OPTIONS,
  LOCATION_OPTIONS,
} from './data.js';
import { formatCurrency, isSlotAvailable } from './storage.js';
import {
  AvatarBadge,
  EmptyState,
  SectionHeader,
  StatusBadge,
  VerificationBadge,
} from './components.jsx';

export default function MentorDiscover({
  mentors = [],
  bookings = [],
  activeRole,
  founderDomain = '',
  founderSecondaryDomains = [],
  demoMode,
}) {
  const defaultDomainId = useMemo(() => {
    if (!founderDomain) return 'All';
    const meta = findDomainByIdOrLabel(founderDomain);
    return meta?.id || 'All';
  }, [founderDomain]);

  const [query, setQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState(defaultDomainId);
  const [verificationFilter, setVerificationFilter] = useState('all');
  const [expertise, setExpertise] = useState('All');
  const [language, setLanguage] = useState('All');
  const [location, setLocation] = useState('All');

  useEffect(() => {
    setDomainFilter(defaultDomainId);
  }, [defaultDomainId]);

  const eligibleMentors = useMemo(
    () => mentors.filter((m) => m.verificationStatus !== 'rejected'),
    [mentors]
  );

  const dynamicExpertise = useMemo(() => {
    const set = new Set(EXPERTISE_OPTIONS);
    eligibleMentors.forEach((m) => m.expertise && set.add(m.expertise));
    return Array.from(set);
  }, [eligibleMentors]);

  const dynamicLocations = useMemo(() => {
    const set = new Set(LOCATION_OPTIONS);
    eligibleMentors.forEach((m) => m.location && set.add(m.location));
    return Array.from(set);
  }, [eligibleMentors]);

  const hasFilters =
    query.trim() !== '' ||
    domainFilter !== defaultDomainId ||
    verificationFilter !== 'all' ||
    expertise !== 'All' ||
    language !== 'All' ||
    location !== 'All';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return eligibleMentors.filter((m) => {
      const mDomain =
        m.businessDomain ||
        findDomainByIdOrLabel(m.expertise || '')?.id ||
        'other';
      const matchesDomain =
        domainFilter === 'All' ||
        mDomain === domainFilter ||
        (Array.isArray(m.secondaryDomains) && m.secondaryDomains.includes(domainFilter));

      const matchesVerification =
        verificationFilter === 'all' ||
        (verificationFilter === 'verified' && m.verificationStatus === 'approved') ||
        (verificationFilter === 'pending' && m.verificationStatus === 'pending');

      const matchesQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.expertise.toLowerCase().includes(q) ||
        (m.roleTitle || '').toLowerCase().includes(q) ||
        (m.background || '').toLowerCase().includes(q) ||
        (m.businessDomainLabel || '').toLowerCase().includes(q);
      const matchesExpertise = expertise === 'All' || m.expertise === expertise;
      const matchesLanguage =
        language === 'All' || (m.languages || []).includes(language);
      const matchesLocation = location === 'All' || m.location === location;
      return (
        matchesDomain &&
        matchesVerification &&
        matchesQuery &&
        matchesExpertise &&
        matchesLanguage &&
        matchesLocation
      );
    });
  }, [
    eligibleMentors,
    domainFilter,
    verificationFilter,
    query,
    expertise,
    language,
    location,
  ]);

  const resetFilters = () => {
    setQuery('');
    setDomainFilter(defaultDomainId);
    setVerificationFilter('all');
    setExpertise('All');
    setLanguage('All');
    setLocation('All');
  };

  const founderDomainLabel =
    defaultDomainId !== 'All' ? getDomainMeta(defaultDomainId).label : '';

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Udhyora Mentor Connect"
        subtitle={
          founderDomainLabel
            ? `Showing mentors matched to your ${founderDomainLabel} domain${
                founderSecondaryDomains.length
                  ? ` (+${founderSecondaryDomains.length} secondary domain)`
                  : ''
              }. Switch the domain filter anytime to explore cross-domain advisors.`
            : 'Browse registered mentors for scaling, branding, finance, logistics, and compliance.'
        }
        actions={
          <Link
            to="/mentor/bookings"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#315C49] text-white text-sm font-medium hover:bg-[#274b3b]"
          >
            <Calendar className="w-4 h-4" aria-hidden="true" />
            {activeRole === 'mentor' ? 'Incoming Requests' : 'My Bookings & Slots'}
          </Link>
        }
      />

      {/* Search & Filters */}
      <div className="bg-white border border-[#789783]/25 rounded-lg p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search
              className="w-4 h-4 text-[#789783] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search mentors by name, expertise, or domain..."
              aria-label="Search mentors"
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B] placeholder:text-[#24332B]/45 focus:outline-none focus:ring-1 focus:ring-[#315C49] focus:bg-white"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              aria-label="Filter by business domain"
              className="w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B] focus:outline-none focus:ring-1 focus:ring-[#315C49]"
            >
              <option value="All">All Domains (Cross-domain)</option>
              {BUSINESS_DOMAINS.map((dom) => (
                <option key={dom.id} value={dom.id}>
                  {dom.label}
                  {dom.id === defaultDomainId ? ' (Your Domain)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={verificationFilter}
              onChange={(e) => setVerificationFilter(e.target.value)}
              aria-label="Filter by verification status"
              className="w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B] focus:outline-none focus:ring-1 focus:ring-[#315C49]"
            >
              <option value="all">All Eligible (Verified &amp; Pending)</option>
              <option value="verified">Verified Only</option>
              <option value="pending">Pending Verification</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={expertise}
              onChange={(e) => setExpertise(e.target.value)}
              aria-label="Filter by expertise"
              className="w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B] focus:outline-none focus:ring-1 focus:ring-[#315C49]"
            >
              <option value="All">All expertise</option>
              {dynamicExpertise.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-3">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Filter by language"
              className="w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B] focus:outline-none focus:ring-1 focus:ring-[#315C49]"
            >
              <option value="All">All languages</option>
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              aria-label="Filter by location"
              className="w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B] focus:outline-none focus:ring-1 focus:ring-[#315C49]"
            >
              <option value="All">All locations</option>
              {dynamicLocations.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-6 flex flex-wrap items-center justify-between gap-2 text-xs text-[#24332B]/70 px-1">
            <span>
              Showing <strong className="text-[#24332B]">{filtered.length}</strong> of{' '}
              {eligibleMentors.length} registered mentor(s)
              {domainFilter !== 'All'
                ? ` in ${getDomainMeta(domainFilter).label}`
                : ' across all domains'}
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-[#315C49] font-medium hover:underline cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Reset filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No mentors match your active domain or filters"
          description={
            domainFilter !== 'All'
              ? `No mentors are registered under ${getDomainMeta(domainFilter).label} matching your filters yet. You can view all cross-domain mentors or reset filters.`
              : 'Try broadening your expertise, language, or verification status filter.'
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {domainFilter !== 'All' && (
                <button
                  type="button"
                  onClick={() => setDomainFilter('All')}
                  className="px-3.5 py-2 text-sm rounded-md bg-[#315C49] text-white font-medium hover:bg-[#274b3b] cursor-pointer"
                >
                  Show All Domains
                </button>
              )}
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-3.5 py-2 text-sm rounded-md border border-[#789783]/40 text-[#24332B] font-medium hover:bg-[#E8EFE9] cursor-pointer"
                >
                  Reset filters
                </button>
              )}
            </div>
          }
        />
      ) : (
        <div className="bg-white border border-[#789783]/25 rounded-lg divide-y divide-[#789783]/20">
          {filtered.map((mentor) => {
            const openSlots = (mentor.availableSlots || []).filter((s) =>
              isSlotAvailable(mentor, bookings, s.date, s.time)
            ).length;
            const domLabel =
              mentor.businessDomainLabel ||
              getDomainMeta(mentor.businessDomain || mentor.expertise).label;

            return (
              <article
                key={mentor.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#F7F8F5]/60 transition-colors"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <AvatarBadge initials={mentor.initials} size="lg" />
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-[#24332B]">
                        {mentor.name}
                      </h2>
                      <VerificationBadge status={mentor.verificationStatus} />
                      <StatusBadge
                        status="confirmed"
                        label={domLabel}
                      />
                      {demoMode && mentor.isDemo && (
                        <span className="text-[11px] text-[#789783] font-medium">
                          Demo
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#24332B]/75">{mentor.roleTitle}</p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#24332B]/75 pt-1">
                      <span className="inline-flex items-center gap-1 font-medium text-[#315C49]">
                        <Layers className="w-3.5 h-3.5 text-[#789783]" aria-hidden="true" />
                        {mentor.expertise}
                      </span>
                      <span>{mentor.experienceYears} yrs experience</span>
                      <span className="inline-flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5 text-[#789783]" aria-hidden="true" />
                        {(mentor.languages || ['English']).join(', ')}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#789783]" aria-hidden="true" />
                        {mentor.location}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Star
                          className="w-3.5 h-3.5 text-[#315C49] fill-[#315C49]"
                          aria-hidden="true"
                        />
                        <strong className="text-[#24332B]">
                          {Number(mentor.rating || 5).toFixed(1)}
                        </strong>{' '}
                        ({mentor.reviewCount || 0})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#789783]" aria-hidden="true" />
                        {openSlots} open future slot{openSlots === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-[#789783]/15">
                  <div className="lg:text-right">
                    <div className="text-base font-semibold text-[#24332B]">
                      {formatCurrency(mentor.sessionPrice)}
                    </div>
                    <div className="text-xs text-[#24332B]/60">per 45 min session</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/mentor/profile?id=${mentor.id}`}
                      className="px-3 py-1.5 text-sm font-medium rounded-md border border-[#789783]/40 text-[#24332B] bg-white hover:bg-[#E8EFE9]"
                    >
                      View Profile
                    </Link>
                    {activeRole !== 'mentor' && (
                      <Link
                        to={`/mentor/bookings?mentorId=${mentor.id}`}
                        className="px-3 py-1.5 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
                      >
                        Book
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
