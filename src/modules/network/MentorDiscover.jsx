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
  domainCounts: backendDomainCounts = {},
  totalEligibleMentors = 0,
  bookings = [],
  activeRole,
  founderDomain = '',
  founderSecondaryDomains = [],
  demoMode,
  onFetchMentors,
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
  const [remoteResult, setRemoteResult] = useState(null);
  const [fetchingMentors, setFetchingMentors] = useState(false);

  useEffect(() => {
    setDomainFilter(defaultDomainId);
  }, [defaultDomainId]);

  useEffect(() => {
    if (demoMode || typeof onFetchMentors !== 'function') {
      setRemoteResult(null);
      return undefined;
    }
    let cancelled = false;
    setFetchingMentors(true);
    const timer = window.setTimeout(() => {
      onFetchMentors({
        domain: domainFilter,
        verificationStatus: verificationFilter,
        expertise,
        language,
        location,
        search: query,
      })
        .then((res) => {
          if (!cancelled && res && Array.isArray(res.mentors)) {
            setRemoteResult(res);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setFetchingMentors(false);
        });
    }, query.trim() ? 180 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    demoMode,
    onFetchMentors,
    domainFilter,
    verificationFilter,
    expertise,
    language,
    location,
    query,
  ]);

  const eligibleMentors = useMemo(
    () => mentors.filter((m) => m.verificationStatus !== 'rejected'),
    [mentors]
  );

  const effectiveDomainCounts = useMemo(() => {
    const counts = new Map();
    BUSINESS_DOMAINS.forEach((d) => counts.set(d.id, 0));

    const serverCounts = remoteResult?.domainCounts || backendDomainCounts;
    const hasServerCounts =
      !demoMode && serverCounts && Object.keys(serverCounts).length > 0;

    if (hasServerCounts) {
      Object.entries(serverCounts).forEach(([domId, count]) => {
        counts.set(domId, Number(count) || 0);
      });
    } else {
      eligibleMentors.forEach((m) => {
        const assignedIds = Array.from(
          new Set(
            Array.isArray(m.domainIds) && m.domainIds.length
              ? m.domainIds
              : [m.businessDomain || 'other', ...(m.secondaryDomains || [])].filter(Boolean)
          )
        );
        assignedIds.forEach((domId) => {
          counts.set(domId, (counts.get(domId) || 0) + 1);
        });
      });
    }
    return counts;
  }, [remoteResult?.domainCounts, backendDomainCounts, demoMode, eligibleMentors]);

  const totalMentorCount = !demoMode && (remoteResult?.totalEligible || totalEligibleMentors)
    ? (remoteResult?.totalEligible ?? totalEligibleMentors)
    : eligibleMentors.length;

  const domainStats = useMemo(() => {
    return [...BUSINESS_DOMAINS]
      .sort((a, b) => {
        if (a.id === defaultDomainId) return -1;
        if (b.id === defaultDomainId) return 1;
        const diff =
          (effectiveDomainCounts.get(b.id) || 0) -
          (effectiveDomainCounts.get(a.id) || 0);
        return diff !== 0 ? diff : a.label.localeCompare(b.label);
      })
      .map((dom) => ({
        ...dom,
        count: effectiveDomainCounts.get(dom.id) || 0,
      }));
  }, [effectiveDomainCounts, defaultDomainId]);

  const [showAllDomainTabs, setShowAllDomainTabs] = useState(false);

  const visibleDomainTabs = useMemo(() => {
    if (showAllDomainTabs) return domainStats;
    const populatedOrActive = domainStats.filter(
      (d) => d.count > 0 || d.id === defaultDomainId || d.id === domainFilter
    );
    if (populatedOrActive.length >= 6) return populatedOrActive;
    const ids = new Set(populatedOrActive.map((d) => d.id));
    for (const d of domainStats) {
      if (ids.size >= 6) break;
      ids.add(d.id);
    }
    return domainStats.filter((d) => ids.has(d.id));
  }, [domainStats, showAllDomainTabs, defaultDomainId, domainFilter]);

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
    if (!demoMode && remoteResult && Array.isArray(remoteResult.mentors)) {
      const dedup = new Map();
      remoteResult.mentors.forEach((m) => {
        if (m && m.verificationStatus !== 'rejected' && !dedup.has(m.id)) {
          dedup.set(m.id, m);
        }
      });
      return Array.from(dedup.values());
    }

    const q = query.trim().toLowerCase();
    const dedup = new Map();
    eligibleMentors.forEach((m) => {
      if (dedup.has(m.id)) return;
      const assignedIds = Array.isArray(m.domainIds) && m.domainIds.length
        ? m.domainIds
        : [m.businessDomain || 'other', ...(m.secondaryDomains || [])].filter(Boolean);
      const matchesDomain =
        domainFilter === 'All' || assignedIds.includes(domainFilter);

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
      if (
        matchesDomain &&
        matchesVerification &&
        matchesQuery &&
        matchesExpertise &&
        matchesLanguage &&
        matchesLocation
      ) {
        dedup.set(m.id, m);
      }
    });
    return Array.from(dedup.values());
  }, [
    demoMode,
    remoteResult,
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

  const groupedByDomain = useMemo(() => {
    const groups = new Map();
    filtered.forEach((mentor) => {
      const domId = mentor.businessDomain || 'other';
      if (!groups.has(domId)) {
        groups.set(domId, []);
      }
      groups.get(domId).push(mentor);
    });

    return Array.from(groups.entries())
      .map(([domId, items]) => {
        const meta = getDomainMeta(domId);
        return {
          domainId: domId,
          domainLabel: meta?.label || 'Other',
          subdomains: meta?.subdomains || [],
          isFounderDomain: domId === defaultDomainId,
          mentors: items,
        };
      })
      .sort((a, b) => {
        if (a.isFounderDomain !== b.isFounderDomain) {
          return a.isFounderDomain ? -1 : 1;
        }
        if (b.mentors.length !== a.mentors.length) {
          return b.mentors.length - a.mentors.length;
        }
        return a.domainLabel.localeCompare(b.domainLabel);
      });
  }, [filtered, defaultDomainId]);

  const founderDomainLabel =
    defaultDomainId !== 'All' ? getDomainMeta(defaultDomainId).label : '';

  const renderMentorCard = (mentor) => {
    const openSlots = (mentor.availableSlots || []).filter((s) =>
      isSlotAvailable(mentor, bookings, s.date, s.time)
    ).length;
    const domId = mentor.businessDomain || 'other';
    const domLabel =
      mentor.businessDomainLabel || getDomainMeta(domId).label;
    const isMatchedViaSecondary =
      domainFilter !== 'All' &&
      domId !== domainFilter &&
      (mentor.secondaryDomains || []).includes(domainFilter);
    const secLabels = (mentor.secondaryDomains || [])
      .filter((s) => s && s !== domId && (!isMatchedViaSecondary || s !== domainFilter))
      .map((s) => getDomainMeta(s).label);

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
              <StatusBadge status="confirmed" label={domLabel} />
              {isMatchedViaSecondary && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F7F8F5] text-[#315C49] border border-[#789783]/35">
                  Also advises {getDomainMeta(domainFilter).label}
                </span>
              )}
              {secLabels.map((secLabel) => (
                <span
                  key={secLabel}
                  className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F7F8F5] text-[#24332B]/75 border border-[#789783]/30"
                >
                  +{secLabel}
                </span>
              ))}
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
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Udhyora Mentor Connect"
        subtitle={
          founderDomainLabel
            ? `Showing mentors classified by business domain (defaulted to ${founderDomainLabel}${
                founderSecondaryDomains.length
                  ? ` +${founderSecondaryDomains.length} secondary domain`
                  : ''
              }). Browse domain categories below or explore cross-domain advisors.`
            : 'Browse registered mentors classified by business domain for scaling, branding, finance, logistics, and compliance.'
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

      {/* Search & Domain Classification Filters */}
      <div className="bg-white border border-[#789783]/25 rounded-lg p-4 space-y-3.5">
        {/* Domain Classification Tabs */}
        <div className="space-y-2 border-b border-[#789783]/15 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#315C49]">
              Browse by Business Domain
            </span>
            <button
              type="button"
              onClick={() => setShowAllDomainTabs((prev) => !prev)}
              className="text-xs font-medium text-[#315C49] hover:underline cursor-pointer"
            >
              {showAllDomainTabs ? 'Show active domains' : `View all ${BUSINESS_DOMAINS.length} domains`}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDomainFilter('All')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                domainFilter === 'All'
                  ? 'bg-[#315C49] text-white'
                  : 'bg-[#F7F8F5] border border-[#789783]/30 text-[#24332B] hover:bg-[#E8EFE9]'
              }`}
            >
              All Domains ({totalMentorCount})
            </button>
            {visibleDomainTabs.map((dom) => {
              const isSelected = domainFilter === dom.id;
              return (
                <button
                  key={dom.id}
                  type="button"
                  onClick={() => setDomainFilter(dom.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#315C49] text-white'
                      : 'bg-[#F7F8F5] border border-[#789783]/30 text-[#24332B] hover:bg-[#E8EFE9]'
                  }`}
                >
                  <span>{dom.label}</span>
                  {dom.id === defaultDomainId && (
                    <span
                      className={`px-1.5 py-0.2 rounded text-[10px] font-semibold ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-[#E8EFE9] text-[#315C49]'
                      }`}
                    >
                      Yours
                    </span>
                  )}
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-[#24332B]/75 border border-[#789783]/25'
                    }`}
                  >
                    {dom.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#789783] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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
              {fetchingMentors ? 'Updating results… · ' : ''}
              Showing <strong className="text-[#24332B]">{filtered.length}</strong> of{' '}
              {totalMentorCount} registered mentor(s)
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
      ) : domainFilter === 'All' ? (
        <div className="space-y-4">
          {groupedByDomain.map((group) => (
            <section
              key={group.domainId}
              className="bg-white border border-[#789783]/25 rounded-lg overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 bg-[#F7F8F5] border-b border-[#789783]/20">
                <div className="flex flex-wrap items-center gap-2">
                  <Layers className="w-4 h-4 text-[#315C49]" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-[#24332B]">
                    {group.domainLabel}
                  </h2>
                  {group.isFounderDomain && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#E8EFE9] text-[#315C49] border border-[#789783]/30">
                      Your Domain
                    </span>
                  )}
                </div>
                <span className="text-xs font-medium text-[#315C49]">
                  {group.mentors.length} mentor{group.mentors.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="divide-y divide-[#789783]/20">
                {group.mentors.map((mentor) => renderMentorCard(mentor))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section className="bg-white border border-[#789783]/25 rounded-lg overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 bg-[#F7F8F5] border-b border-[#789783]/20">
            <div className="flex flex-wrap items-center gap-2">
              <Layers className="w-4 h-4 text-[#315C49]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#24332B]">
                {getDomainMeta(domainFilter).label}
              </h2>
              {domainFilter === defaultDomainId && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#E8EFE9] text-[#315C49] border border-[#789783]/30">
                  Your Registered Domain
                </span>
              )}
              <span className="text-xs text-[#24332B]/70">
                · {filtered.length} matching mentor{filtered.length === 1 ? '' : 's'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDomainFilter('All')}
              className="text-xs font-medium text-[#315C49] hover:underline cursor-pointer"
            >
              Browse All Domains
            </button>
          </div>
          <div className="divide-y divide-[#789783]/20">
            {filtered.map((mentor) => renderMentorCard(mentor))}
          </div>
        </section>
      )}
    </div>
  );
}
