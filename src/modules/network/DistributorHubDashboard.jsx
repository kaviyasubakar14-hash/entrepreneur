import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Building2,
  Check,
  Mail,
  MapPin,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  AvatarBadge,
  EmptyState,
  SectionHeader,
  StatusBadge,
  VerificationBadge,
} from './components.jsx';
import { CATEGORY_OPTIONS } from './data.js';
import { formatCurrency, formatShortDate } from './storage.js';

export function DistributorDashboardView({
  distributor,
  founderSellers = [],
  sellerProducts = [],
  orders = [],
  enquiries = [],
  notifications = [],
  currentIdentity,
  onUpdateEnquiryStatus,
}) {
  const distOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.distributorId === distributor?.id ||
          o.distributorUserId === currentIdentity?.id
      ),
    [orders, distributor?.id, currentIdentity?.id]
  );

  const submittedOrders = distOrders.filter((o) =>
    ['draft', 'submitted', 'pending'].includes(o.fulfilmentStatus || o.status)
  );
  const activeOrders = distOrders.filter((o) =>
    ['accepted', 'processing', 'dispatched'].includes(o.fulfilmentStatus || o.status)
  );
  const completedOrders = distOrders.filter(
    (o) => (o.fulfilmentStatus || o.status) === 'delivered'
  );

  const distEnquiries = useMemo(
    () => enquiries.filter((e) => e.distributorId === distributor?.id),
    [enquiries, distributor?.id]
  );

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Distributor Hub"
        subtitle={`Welcome back, ${distributor?.companyName || currentIdentity?.business || currentIdentity?.name || 'Distributor'}. Discover verified Founders, purchase wholesale products, track orders, and manage territory coverage.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/distributor/profile"
              className="px-3.5 py-2 text-sm font-medium rounded-md border border-[#789783]/40 bg-white text-[#24332B] hover:bg-[#E8EFE9]"
            >
              Company Profile
            </Link>
            <Link
              to="/distributor/founders"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
            >
              <Search className="w-4 h-4" />
              Discover Founders &amp; Products ({sellerProducts.length})
            </Link>
          </div>
        }
      />

      {/* Company Verification, Districts & Categories Summary */}
      {distributor && (
        <div className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <AvatarBadge initials={distributor.initials} size="lg" dark />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-[#24332B]">
                    {distributor.companyName}
                  </h2>
                  <VerificationBadge status={distributor.verificationStatus} />
                  {distributor.businessDomainLabel && (
                    <StatusBadge status="confirmed" label={distributor.businessDomainLabel} />
                  )}
                </div>
                <p className="text-sm text-[#24332B]/75">{distributor.tagline}</p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#24332B]/70">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#315C49]" />
                    <strong>Service Districts:</strong>{' '}
                    {distributor.serviceLocations?.join(', ') || 'Not specified'}
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-[#315C49]" />
                    {distributor.capacity}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 sm:justify-end">
              {(distributor.categories || []).map((cat) => (
                <StatusBadge key={cat} status="confirmed" label={cat} />
              ))}
            </div>
          </div>

          {distributor.verificationStatus !== 'approved' && (
            <div className="rounded-md bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-900">
              Your distributor account verification is currently{' '}
              <strong className="capitalize">{distributor.verificationStatus}</strong>. Once verified by an Admin, your company and catalogue appear in Founder discovery.
            </div>
          )}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/distributor/founders"
          className="bg-white border border-[#789783]/25 rounded-lg p-4 hover:border-[#315C49] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#24332B]/65">
            <span>Founder Sellers Available</span>
            <Building2 className="w-4 h-4 text-[#315C49]" />
          </div>
          <div className="text-2xl font-semibold text-[#315C49] mt-1.5">
            {founderSellers.length}
          </div>
          <div className="text-[11px] text-[#315C49] mt-1">
            {sellerProducts.length} wholesale products →
          </div>
        </Link>

        <Link
          to="/distributor/orders"
          className="bg-white border border-[#789783]/25 rounded-lg p-4 hover:border-[#315C49] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#24332B]/65">
            <span>Submitted / Draft Orders</span>
            <Package className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-semibold text-[#24332B] mt-1.5">
            {submittedOrders.length}
          </div>
          <div className="text-[11px] text-[#315C49] mt-1">Track submitted orders →</div>
        </Link>

        <Link
          to="/distributor/orders"
          className="bg-white border border-[#789783]/25 rounded-lg p-4 hover:border-[#315C49] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#24332B]/65">
            <span>Accepted &amp; In Transit</span>
            <Truck className="w-4 h-4 text-[#315C49]" />
          </div>
          <div className="text-2xl font-semibold text-[#24332B] mt-1.5">
            {activeOrders.length}
          </div>
          <div className="text-[11px] text-[#24332B]/60 mt-1">
            {completedOrders.length} delivered total
          </div>
        </Link>

        <div className="bg-white border border-[#789783]/25 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-[#24332B]/65">
            <span>Partnership Enquiries</span>
            <Mail className="w-4 h-4 text-[#315C49]" />
          </div>
          <div className="text-2xl font-semibold text-[#24332B] mt-1.5">
            {distEnquiries.length}
          </div>
          <div className="text-[11px] text-[#24332B]/60 mt-1">
            {distEnquiries.filter((e) => e.status === 'open').length} open
          </div>
        </div>
      </div>

      {/* Main Split: My Purchase Orders + Enquiries & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-5">
          {/* Outgoing Purchase Orders to Founders */}
          <section className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#24332B] flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#315C49]" />
                My Wholesale Orders &amp; Tracking ({submittedOrders.length + activeOrders.length})
              </h3>
              <Link to="/distributor/orders" className="text-xs font-medium text-[#315C49] hover:underline">
                Open orders &amp; pay
              </Link>
            </div>

            {submittedOrders.length + activeOrders.length === 0 ? (
              <p className="text-xs text-[#24332B]/65 py-4 text-center bg-[#F7F8F5] rounded-md">
                No active wholesale purchase orders yet. Browse Founders &amp; Products to place an order.
              </p>
            ) : (
              <div className="divide-y divide-[#789783]/15">
                {[...submittedOrders, ...activeOrders].map((order) => (
                  <div key={order.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#315C49]">
                          {order.orderId || order.id}
                        </span>
                        <span className="text-sm font-medium text-[#24332B]">
                          Seller: {order.founderBusiness}
                        </span>
                        <StatusBadge status={order.fulfilmentStatus || order.status} />
                        <StatusBadge status={order.paymentStatus || 'pending'} />
                      </div>
                      <p className="text-xs text-[#24332B]/70 mt-0.5">
                        {order.deliveryDistrict} · {order.items?.length || 0} item(s) ·{' '}
                        {formatCurrency(order.totalAmount)} · {order.paymentTerms}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to="/distributor/orders"
                        className="px-3 py-1.5 text-xs font-medium rounded bg-[#315C49] text-white hover:bg-[#274b3b]"
                      >
                        {['accepted', 'processing'].includes(order.fulfilmentStatus || order.status) &&
                        order.paymentStatus !== 'paid'
                          ? 'Pay / Track'
                          : 'Track Order'}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Incoming Distribution Enquiries */}
          <section className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#24332B] flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#315C49]" />
              Distribution Enquiries ({distEnquiries.length})
            </h3>
            {distEnquiries.length === 0 ? (
              <p className="text-xs text-[#24332B]/65 py-4 text-center bg-[#F7F8F5] rounded-md">
                No founder distribution enquiries received yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {distEnquiries.map((enq) => (
                  <div key={enq.id} className="rounded-md border border-[#789783]/20 p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#24332B]">{enq.subject}</span>
                      <StatusBadge status={enq.status === 'responded' ? 'confirmed' : 'open'} label={enq.status} />
                    </div>
                    <p className="text-[#24332B]/80">{enq.message}</p>
                    <div className="flex items-center justify-between pt-1 text-[11px] text-[#24332B]/60">
                      <span>
                        From: {enq.senderName} · {formatShortDate(enq.createdAt)}
                      </span>
                      <div className="flex items-center gap-2">
                        {['open', 'responded'].includes(enq.status) && onUpdateEnquiryStatus && (
                          <>
                            {enq.status === 'open' && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateEnquiryStatus(
                                    enq.id,
                                    'responded',
                                    'Reviewed by distributor — ready to discuss territory coverage.'
                                  )
                                }
                                className="font-medium text-[#315C49] hover:underline cursor-pointer"
                              >
                                Mark Responded
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateEnquiryStatus(
                                  enq.id,
                                  'accepted',
                                  'Connection request accepted by distributor.'
                                )
                              }
                              className="font-medium text-[#315C49] hover:underline cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateEnquiryStatus(
                                  enq.id,
                                  'rejected',
                                  'Declined by distributor.'
                                )
                              }
                              className="font-medium text-rose-700 hover:underline cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Notifications & Quick Actions */}
        <div className="lg:col-span-5 space-y-5">
          <section className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#24332B] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#315C49]" />
              Distributor Notifications ({notifications.length})
            </h3>
            {notifications.length === 0 ? (
              <p className="text-xs text-[#24332B]/65 py-4 text-center bg-[#F7F8F5] rounded-md">
                No distributor notifications yet.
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
            <h3 className="text-sm font-semibold text-[#24332B]">Distributor Operations</h3>
            <div className="grid grid-cols-1 gap-2 text-xs">
              <Link to="/distributor/founders" className="rounded-md border border-[#789783]/25 px-3 py-2.5 font-medium text-[#24332B] hover:bg-[#E8EFE9] flex items-center justify-between">
                <span>Discover Founders &amp; Wholesale Products</span>
                <span className="text-[#315C49]">→</span>
              </Link>
              <Link to="/distributor/orders" className="rounded-md border border-[#789783]/25 px-3 py-2.5 font-medium text-[#24332B] hover:bg-[#E8EFE9] flex items-center justify-between">
                <span>Place &amp; Track Wholesale Orders</span>
                <span className="text-[#315C49]">→</span>
              </Link>
              <Link to="/distributor/profile" className="rounded-md border border-[#789783]/25 px-3 py-2.5 font-medium text-[#24332B] hover:bg-[#E8EFE9] flex items-center justify-between">
                <span>Edit Company Profile &amp; Districts</span>
                <span className="text-[#315C49]">→</span>
              </Link>
              <Link to="/distributor/order-history" className="rounded-md border border-[#789783]/25 px-3 py-2.5 font-medium text-[#24332B] hover:bg-[#E8EFE9] flex items-center justify-between">
                <span>View Order &amp; Payment History</span>
                <span className="text-[#315C49]">→</span>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export function DistributorCatalogueView({
  distributor,
  products = [],
  onAddProduct,
  onUpdateProduct,
  onRemoveProduct,
}) {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    sku: '',
    category: CATEGORY_OPTIONS[0],
    unitPrice: '',
    unitLabel: 'Case (20 packs)',
    moq: '5',
    stockAvailable: '50',
  });

  const myProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => p.distributorIds.includes(distributor?.id))
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
  }, [products, distributor?.id, query]);

  const startCreate = () => {
    setEditingId(null);
    setError('');
    setForm({
      name: '',
      sku: '',
      category: CATEGORY_OPTIONS[0],
      unitPrice: '',
      unitLabel: 'Case (20 packs)',
      moq: '5',
      stockAvailable: '50',
    });
    setFormOpen(true);
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    setError('');
    setForm({
      name: p.name,
      sku: p.sku,
      category: p.category,
      unitPrice: String(p.unitPrice),
      unitLabel: p.unitLabel,
      moq: String(p.moq),
      stockAvailable: String(p.stockAvailable),
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const price = Number(form.unitPrice);
    const moq = Number(form.moq);
    const stock = Number(form.stockAvailable);

    if (!form.name.trim() || !form.sku.trim()) {
      setError('Product name and SKU are required.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setError('Enter a valid unit price greater than 0.');
      return;
    }
    if (!Number.isInteger(moq) || moq < 1) {
      setError('MOQ must be at least 1.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim().toUpperCase(),
      category: form.category,
      unitPrice: price,
      unitLabel: form.unitLabel.trim() || 'Unit',
      moq,
      stockAvailable: Math.max(0, Number.isFinite(stock) ? stock : 0),
    };

    if (editingId) {
      await onUpdateProduct?.(editingId, payload);
    } else {
      await onAddProduct?.(distributor?.id, payload);
    }
    setFormOpen(false);
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Distributor Product Catalogue"
        subtitle={`Manage wholesale SKUs, unit pricing, MOQ, and stock carried by ${distributor?.companyName || 'your company'}.`}
        actions={
          <div className="flex items-center gap-2">
            <Link
              to="/distributor-hub"
              className="px-3.5 py-2 text-sm font-medium rounded-md border border-[#789783]/40 bg-white text-[#24332B] hover:bg-[#E8EFE9]"
            >
              Back to Hub
            </Link>
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Catalogue SKU
            </button>
          </div>
        }
      />

      {formOpen && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#315C49]/35 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#24332B]">
              {editingId ? 'Edit Catalogue SKU' : 'Add Product to Catalogue'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="text-xs text-[#24332B]/70 hover:underline cursor-pointer"
            >
              Cancel
            </button>
          </div>
          {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded px-3 py-2">{error}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="block text-xs font-medium text-[#24332B]/80">
              Product Name *
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Cold-Pressed Groundnut Oil (1L)"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              SKU Code *
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="e.g., KFD-OIL-01"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Business Category
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Unit Price (INR) *
              <input
                type="number"
                min="1"
                value={form.unitPrice}
                onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Unit / Pack Label
              <input
                type="text"
                value={form.unitLabel}
                onChange={(e) => setForm({ ...form, unitLabel: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-medium text-[#24332B]/80">
                MOQ *
                <input
                  type="number"
                  min="1"
                  value={form.moq}
                  onChange={(e) => setForm({ ...form, moq: e.target.value })}
                  className="mt-1 w-full px-2.5 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                />
              </label>
              <label className="block text-xs font-medium text-[#24332B]/80">
                Available Stock
                <input
                  type="number"
                  min="0"
                  value={form.stockAvailable}
                  onChange={(e) => setForm({ ...form, stockAvailable: e.target.value })}
                  className="mt-1 w-full px-2.5 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                />
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
            >
              {editingId ? 'Save Changes' : 'Add to Catalogue'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#789783]/25 rounded-lg p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#789783] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your catalogue by name, SKU, or category..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
          />
        </div>
      </div>

      {myProducts.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No catalogue items found"
          description="Add wholesale products to your distributor catalogue so verified founders can place order requests."
          action={
            <button
              type="button"
              onClick={startCreate}
              className="px-3.5 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white cursor-pointer"
            >
              Add First Product
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-[#789783]/25 rounded-lg overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[680px]">
            <thead className="bg-[#F7F8F5] text-xs uppercase tracking-wide text-[#24332B]/65 border-b border-[#789783]/20">
              <tr>
                <th className="px-4 py-3 font-medium">Product / SKU</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Unit Price</th>
                <th className="px-4 py-3 font-medium">MOQ</th>
                <th className="px-4 py-3 font-medium">Available Stock</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#789783]/15">
              {myProducts.map((p) => (
                <tr key={p.id} className="hover:bg-[#F7F8F5]/50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#24332B]">{p.name}</div>
                    <div className="font-mono text-xs text-[#789783]">{p.sku}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status="confirmed" label={p.category} />
                  </td>
                  <td className="px-4 py-3 font-medium text-[#24332B]">
                    {formatCurrency(p.unitPrice)} / <span className="text-xs font-normal text-[#24332B]/65">{p.unitLabel}</span>
                  </td>
                  <td className="px-4 py-3 text-xs">{p.moq}</td>
                  <td className="px-4 py-3 text-xs font-medium text-[#315C49]">{p.stockAvailable}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(p)}
                        className="p-1.5 rounded border border-[#789783]/35 text-[#24332B] hover:bg-[#E8EFE9] cursor-pointer"
                        aria-label={`Edit ${p.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveProduct?.(distributor?.id, p.id)}
                        className="p-1.5 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                        aria-label={`Remove ${p.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
