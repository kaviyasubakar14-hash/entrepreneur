import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Mail,
  MapPin,
  Package,
  Phone,
  Search,
  Send,
  Truck,
  X,
} from 'lucide-react';
import {
  BUSINESS_DOMAINS,
  findDomainByIdOrLabel,
  getDomainMeta,
} from '../../../shared/complianceEngine.js';
import { CATEGORY_OPTIONS, DISTRICT_OPTIONS } from './data.js';
import { formatCurrency, formatShortDate } from './storage.js';
import {
  AvatarBadge,
  EmptyState,
  SectionHeader,
  StatusBadge,
  VerificationBadge,
} from './components.jsx';

export default function DistributorDiscover({
  view = 'discover',
  distributors,
  products,
  enquiries,
  activeRole,
  activeDistributorId,
  currentIdentity,
  founderDomain = '',
  founderSecondaryDomains = [],
  demoMode,
  onUpdateDistributor,
  onCreateEnquiry,
}) {
  if (view === 'profile') {
    return (
      <DistributorProfileView
        distributors={distributors}
        products={products}
        enquiries={enquiries}
        activeRole={activeRole}
        activeDistributorId={activeDistributorId}
        currentIdentity={currentIdentity}
        demoMode={demoMode}
        onUpdateDistributor={onUpdateDistributor}
        onCreateEnquiry={onCreateEnquiry}
      />
    );
  }

  return (
    <DistributorDiscoveryView
      distributors={distributors}
      products={products}
      activeRole={activeRole}
      currentIdentity={currentIdentity}
      founderDomain={founderDomain}
      founderSecondaryDomains={founderSecondaryDomains}
      demoMode={demoMode}
      onCreateEnquiry={onCreateEnquiry}
    />
  );
}

