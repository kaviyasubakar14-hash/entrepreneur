import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  MapPin,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  BUSINESS_DOMAINS,
  findDomainByIdOrLabel,
  getDomainMeta,
} from '../../../shared/complianceEngine.js';
import { DISTRICT_OPTIONS } from './data.js';
import {
  AvatarBadge,
  EmptyState,
  PaymentSummaryPanel,
  SectionHeader,
  StatusBadge,
  VerificationBadge,
} from './components.jsx';
import { formatCurrency } from './storage.js';

export default function DistributorFounderDiscovery({
  founderSellers = [],
  sellerProducts = [],
  distributor = null,
  paymentConfig = null,
  onCreateOrder,
}) {
  const navigate = useNavigate();
  const defaultDomainId = useMemo(() => {
    const raw = distributor?.businessDomain || '';
    if (!raw) return 'All';
    return findDomainByIdOrLabel(raw)?.id || 'All';
  }, [distributor?.businessDomain]);

  const [tab, setTab] = useState('founders'); // 'founders' | 'products'
  const [query, setQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState(defaultDomainId);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [detailProduct, setDetailProduct] = useState(null);
  const [modalQty, setModalQty] = useState('1');
  const [modalError, setModalError] = useState('');

  // Buyer draft cart anchored to one selected seller founder at a time
  const [cartFounderId, setCartFounderId] = useState('');
  const [cartItems, setCartItems] = useState([]);
  const [deliveryDistrict, setDeliveryDistrict] = useState(
    distributor?.serviceLocations?.[0] || DISTRICT_OPTIONS[0]
  );
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('Advance Payment');
  const [cartError, setCartError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setDomainFilter(defaultDomainId);
  }, [defaultDomainId]);

  useEffect(() => {
    if (distributor?.serviceLocations?.[0]) {
      setDeliveryDistrict(distributor.serviceLocations[0]);
    }
  }, [distributor?.id]);

  const dynamicCategories = useMemo(() => {
    const set = new Set();
    sellerProducts.forEach((p) => p.category && set.add(p.category));
    return Array.from(set);
  }, [sellerProducts]);

  const dynamicLocations = useMemo(() => {
    const set = new Set();
    founderSellers.forEach((f) => {
      if (f.district) set.add(f.district);
      else if (f.city) set.add(f.city);
    });
    return Array.from(set);
  }, [founderSellers]);

  const filteredFounders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return founderSellers.filter((f) => {
      const domOk =
        domainFilter === 'All' ||
        f.businessDomain === domainFilter ||
        (f.secondaryDomains || []).includes(domainFilter);
      const locOk =
        locationFilter === 'All' ||
        (f.location || '').toLowerCase().includes(locationFilter.toLowerCase());
      const catOk =
        categoryFilter === 'All' ||
        (f.products || []).some((p) => p.category === categoryFilter);
      const qOk =
        !q ||
        f.businessName.toLowerCase().includes(q) ||
        f.founderName.toLowerCase().includes(q) ||
        (f.description || '').toLowerCase().includes(q) ||
        (f.products || []).some(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.sku || '').toLowerCase().includes(q)
        );
      return domOk && locOk && catOk && qOk;
    });
  }, [founderSellers, domainFilter, locationFilter, categoryFilter, query]);

  const filteredProducts = useMemo(() => {
    const visibleFounderIds = new Set(filteredFounders.map((f) => f.id));
    const q = query.trim().toLowerCase();
    return sellerProducts.filter((p) => {
      if (!visibleFounderIds.has(p.founderId)) return false;
      if (p.isAvailable === false) return false;
      const catOk = categoryFilter === 'All' || p.category === categoryFilter;
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.founderBusiness || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [sellerProducts, filteredFounders, categoryFilter, query]);

  const districtChoices = useMemo(() => {
    const set = new Set([
      ...(distributor?.serviceLocations || []),
      ...DISTRICT_OPTIONS,
    ]);
    return Array.from(set);
  }, [distributor]);

  const openProductDetail = (prod) => {
    setDetailProduct(prod);
    setModalQty(String(prod.moq || 1));
    setModalError('');
  };

  const addProductToCart = (prod, qty) => {
    const cleanQty = Number(qty);
    if (!Number.isInteger(cleanQty) || cleanQty <= 0) {
      setModalError('Enter a positive whole quantity.');
      return false;
    }
    if (cleanQty < (prod.moq || 1)) {
      setModalError(`Minimum order quantity for ${prod.name} is ${prod.moq} ${prod.unitLabel}.`);
      return false;
    }
    if (cleanQty > (prod.stockAvailable || 0)) {
      setModalError(`Only ${prod.stockAvailable} ${prod.unitLabel} available in seller stock.`);
      return false;
    }

    if (cartFounderId && cartFounderId !== prod.founderId && cartItems.length > 0) {
      setModalError(
        `Your current draft order is with another founder seller. Submit or clear your active order draft first.`
      );
      return false;
    }

    const existing = cartItems.find((i) => i.productId === prod.id);
    const combinedQty = (existing?.quantity || 0) + cleanQty;
    if (combinedQty > (prod.stockAvailable || 0)) {
      setModalError(
        `Combined quantity (${combinedQty}) exceeds available stock (${prod.stockAvailable}).`
      );
      return false;
    }

    setCartFounderId(prod.founderId);
    if (!cartItems.length && prod.paymentTerms) {
      setPaymentTerms(prod.paymentTerms);
    }
    setCartItems((prev) => {
      if (existing) {
        return prev.map((i) =>
          i.productId === prod.id ? { ...i, quantity: combinedQty } : i
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          sku: prod.sku,
          name: prod.name,
          unitPrice: prod.wholesalePrice ?? prod.unitPrice,
          moq: prod.moq,
          stockAvailable: prod.stockAvailable,
          unitLabel: prod.unitLabel,
          quantity: cleanQty,
        },
      ];
    });
    setCartError('');
    setDetailProduct(null);
    return true;
  };

  const cartSeller = founderSellers.find((f) => f.id === cartFounderId);
  const cartTotal = cartItems.reduce(
    (sum, i) => sum + i.quantity * i.unitPrice,
    0
  );

  const submitCartOrder = async (saveAsDraft = false) => {
    if (!cartFounderId || cartItems.length === 0) {
      setCartError('Add at least one founder product to your order first.');
      return;
    }
    if (!deliveryDistrict) {
      setCartError('Select a delivery district.');
      return;
    }
    setSubmitting(true);
    setCartError('');
    const idempotencyKey = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const res = await onCreateOrder({
      founderId: cartFounderId,
      deliveryDistrict,
      deliveryInstructions: deliveryInstructions.trim(),
      paymentTerms,
      items: cartItems,
      saveAsDraft,
      idempotencyKey,
    });
    setSubmitting(false);
    if (res?.ok) {
      setCartItems([]);
      setCartFounderId('');
      setDeliveryInstructions('');
      navigate('/distributor/orders');
    } else if (res?.error) {
      setCartError(res.error);
    }
  };

  const defaultDomainLabel =
    defaultDomainId !== 'All' ? getDomainMeta(defaultDomainId).label : '';

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Discover Founders & Wholesale Products"
        subtitle={
          defaultDomainLabel
            ? `Browsing Founder Sellers matched to ${defaultDomainLabel}. Select wholesale products to purchase from Founders.`
            : 'Discover verified Founder businesses, inspect wholesale catalogues, validate MOQ/stock, and submit purchase orders.'
        }
        actions={
          <Link
            to="/distributor/orders"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-md border border-[#789783]/40 bg-white text-[#24332B] hover:bg-[#E8EFE9]"
          >
            <Package className="w-4 h-4 text-[#315C49]" />
            My Orders &amp; Tracking
          </Link>
        }
      />

      {/* Search & Filters */}
      <div className="bg-white border border-[#789783]/25 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#789783]/15">
          <div className="inline-flex rounded-md border border-[#789783]/30 overflow-hidden">
            <button
              type="button"
              onClick={() => setTab('founders')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium cursor-pointer ${
                tab === 'founders'
                  ? 'bg-[#315C49] text-white'
                  : 'bg-white text-[#24332B]/75 hover:bg-[#E8EFE9]'
              }`}
            >
              <Building2 className="w-4 h-4" />
              Founders ({filteredFounders.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('products')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium border-l border-[#789783]/30 cursor-pointer ${
                tab === 'products'
                  ? 'bg-[#315C49] text-white'
                  : 'bg-white text-[#24332B]/75 hover:bg-[#E8EFE9]'
              }`}
            >
              <Package className="w-4 h-4" />
              Wholesale Products ({filteredProducts.length})
            </button>
          </div>
          {(query || domainFilter !== defaultDomainId || categoryFilter !== 'All' || locationFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setDomainFilter(defaultDomainId);
                setCategoryFilter('All');
                setLocationFilter('All');
              }}
              className="text-xs font-medium text-[#315C49] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#789783] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search founder business or wholesale product (e.g. Organic Millet Mix)..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              aria-label="Filter by domain"
              className="w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
            >
              <option value="All">All Domains</option>
              {BUSINESS_DOMAINS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                  {d.id === defaultDomainId ? ' (Yours)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
            >
              <option value="All">All Categories</option>
              {dynamicCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              aria-label="Filter by location"
              className="w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
            >
              <option value="All">All Locations</option>
              {dynamicLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Split: Catalogue Results + Buyer Order Cart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={cartItems.length > 0 ? 'lg:col-span-8 space-y-4' : 'lg:col-span-12 space-y-4'}>
          {tab === 'founders' ? (
            filteredFounders.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No founder businesses match your filters"
                description="Try switching Domain to All Domains or resetting filters."
              />
            ) : (
              <div className="space-y-4">
                {filteredFounders.map((founder) => (
                  <article
                    key={founder.id}
                    className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <AvatarBadge initials={founder.initials} size="lg" />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-semibold text-[#24332B]">
                              {founder.businessName}
                            </h2>
                            <VerificationBadge status={founder.verificationStatus} />
                            <StatusBadge status="confirmed" label={founder.businessDomainLabel} />
                          </div>
                          <p className="text-xs text-[#24332B]/70">
                            Founder: <strong>{founder.founderName}</strong>
                            {founder.businessSubdomain ? ` · ${founder.businessSubdomain}` : ''} ·{' '}
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 inline text-[#315C49]" />
                              {founder.location}
                            </span>
                          </p>
                          <p className="text-xs text-[#24332B]/80">{founder.description}</p>
                        </div>
                      </div>
                      <Link
                        to={`/distributor/orders?founderId=${founder.id}`}
                        className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#315C49]/40 text-[#315C49] hover:bg-[#E8EFE9] shrink-0"
                      >
                        Direct Order Builder
                      </Link>
                    </div>

                    {founder.products.length === 0 ? (
                      <div className="bg-[#F7F8F5] rounded-md px-3.5 py-2.5 text-xs text-[#24332B]/65">
                        No wholesale products listed by this founder yet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {founder.products.map((prod) => (
                          <div
                            key={prod.id}
                            className="border border-[#789783]/25 rounded-md p-3.5 flex flex-col justify-between gap-2.5 bg-[#F7F8F5]/60"
                          >
                            <div className="flex items-start gap-3">
                              {prod.imageUrl ? (
                                <img
                                  src={prod.imageUrl}
                                  alt={prod.name}
                                  className="w-12 h-12 rounded object-cover border border-[#789783]/25 shrink-0"
                                />
                              ) : (
                                <div className="w-12 h-12 rounded bg-[#E8EFE9] text-[#315C49] flex items-center justify-center shrink-0">
                                  <Package className="w-5 h-5" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[#24332B]">
                                  {prod.name}
                                </div>
                                <div className="text-xs text-[#315C49] font-semibold mt-0.5">
                                  {formatCurrency(prod.wholesalePrice)} / {prod.unitLabel}
                                </div>
                                <div className="text-[11px] text-[#24332B]/65 mt-0.5">
                                  MOQ: {prod.moq} {prod.unitLabel} · Stock: {prod.stockAvailable} ·{' '}
                                  {prod.paymentTerms}
                                </div>
                              </div>
                            </div>
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openProductDetail(prod)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                View Details &amp; Add to Order
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No wholesale products match your filters"
              description="Try searching another product or selecting All Domains."
            />
          ) : (
            <div className="bg-white border border-[#789783]/25 rounded-lg overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[700px]">
                <thead className="bg-[#F7F8F5] text-xs uppercase tracking-wide text-[#24332B]/65 border-b border-[#789783]/20">
                  <tr>
                    <th className="px-4 py-3 font-medium">Product</th>
                    <th className="px-4 py-3 font-medium">Founder Seller</th>
                    <th className="px-4 py-3 font-medium">Wholesale Price</th>
                    <th className="px-4 py-3 font-medium">MOQ &amp; Stock</th>
                    <th className="px-4 py-3 font-medium">Terms</th>
                    <th className="px-4 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#789783]/15">
                  {filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F7F8F5]/60">
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#24332B]">{p.name}</div>
                        <div className="font-mono text-xs text-[#789783]">{p.sku}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium text-[#24332B]">{p.founderBusiness}</div>
                        <div className="text-[#24332B]/65">{p.founderName}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#315C49]">
                        {formatCurrency(p.wholesalePrice)} / {p.unitLabel}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div>MOQ: {p.moq}</div>
                        <div className="text-[#315C49]">Stock: {p.stockAvailable}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#24332B]/75">
                        {p.paymentTerms}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openProductDetail(p)}
                          className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                        >
                          View &amp; Order
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Active Buyer Order Draft */}
        {cartItems.length > 0 && (
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white border border-[#315C49]/40 rounded-lg p-5 space-y-4 sticky top-20">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#24332B] flex items-center gap-1.5">
                  <ShoppingCart className="w-4 h-4 text-[#315C49]" />
                  Order Summary ({cartItems.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setCartItems([]);
                    setCartFounderId('');
                  }}
                  className="text-xs text-rose-700 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
              <div className="text-xs text-[#24332B]/75">
                Seller: <strong>{cartSeller?.businessName || 'Founder Seller'}</strong>
              </div>

              {cartError && (
                <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded p-2.5">
                  {cartError}
                </div>
              )}

              <div className="space-y-2 text-xs">
                {cartItems.map((i) => (
                  <div
                    key={i.productId}
                    className="bg-[#F7F8F5] border border-[#789783]/20 rounded p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#24332B] truncate">{i.name}</div>
                      <div className="text-[#24332B]/65">
                        {i.quantity} {i.unitLabel} × {formatCurrency(i.unitPrice)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-semibold">
                        {formatCurrency(i.quantity * i.unitPrice)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCartItems((prev) => prev.filter((x) => x.productId !== i.productId))
                        }
                        className="text-rose-700 p-1 rounded hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <label className="block text-xs font-medium text-[#24332B]/80">
                Delivery District *
                <select
                  value={deliveryDistrict}
                  onChange={(e) => setDeliveryDistrict(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                >
                  {districtChoices.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-[#24332B]/80">
                Proposed Payment Terms
                <input
                  type="text"
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                />
              </label>

              <label className="block text-xs font-medium text-[#24332B]/80">
                Delivery Instructions (optional)
                <textarea
                  rows="2"
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="Warehouse dock hours, GST billing notes..."
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                />
              </label>

              <PaymentSummaryPanel
                compact
                title="Order Summary"
                totalAmount={cartTotal}
                paymentStatus="awaiting_backend"
                gatewayConfig={paymentConfig}
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitCartOrder(true)}
                  className="flex-1 py-2 text-xs font-medium rounded-md border border-[#789783]/40 text-[#24332B] hover:bg-[#E8EFE9] cursor-pointer"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitCartOrder(false)}
                  className="flex-1 py-2 text-xs font-semibold rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit Order'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Product Detail & Add to Order Modal */}
      {detailProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24332B]/45"
          role="dialog"
          aria-modal="true"
          aria-label={detailProduct.name}
        >
          <div className="bg-white border border-[#789783]/30 rounded-lg w-full max-w-lg p-5 space-y-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#789783]/20">
              <div>
                <h2 className="text-base font-semibold text-[#24332B]">
                  {detailProduct.name}
                </h2>
                <p className="text-xs text-[#24332B]/65">
                  Seller: {detailProduct.founderBusiness} · SKU: {detailProduct.sku}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                className="p-1 rounded hover:bg-[#E8EFE9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailProduct.imageUrl && (
              <img
                src={detailProduct.imageUrl}
                alt={detailProduct.name}
                className="w-full h-44 object-cover rounded-md border border-[#789783]/20"
              />
            )}

            <div className="space-y-2 text-xs text-[#24332B]/85">
              {detailProduct.description && <p>{detailProduct.description}</p>}
              <div className="grid grid-cols-2 gap-2 bg-[#F7F8F5] p-3 rounded-md border border-[#789783]/20">
                <div>
                  <span className="text-[#24332B]/60">Wholesale Price:</span>{' '}
                  <strong className="text-[#315C49]">
                    {formatCurrency(detailProduct.wholesalePrice)} / {detailProduct.unitLabel}
                  </strong>
                </div>
                <div>
                  <span className="text-[#24332B]/60">MOQ:</span>{' '}
                  <strong>
                    {detailProduct.moq} {detailProduct.unitLabel}
                  </strong>
                </div>
                <div>
                  <span className="text-[#24332B]/60">Available Stock:</span>{' '}
                  <strong>{detailProduct.stockAvailable}</strong>
                </div>
                <div>
                  <span className="text-[#24332B]/60">Payment Terms:</span>{' '}
                  <strong>{detailProduct.paymentTerms}</strong>
                </div>
                {detailProduct.packagingInfo && (
                  <div className="col-span-2">
                    <span className="text-[#24332B]/60">Packaging:</span>{' '}
                    {detailProduct.packagingInfo}
                  </div>
                )}
                {detailProduct.deliveryInfo && (
                  <div className="col-span-2">
                    <span className="text-[#24332B]/60">Delivery:</span>{' '}
                    {detailProduct.deliveryInfo}
                  </div>
                )}
              </div>
            </div>

            {modalError && (
              <p
                role="alert"
                className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded px-3 py-2 flex items-center gap-1.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                {modalError}
              </p>
            )}

            <div className="flex items-end gap-3 pt-1">
              <label className="flex-1 text-xs font-medium text-[#24332B]/80">
                Order Quantity ({detailProduct.unitLabel}) — Min {detailProduct.moq}, Max {detailProduct.stockAvailable}
                <input
                  type="number"
                  min={detailProduct.moq}
                  max={detailProduct.stockAvailable}
                  value={modalQty}
                  onChange={(e) => {
                    setModalQty(e.target.value);
                    setModalError('');
                  }}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                />
              </label>
              <button
                type="button"
                onClick={() => addProductToCart(detailProduct, modalQty)}
                className="px-4 py-2.5 text-xs font-semibold rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
              >
                Add to Order ({formatCurrency((Number(modalQty) || 0) * (detailProduct.wholesalePrice || 0))})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