function DistributorDiscoveryView({
  distributors,
  products,
  activeRole,
  currentIdentity,
  founderDomain = '',
  founderSecondaryDomains = [],
  demoMode,
  onCreateEnquiry,
}) {
  const defaultDomainId = useMemo(() => {
    if (!founderDomain) return 'All';
    const meta = findDomainByIdOrLabel(founderDomain);
    return meta?.id || 'All';
  }, [founderDomain]);

  const [tab, setTab] = useState('distributors');
  const [query, setQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState(defaultDomainId);
  const [verificationFilter, setVerificationFilter] = useState('all');
  const [category, setCategory] = useState('All');
  const [district, setDistrict] = useState('All');
  const [enquiryTarget, setEnquiryTarget] = useState(null);

  useEffect(() => {
    setDomainFilter(defaultDomainId);
  }, [defaultDomainId]);

  const eligibleDistributors = useMemo(
    () => distributors.filter((d) => d.verificationStatus !== 'rejected'),
    [distributors]
  );

  const dynamicCategories = useMemo(() => {
    const set = new Set(CATEGORY_OPTIONS);
    eligibleDistributors.forEach((d) => (d.categories || []).forEach((c) => c && set.add(c)));
    products.forEach((p) => p.category && set.add(p.category));
    return Array.from(set);
  }, [eligibleDistributors, products]);

  const dynamicDistricts = useMemo(() => {
    const set = new Set(DISTRICT_OPTIONS);
    eligibleDistributors.forEach((d) =>
      (d.serviceLocations || []).forEach((loc) => loc && set.add(loc))
    );
    return Array.from(set);
  }, [eligibleDistributors]);

  const hasFilters =
    query.trim() !== '' ||
    domainFilter !== defaultDomainId ||
    verificationFilter !== 'all' ||
    category !== 'All' ||
    district !== 'All';

  const filteredDistributors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return eligibleDistributors.filter((d) => {
      const dDomain =
        d.businessDomain ||
        findDomainByIdOrLabel((d.categories || []).join(' '))?.id ||
        'other';
      const matchesDomain =
        domainFilter === 'All' ||
        dDomain === domainFilter ||
        (Array.isArray(d.secondaryDomains) && d.secondaryDomains.includes(domainFilter));

      const matchesVerification =
        verificationFilter === 'all' ||
        (verificationFilter === 'verified' && d.verificationStatus === 'approved') ||
        (verificationFilter === 'pending' && d.verificationStatus === 'pending');

      const matchesQuery =
        !q ||
        d.companyName.toLowerCase().includes(q) ||
        (d.productsDistributed || []).some((p) => p.toLowerCase().includes(q)) ||
        (d.businessDetails || '').toLowerCase().includes(q) ||
        (d.businessDomainLabel || '').toLowerCase().includes(q) ||
        products.some(
          (p) =>
            p.distributorIds.includes(d.id) &&
            (p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
        );
      const matchesCategory =
        category === 'All' || (d.categories || []).includes(category);
      const matchesDistrict =
        district === 'All' ||
        (d.serviceLocations || []).some((loc) =>
          loc.toLowerCase().includes(district.toLowerCase())
        );
      return (
        matchesDomain &&
        matchesVerification &&
        matchesQuery &&
        matchesCategory &&
        matchesDistrict
      );
    });
  }, [
    eligibleDistributors,
    products,
    domainFilter,
    verificationFilter,
    query,
    category,
    district,
  ]);

  const filteredDistIds = useMemo(
    () => new Set(filteredDistributors.map((d) => d.id)),
    [filteredDistributors]
  );

  const eligibleProducts = useMemo(
    () => products.filter((p) => p.distributorIds.some((id) => filteredDistIds.has(id))),
    [products, filteredDistIds]
  );

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return eligibleProducts.filter((p) => {
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const matchesCategory = category === 'All' || p.category === category;
      return matchesQuery && matchesCategory;
    });
  }, [eligibleProducts, query, category]);

  const clearFilters = () => {
    setQuery('');
    setDomainFilter(defaultDomainId);
    setVerificationFilter('all');
    setCategory('All');
    setDistrict('All');
  };

  const founderDomainLabel =
    defaultDomainId !== 'All' ? getDomainMeta(defaultDomainId).label : '';

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Udhyora Distributor Connect"
        subtitle={
          founderDomainLabel
            ? `Showing distribution partners matched to your ${founderDomainLabel} domain${
                founderSecondaryDomains.length
                  ? ` (+${founderSecondaryDomains.length} secondary)`
                  : ''
              }. Connect with distributors to sell your products through their network.`
            : 'Explore registered distribution partners and send business partnership enquiries.'
        }
        actions={
          activeRole !== 'distributor' ? (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/founder-hub/catalogue"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#789783]/40 bg-white text-[#24332B] text-sm font-medium hover:bg-[#E8EFE9]"
              >
                <Package className="w-4 h-4 text-[#315C49]" aria-hidden="true" />
                My Seller Catalogue
              </Link>
              <Link
                to="/founder-hub/orders"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#315C49] text-white text-sm font-medium hover:bg-[#274b3b]"
              >
                <Truck className="w-4 h-4" aria-hidden="true" />
                Incoming Distributor Orders
              </Link>
            </div>
          ) : null
        }
      />

      {/* Tabs + Search Bar */}
      <div className="bg-white border border-[#789783]/25 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#789783]/15">
          <div className="inline-flex rounded-md border border-[#789783]/30 overflow-hidden">
            <button
              type="button"
              onClick={() => setTab('distributors')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium ${
                tab === 'distributors'
                  ? 'bg-[#315C49] text-white'
                  : 'bg-white text-[#24332B]/75 hover:bg-[#E8EFE9]'
              }`}
            >
              <Building2 className="w-4 h-4" aria-hidden="true" />
              Distributors ({filteredDistributors.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('products')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium border-l border-[#789783]/30 ${
                tab === 'products'
                  ? 'bg-[#315C49] text-white'
                  : 'bg-white text-[#24332B]/75 hover:bg-[#E8EFE9]'
              }`}
            >
              <Package className="w-4 h-4" aria-hidden="true" />
              Products ({filteredProducts.length})
            </button>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#315C49] hover:underline cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              Reset filters
            </button>
          )}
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
                placeholder={
                  tab === 'distributors'
                    ? 'Search company name, product, or specialty...'
                    : 'Search product name, SKU, or category...'
                }
                aria-label="Search distributors or products"
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B] placeholder:text-[#24332B]/45 focus:outline-none focus:ring-1 focus:ring-[#315C49] focus:bg-white"
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              aria-label="Filter by business domain"
              className="w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
            >
              <option value="All">All Domains</option>
              {BUSINESS_DOMAINS.map((dom) => (
                <option key={dom.id} value={dom.id}>
                  {dom.label}
                  {dom.id === defaultDomainId ? ' (Yours)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
              className="w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
            >
              <option value="All">All categories</option>
              {dynamicCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              aria-label="Filter by service district"
              className="w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
            >
              <option value="All">All districts</option>
              {dynamicDistricts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={verificationFilter}
              onChange={(e) => setVerificationFilter(e.target.value)}
              aria-label="Filter by verification status"
              className="w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
            >
              <option value="all">All Verification</option>
              <option value="verified">Verified Only</option>
              <option value="pending">Pending Verification</option>
            </select>
          </div>
        </div>

        <div className="text-xs text-[#24332B]/65">
          Showing <strong>{filteredDistributors.length}</strong> of {eligibleDistributors.length}{' '}
          registered distributor(s)
          {domainFilter !== 'All'
            ? ` in ${getDomainMeta(domainFilter).label}`
            : ' across all domains'}.
        </div>
      </div>

      {tab === 'distributors' ? (
        filteredDistributors.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No distributors match your active domain or filters"
            description={
              domainFilter !== 'All'
                ? `No distributors are currently listed under ${getDomainMeta(domainFilter).label} with your selected filters.`
                : 'Try another category, service district, or verification filter.'
            }
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {domainFilter !== 'All' && (
                  <button
                    type="button"
                    onClick={() => setDomainFilter('All')}
                    className="px-3.5 py-2 text-sm rounded-md bg-[#315C49] text-white cursor-pointer"
                  >
                    Show All Domains
                  </button>
                )}
                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-3.5 py-2 text-sm rounded-md border border-[#789783]/40 text-[#24332B] cursor-pointer"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            }
          />
        ) : (
          <div className="bg-white border border-[#789783]/25 rounded-lg divide-y divide-[#789783]/20">
            {filteredDistributors.map((dist) => (
              <article
                key={dist.id}
                className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4 hover:bg-[#F7F8F5]/60 transition-colors"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <AvatarBadge initials={dist.initials} size="lg" />
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-[#24332B]">
                        {dist.companyName}
                      </h2>
                      <VerificationBadge status={dist.verificationStatus} />
                      <StatusBadge
                        status="confirmed"
                        label={dist.businessDomainLabel || getDomainMeta(dist.businessDomain).label}
                      />
                      {demoMode && dist.isDemo && (
                        <span className="text-[11px] font-medium text-[#789783]">
                          Demo
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#24332B]/75">{dist.tagline}</p>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {dist.categories.map((cat) => (
                        <StatusBadge key={cat} status="confirmed" label={cat} />
                      ))}
                    </div>

                    <div className="text-xs text-[#24332B]/75 pt-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#789783]" aria-hidden="true" />
                          <strong>Districts:</strong>{' '}
                          {dist.serviceLocations.join(', ')}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Truck className="w-3.5 h-3.5 text-[#789783]" aria-hidden="true" />
                          {dist.capacity}
                        </span>
                      </div>
                      <div>
                        <strong>Products:</strong>{' '}
                        {dist.productsDistributed.join(' • ')}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#24332B]/70">
                        {dist.contactPhone && <span>Contact: {dist.contactPhone}</span>}
                        {dist.contactEmail && <span>{dist.contactEmail}</span>}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap lg:flex-col items-center lg:items-end gap-2 shrink-0 pt-2 lg:pt-0">
                  <Link
                    to={`/distributor/profile?id=${dist.id}`}
                    className="px-3 py-1.5 text-sm font-medium rounded-md border border-[#789783]/40 bg-white text-[#24332B] hover:bg-[#E8EFE9]"
                  >
                    View Profile
                  </Link>
                  <button
                    type="button"
                    onClick={() => setEnquiryTarget(dist)}
                    className="px-3 py-1.5 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                  >
                    Contact / Enquiry
                  </button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : filteredProducts.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products match your filters"
          description="Clear or broaden your search to explore products and matching verified distributors."
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="px-3.5 py-2 text-sm rounded-md bg-[#315C49] text-white"
              >
                Reset filters
              </button>
            ) : null
          }
        />
      ) : (
        <div className="bg-white border border-[#789783]/25 rounded-lg overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[720px]">
            <thead className="bg-[#F7F8F5] text-xs uppercase tracking-wide text-[#24332B]/65 border-b border-[#789783]/20">
              <tr>
                <th className="px-4 py-3 font-medium">Product / SKU</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Unit Price</th>
                <th className="px-4 py-3 font-medium">MOQ / Demo Stock</th>
                <th className="px-4 py-3 font-medium">Verified Distributors</th>
                <th className="px-4 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#789783]/15">
              {filteredProducts.map((product) => {
                const matchedDist = product.distributorIds
                  .map((id) => eligibleDistributors.find((d) => d.id === id))
                  .filter(Boolean);
                return (
                  <tr key={product.id} className="hover:bg-[#F7F8F5]/50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#24332B]">
                        {product.name}
                      </div>
                      <div className="font-mono text-xs text-[#789783]">
                        {product.sku}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status="confirmed" label={product.category} />
                    </td>
                    <td className="px-4 py-3 font-medium text-[#24332B]">
                      {formatCurrency(product.unitPrice)} /{' '}
                      <span className="text-xs font-normal text-[#24332B]/65">
                        {product.unitLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#24332B]/80">
                      <div>MOQ: {product.moq}</div>
                      <div className="text-[#789783]">
                        Stock hint: {product.stockAvailable}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs space-y-1">
                      {matchedDist.map((d) => (
                        <div key={d.id}>
                          <Link
                            to={`/distributor/profile?id=${d.id}`}
                            className="text-[#315C49] font-medium hover:underline"
                          >
                            {d.companyName}
                          </Link>
                          <span className="text-[#24332B]/55">
                            {' '}
                            ({d.serviceLocations.slice(0, 2).join(', ')})
                          </span>
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {matchedDist[0] ? (
                        <button
                          type="button"
                          onClick={() => setEnquiryTarget(matchedDist[0])}
                          className="inline-flex px-3 py-1.5 text-xs font-medium rounded-md border border-[#315C49]/40 text-[#315C49] hover:bg-[#E8EFE9] cursor-pointer"
                        >
                          Send Enquiry
                        </button>
                      ) : (
                        <span className="text-xs text-[#24332B]/45">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {enquiryTarget && (
        <EnquiryModal
          distributor={enquiryTarget}
          currentIdentity={currentIdentity}
          onClose={() => setEnquiryTarget(null)}
          onSubmit={async (payload) => {
            await onCreateEnquiry(payload);
            setEnquiryTarget(null);
          }}
        />
      )}
    </div>
  );
}

function EnquiryModal({ distributor, currentIdentity, onClose, onSubmit }) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!currentIdentity?.id) {
      setError('Authenticated identity required to submit an enquiry.');
      return;
    }
    if (subject.trim().length < 4 || message.trim().length < 10) {
      setError('Include a brief subject and message (at least 10 characters).');
      return;
    }
    setError('');
    onSubmit({
      distributorId: distributor.id,
      distributorName: distributor.companyName,
      subject: subject.trim(),
      message: message.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24332B]/35"
      role="dialog"
      aria-modal="true"
      aria-label={`Enquiry to ${distributor.companyName}`}
    >
      <div className="bg-white border border-[#789783]/30 rounded-lg w-full max-w-lg p-5 space-y-4">
        <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#789783]/20">
          <div>
            <h2 className="text-base font-semibold text-[#24332B]">
              Enquiry to {distributor.companyName}
            </h2>
            <p className="text-xs text-[#24332B]/65">
              Sending as {currentIdentity?.name || 'Authenticated User'}. Stored locally in
              prototype mode (no email dispatched).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#E8EFE9]"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {error && (
            <p
              role="alert"
              className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded px-3 py-2"
            >
              {error}
            </p>
          )}
          <label className="block text-xs font-medium text-[#24332B]/80">
            Subject *
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Distribution coverage for Tiruppur supermarkets"
              className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
            />
          </label>
          <label className="block text-xs font-medium text-[#24332B]/80">
            Message *
            <textarea
              rows="3"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share product count, expected monthly volume, and target districts."
              className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-sm rounded-md border border-[#789783]/35 text-[#24332B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              Send Enquiry
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DistributorProfileView({
  distributors,
  products,
  enquiries,
  activeRole,
  activeDistributorId,
  currentIdentity,
  demoMode,
  onUpdateDistributor,
  onCreateEnquiry,
}) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const eligibleDistributors = distributors.filter(
    (d) => d.verificationStatus !== 'rejected'
  );
  const paramId = searchParams.get('id');
  if (activeRole === 'founder' && !paramId) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Select a distributor to view profile"
        description="Browse registered distributors in Distributor Connect to open a partner profile."
        action={
          <Link
            to="/distributor/discover"
            className="inline-flex px-3.5 py-2 text-sm rounded-md bg-[#315C49] text-white"
          >
            Browse Distributors
          </Link>
        }
      />
    );
  }
  const fallbackId =
    activeRole === 'distributor' && activeDistributorId
      ? activeDistributorId
      : eligibleDistributors[0]?.id;
  const targetId = paramId || fallbackId;
  const rawDist = distributors.find((d) => d.id === targetId) || null;

  const isOwnProfile =
    activeRole === 'distributor' &&
    Boolean(rawDist) &&
    rawDist.id === activeDistributorId;

  const canView =
    rawDist && (rawDist.verificationStatus !== 'rejected' || isOwnProfile);
  const dist = canView ? rawDist : null;

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState('');
  const [enquiryOpen, setEnquiryOpen] = useState(false);

  useEffect(() => {
    if (dist) {
      setForm({
        companyName: dist.companyName,
        businessDomain: dist.businessDomain || 'other',
        tagline: dist.tagline,
        capacity: dist.capacity,
        warehouseArea: dist.warehouseArea,
        fleetSize: dist.fleetSize,
        serviceLocations: (dist.serviceLocations || []).join(', '),
        categories: (dist.categories || []).join(', '),
        paymentTerms: dist.paymentTerms,
        businessDetails: dist.businessDetails,
      });
      setEditing(false);
      setFormError('');
    }
  }, [dist?.id]);

  if (activeRole === 'distributor' && !activeDistributorId && !paramId) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="No distributor profile linked to this account"
        description="Contact Udhyora Admin to link a distributorProfileId to your authenticated user account."
      />
    );
  }

  if (!dist) {
    return (
      <EmptyState
        title="Distributor profile unavailable"
        description="Only verified distributor profiles appear publicly. Pick a verified partner from Udhyora Distributor Connect."
        action={
          <Link
            to="/distributor/discover"
            className="inline-flex px-3.5 py-2 text-sm rounded-md bg-[#315C49] text-white"
          >
            Back to Discovery
          </Link>
        }
      />
    );
  }

  const carriedProducts = products.filter((p) =>
    p.distributorIds.includes(dist.id)
  );

  // Privacy: owning distributor sees enquiries sent to them; founders see only enquiries they sent.
  const visibleEnquiries = isOwnProfile
    ? enquiries.filter((e) => e.distributorId === dist.id)
    : enquiries.filter(
        (e) => e.distributorId === dist.id && e.senderId === currentIdentity?.id
      );

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isOwnProfile) return;
    if (!form.companyName.trim() || !form.capacity.trim()) {
      setFormError('Company name and distribution capacity are required.');
      return;
    }
    const districts = form.serviceLocations
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (districts.length === 0) {
      setFormError('Enter at least one service district.');
      return;
    }
    const cats = String(form.categories || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setFormError('');
    const result = await onUpdateDistributor(dist.id, {
      companyName: form.companyName.trim(),
      businessDomain: form.businessDomain,
      tagline: form.tagline.trim(),
      capacity: form.capacity.trim(),
      warehouseArea: form.warehouseArea.trim(),
      fleetSize: form.fleetSize.trim(),
      serviceLocations: districts,
      ...(cats.length ? { categories: cats } : {}),
      paymentTerms: form.paymentTerms.trim(),
      businessDetails: form.businessDetails.trim(),
    });
    if (result?.ok !== false) {
      setEditing(false);
    } else if (result?.error) {
      setFormError(result.error);
    }
  };

  const switchableDists = demoMode
    ? eligibleDistributors
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={activeRole === 'distributor' ? '/distributor-hub' : '/distributor/discover'}
          className="inline-flex items-center gap-1.5 text-sm text-[#315C49] font-medium hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {activeRole === 'distributor' ? 'Back to Distributor Hub' : 'All Verified Distributors'}
        </Link>

        {demoMode && switchableDists.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="dist-switch" className="text-xs text-[#24332B]/65">
              Preview Profile:
            </label>
            <select
              id="dist-switch"
              value={dist.id}
              onChange={(e) =>
                navigate(`/distributor/profile?id=${e.target.value}`)
              }
              className="text-xs bg-white border border-[#789783]/35 rounded-md px-2.5 py-1.5 text-[#24332B]"
            >
              {switchableDists.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.companyName}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {isOwnProfile && dist.verificationStatus !== 'approved' && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-xs text-amber-900">
          Your distributor profile status is{' '}
          <strong className="capitalize">{dist.verificationStatus}</strong>. It will not
          appear in public discovery until approved by Udhyora Admin.
        </div>
      )}

      <SectionHeader
        title={dist.companyName}
        subtitle={`${dist.tagline}${demoMode && dist.isDemo ? ' • Demo profile' : ''}`}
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
            {activeRole !== 'distributor' && (
              <>
                <button
                  type="button"
                  onClick={() => setEnquiryOpen(true)}
                  className="px-3.5 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                >
                  Send Partnership Enquiry
                </button>
              </>
            )}
          </div>
        }
      />

      {editing && form && isOwnProfile && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#315C49]/35 rounded-lg p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-[#24332B]">
            Manage Distributor Profile
          </h2>
          {formError && (
            <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded px-3 py-2">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block text-xs font-medium text-[#24332B]/80">
              Company Name
              <input
                type="text"
                value={form.companyName}
                onChange={(e) =>
                  setForm({ ...form, companyName: e.target.value })
                }
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Business Domain
              <select
                value={form.businessDomain}
                onChange={(e) =>
                  setForm({ ...form, businessDomain: e.target.value })
                }
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              >
                {BUSINESS_DOMAINS.map((dom) => (
                  <option key={dom.id} value={dom.id}>
                    {dom.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Tagline
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Distribution Capacity
              <input
                type="text"
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Service Districts (comma separated)
              <input
                type="text"
                value={form.serviceLocations}
                onChange={(e) =>
                  setForm({ ...form, serviceLocations: e.target.value })
                }
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Warehouse Area
              <input
                type="text"
                value={form.warehouseArea}
                onChange={(e) =>
                  setForm({ ...form, warehouseArea: e.target.value })
                }
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Fleet Size
              <input
                type="text"
                value={form.fleetSize}
                onChange={(e) => setForm({ ...form, fleetSize: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80 md:col-span-2">
              Payment Terms
              <input
                type="text"
                value={form.paymentTerms}
                onChange={(e) =>
                  setForm({ ...form, paymentTerms: e.target.value })
                }
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80 md:col-span-2">
              Business Details
              <textarea
                rows="3"
                value={form.businessDetails}
                onChange={(e) =>
                  setForm({ ...form, businessDetails: e.target.value })
                }
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-3.5 py-2 text-sm rounded-md border border-[#789783]/40"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white"
            >
              Save Profile
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5 min-w-0">
          <div className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-4">
            <div className="flex items-start gap-4">
              <AvatarBadge initials={dist.initials} size="lg" dark />
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <VerificationBadge status={dist.verificationStatus} />
                  {dist.categories.map((cat) => (
                    <StatusBadge key={cat} status="confirmed" label={cat} />
                  ))}
                </div>
                <p className="text-sm text-[#24332B]/80 leading-relaxed">
                  {dist.businessDetails}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#789783]/15 text-sm">
              <div>
                <div className="text-xs text-[#789783] uppercase font-medium">
                  Distribution Capacity
                </div>
                <div className="text-[#24332B] mt-0.5">{dist.capacity}</div>
              </div>
              <div>
                <div className="text-xs text-[#789783] uppercase font-medium">
                  Service Districts
                </div>
                <div className="text-[#24332B] mt-0.5">
                  {dist.serviceLocations.join(', ')}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#789783] uppercase font-medium">
                  Warehouse &amp; Fleet
                </div>
                <div className="text-[#24332B] mt-0.5">
                  {dist.warehouseArea} • {dist.fleetSize}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#789783] uppercase font-medium">
                  Experience &amp; Terms
                </div>
                <div className="text-[#24332B] mt-0.5">
                  {dist.yearsInBusiness} years • {dist.paymentTerms}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#24332B]">
              Catalog Products ({carriedProducts.length})
            </h2>
            {carriedProducts.length === 0 ? (
              <p className="text-sm text-[#24332B]/65">
                Products listed: {dist.productsDistributed.join(', ')}
              </p>
            ) : (
              <div className="divide-y divide-[#789783]/15">
                {carriedProducts.map((p) => (
                  <div
                    key={p.id}
                    className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-medium text-[#24332B]">
                        {p.name}
                      </div>
                      <div className="text-xs text-[#24332B]/65">
                        {p.sku} • MOQ {p.moq} • Demo stock: {p.stockAvailable}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-semibold text-[#315C49]">
                        {formatCurrency(p.unitPrice)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3 text-sm">
            <h2 className="text-sm font-semibold text-[#24332B] pb-2 border-b border-[#789783]/15">
              Business Details{demoMode ? ' (Demo)' : ''}
            </h2>
            <div>
              <div className="text-xs text-[#24332B]/60">Primary Contact</div>
              <div className="font-medium text-[#24332B]">{dist.contactName}</div>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#24332B]/80 break-all">
              <Mail className="w-3.5 h-3.5 text-[#789783] shrink-0" aria-hidden="true" />
              <span>{dist.contactEmail}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#24332B]/80">
              <Phone className="w-3.5 h-3.5 text-[#789783] shrink-0" aria-hidden="true" />
              <span>{dist.contactPhone}</span>
            </div>
            <div className="pt-2 border-t border-[#789783]/15 text-xs">
              <span className="text-[#24332B]/60">GSTIN (Placeholder): </span>
              <span className="font-mono text-[#24332B]">{dist.gstPlaceholder}</span>
            </div>
          </div>

          <div className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#24332B]">
              {isOwnProfile ? 'Incoming Enquiries' : 'My Enquiries'} (
              {visibleEnquiries.length})
            </h2>
            {visibleEnquiries.length === 0 ? (
              <p className="text-xs text-[#24332B]/65">
                {isOwnProfile
                  ? 'No enquiries received yet.'
                  : 'You have not sent an enquiry to this distributor yet.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {visibleEnquiries.map((enq) => (
                  <div
                    key={enq.id}
                    className="bg-[#F7F8F5] border border-[#789783]/20 rounded-md p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#24332B]">
                        {enq.subject}
                      </span>
                      <StatusBadge status={enq.status} />
                    </div>
                    <p className="text-[#24332B]/70">{enq.message}</p>
                    <div className="text-[11px] text-[#789783]">
                      {enq.senderName} • {formatShortDate(enq.createdAt)}
                    </div>
                    {Array.isArray(enq.history) && enq.history.length > 0 && (
                      <div className="pt-1.5 mt-1 border-t border-[#789783]/15 space-y-0.5 text-[11px] text-[#24332B]/70">
                        {enq.history.map((h, i) => (
                          <div key={i}>
                            <span className="font-medium capitalize">{h.status}</span> ({h.by}): {h.note}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {enquiryOpen && (
        <EnquiryModal
          distributor={dist}
          currentIdentity={currentIdentity}
          onClose={() => setEnquiryOpen(false)}
          onSubmit={async (payload) => {
            await onCreateEnquiry(payload);
            setEnquiryOpen(false);
          }}
        />
      )}
    </div>
  );
}
