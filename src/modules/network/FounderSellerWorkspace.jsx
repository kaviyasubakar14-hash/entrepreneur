import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  Eye,
  EyeOff,
  ImagePlus,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { BUSINESS_DOMAINS, getDomainMeta } from '../../../shared/complianceEngine.js';
import { apiRequest, getAccessToken } from '../../services/apiClient.js';
import { useApp } from '../../store.jsx';
import { CATEGORY_OPTIONS } from './data.js';
import { EmptyState, SectionHeader, StatusBadge } from './components.jsx';
import { formatCurrency, formatShortDate } from './storage.js';

export const PAYMENT_TERMS_OPTIONS = [
  'Advance Payment',
  'Pay Before Dispatch',
  'Net 15 Days',
  'Net 30 Days',
  'Cash on Delivery',
];

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function FounderSellerCataloguePanel({
  products = [],
  defaultDomain = '',
  businessName = '',
  onAddProduct,
  onUpdateProduct,
  onRemoveProduct,
}) {
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const blankForm = useMemo(
    () => ({
      name: '',
      sku: '',
      description: '',
      imageUrl: '',
      businessDomain: defaultDomain || 'food_beverages',
      category: getDomainMeta(defaultDomain || 'food_beverages')?.label || CATEGORY_OPTIONS[0],
      wholesalePrice: '',
      moq: '10',
      unitLabel: 'packs',
      stockAvailable: '100',
      packagingInfo: '',
      deliveryInfo: '',
      paymentTerms: 'Advance Payment',
      isAvailable: true,
    }),
    [defaultDomain]
  );

  const [form, setForm] = useState(blankForm);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
    );
  }, [products, query]);

  const startCreate = () => {
    setEditingId(null);
    setError('');
    setForm(blankForm);
    setFormOpen(true);
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    setError('');
    setForm({
      name: p.name || '',
      sku: p.sku || '',
      description: p.description || '',
      imageUrl: p.imageUrl || '',
      businessDomain: p.businessDomain || defaultDomain || 'food_beverages',
      category: p.category || CATEGORY_OPTIONS[0],
      wholesalePrice: String(p.wholesalePrice ?? p.unitPrice ?? ''),
      moq: String(p.moq ?? 1),
      unitLabel: p.unitLabel || 'packs',
      stockAvailable: String(p.stockAvailable ?? 0),
      packagingInfo: p.packagingInfo || '',
      deliveryInfo: p.deliveryInfo || '',
      paymentTerms: p.paymentTerms || 'Advance Payment',
      isAvailable: p.isAvailable !== false,
    });
    setFormOpen(true);
  };

  const handleImagePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      setError('Image size must be under 1.5 MB.');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setForm((prev) => ({ ...prev, imageUrl: dataUrl }));
      setError('');
    } catch {
      setError('Could not load selected image file.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const price = Number(form.wholesalePrice);
    const moq = Number(form.moq);
    const stock = Number(form.stockAvailable);

    if (!form.name.trim()) {
      setError('Product name is required.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setError('Wholesale price must be greater than 0.');
      return;
    }
    if (!Number.isInteger(moq) || moq < 1) {
      setError('MOQ must be at least 1.');
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setError('Available stock cannot be negative.');
      return;
    }

    setSaving(true);
    setError('');
    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim().toUpperCase(),
      description: form.description.trim(),
      imageUrl: form.imageUrl.trim(),
      businessDomain: form.businessDomain,
      category: form.category.trim(),
      wholesalePrice: price,
      moq,
      unitLabel: form.unitLabel.trim() || 'units',
      stockAvailable: stock,
      packagingInfo: form.packagingInfo.trim(),
      deliveryInfo: form.deliveryInfo.trim(),
      paymentTerms: form.paymentTerms,
      isAvailable: Boolean(form.isAvailable),
    };

    const res = editingId
      ? await onUpdateProduct(editingId, payload)
      : await onAddProduct(payload);

    setSaving(false);
    if (res?.ok !== false) {
      setFormOpen(false);
      setEditingId(null);
    } else if (res?.error) {
      setError(res.error);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Founder Seller Catalogue"
        subtitle={`List wholesale products from ${businessName || 'your business'} so verified Distributors can discover your brand and place B2B orders.`}
        actions={
          <button
            type="button"
            onClick={startCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        }
      />

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#315C49]/35 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#24332B]">
              {editingId ? 'Edit Wholesale Product' : 'Add Wholesale Product'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="text-xs text-[#24332B]/70 hover:underline cursor-pointer"
            >
              Cancel
            </button>
          </div>
          {error && (
            <p
              role="alert"
              className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <label className="block text-xs font-medium text-[#24332B]/80">
              Product Name *
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Organic Millet Mix"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              SKU Code (optional)
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="Auto-generated if blank"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Business Domain
              <select
                value={form.businessDomain}
                onChange={(e) => {
                  const dom = e.target.value;
                  const meta = getDomainMeta(dom);
                  setForm({
                    ...form,
                    businessDomain: dom,
                    category: meta?.label || form.category,
                  });
                }}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              >
                {BUSINESS_DOMAINS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#24332B]/80">
              Category
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="e.g., Packaged Foods & Snacks"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Wholesale Price (INR) *
              <input
                type="number"
                min="1"
                value={form.wholesalePrice}
                onChange={(e) => setForm({ ...form, wholesalePrice: e.target.value })}
                placeholder="e.g., 250"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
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
                Unit
                <input
                  type="text"
                  value={form.unitLabel}
                  onChange={(e) => setForm({ ...form, unitLabel: e.target.value })}
                  placeholder="packs"
                  className="mt-1 w-full px-2.5 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                />
              </label>
              <label className="block text-xs font-medium text-[#24332B]/80">
                Stock *
                <input
                  type="number"
                  min="0"
                  value={form.stockAvailable}
                  onChange={(e) => setForm({ ...form, stockAvailable: e.target.value })}
                  className="mt-1 w-full px-2.5 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-[#24332B]/80">
              Agreed Payment Terms
              <select
                value={form.paymentTerms}
                onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              >
                {PAYMENT_TERMS_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Packaging Info
              <input
                type="text"
                value={form.packagingInfo}
                onChange={(e) => setForm({ ...form, packagingInfo: e.target.value })}
                placeholder="e.g., 20 pouches per carton, food-grade"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Delivery &amp; Lead Time Info
              <input
                type="text"
                value={form.deliveryInfo}
                onChange={(e) => setForm({ ...form, deliveryInfo: e.target.value })}
                placeholder="e.g., Dispatch within 48 hrs"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>

            <label className="block text-xs font-medium text-[#24332B]/80 sm:col-span-2">
              Product Description
              <textarea
                rows="2"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe ingredients/specs, shelf life, certifications, and wholesale margin advantages."
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#24332B]/80">
                Product Image (Upload or URL)
              </span>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#789783]/40 bg-[#F7F8F5] text-[#24332B] hover:bg-[#E8EFE9] cursor-pointer shrink-0">
                  <ImagePlus className="w-3.5 h-3.5 text-[#315C49]" />
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImagePick}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={form.imageUrl.startsWith('data:') ? '(Uploaded image attached)' : form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://..."
                  className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                />
              </div>
              {form.imageUrl && (
                <div className="flex items-center gap-2 pt-1">
                  <img
                    src={form.imageUrl}
                    alt="Product preview"
                    className="w-10 h-10 object-cover rounded border border-[#789783]/30"
                  />
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, imageUrl: '' })}
                    className="text-[11px] text-rose-700 hover:underline"
                  >
                    Remove image
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#789783]/15">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#24332B] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isAvailable}
                onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })}
                className="rounded border-[#789783]"
              />
              Available for Distributor Ordering
            </label>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId ? 'Save Product' : 'Publish Product'}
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
            placeholder="Search your wholesale products by name, SKU, or category..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No wholesale products published yet"
          description="Add your products with wholesale pricing, MOQ, and stock so Distributors in your domain can discover and order from you."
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
          <table className="w-full text-left text-sm min-w-[780px]">
            <thead className="bg-[#F7F8F5] text-xs uppercase tracking-wide text-[#24332B]/65 border-b border-[#789783]/20">
              <tr>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Domain / Category</th>
                <th className="px-4 py-3 font-medium">Wholesale Price</th>
                <th className="px-4 py-3 font-medium">MOQ &amp; Stock</th>
                <th className="px-4 py-3 font-medium">Payment Terms</th>
                <th className="px-4 py-3 font-medium">Visibility</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#789783]/15">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-[#F7F8F5]/50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="w-10 h-10 rounded object-cover border border-[#789783]/25 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded bg-[#E8EFE9] text-[#315C49] flex items-center justify-center shrink-0">
                          <Package className="w-4 h-4" />
                        </div>
                      )}
                      <div>
                        <div className="font-medium text-[#24332B]">{p.name}</div>
                        <div className="font-mono text-xs text-[#789783]">{p.sku}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <StatusBadge status="confirmed" label={p.category} />
                    {p.packagingInfo && (
                      <div className="text-[11px] text-[#24332B]/65 mt-1 max-w-[180px] truncate">
                        {p.packagingInfo}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#24332B]">
                    {formatCurrency(p.wholesalePrice)} /{' '}
                    <span className="text-xs font-normal text-[#24332B]/65">
                      {p.unitLabel}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div>
                      MOQ: <strong>{p.moq}</strong> {p.unitLabel}
                    </div>
                    <div
                      className={
                        p.stockAvailable > 0
                          ? 'text-[#315C49] font-medium'
                          : 'text-rose-700 font-medium'
                      }
                    >
                      Stock: {p.stockAvailable}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#24332B]/80">
                    {p.paymentTerms || 'Advance Payment'}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProduct(p.id, { isAvailable: !p.isAvailable })
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer ${
                        p.isAvailable
                          ? 'bg-[#E8EFE9] text-[#315C49] border-[#789783]/40'
                          : 'bg-stone-100 text-stone-600 border-stone-200'
                      }`}
                    >
                      {p.isAvailable ? (
                        <>
                          <Eye className="w-3 h-3" /> Active
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3 h-3" /> Paused
                        </>
                      )}
                    </button>
                  </td>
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
                        onClick={() => onRemoveProduct(p.id)}
                        className="p-1.5 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                        aria-label={`Delete ${p.name}`}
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

export function FounderIncomingOrdersPanel({
  orders = [],
  payments = [],
  enquiries = [],
  onUpdateOrderStatus,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [acceptModal, setAcceptModal] = useState(null);
  const [rejectModal, setRejectModal] = useState(null);
  const [dispatchModal, setDispatchModal] = useState(null);
  const [termsModal, setTermsModal] = useState(null);

  const [paymentTermsInput, setPaymentTermsInput] = useState('Advance Payment');
  const [reasonInput, setReasonInput] = useState('');
  const [carrierInput, setCarrierInput] = useState('Southern Express Logistics');
  const [trackingInput, setTrackingInput] = useState('');
  const [trackingUrlInput, setTrackingUrlInput] = useState('');
  const [actionNote, setActionNote] = useState('');

  const filteredOrders = useMemo(() => {
    return orders
      .filter((o) => {
        if (statusFilter === 'all') return true;
        return o.fulfilmentStatus === statusFilter || o.status === statusFilter;
      })
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [orders, statusFilter]);

  const orderPayments = useMemo(
    () => payments.filter((p) => p.entityType === 'distributor_order'),
    [payments]
  );

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Incoming Distributor Orders"
        subtitle="Review B2B purchase orders from verified Distributors, confirm payment terms, update processing & dispatch tracking, and mark deliveries."
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: 'New Submitted',
            value: orders.filter((o) => o.fulfilmentStatus === 'submitted' || o.status === 'submitted').length,
          },
          {
            label: 'Accepted / Packing',
            value: orders.filter((o) => ['accepted', 'processing'].includes(o.fulfilmentStatus)).length,
          },
          {
            label: 'Dispatched',
            value: orders.filter((o) => o.fulfilmentStatus === 'dispatched').length,
          },
          {
            label: 'Paid Orders (Demo)',
            value: orders.filter((o) => o.paymentStatus === 'paid').length,
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white border border-[#789783]/25 rounded-lg p-4"
          >
            <div className="text-xs text-[#24332B]/65">{kpi.label}</div>
            <div className="text-xl font-semibold text-[#24332B] mt-1">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { id: 'all', label: 'All' },
          { id: 'submitted', label: 'Submitted' },
          { id: 'accepted', label: 'Accepted' },
          { id: 'processing', label: 'Processing' },
          { id: 'dispatched', label: 'Dispatched' },
          { id: 'delivered', label: 'Delivered' },
          { id: 'rejected', label: 'Rejected' },
        ].map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setStatusFilter(st.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              statusFilter === st.id
                ? 'bg-[#315C49] text-white'
                : 'bg-white border border-[#789783]/30 text-[#24332B]/75 hover:bg-[#E8EFE9]'
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {filteredOrders.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No incoming distributor orders"
          description="Once distributors discover your products and place orders, they will appear here for acceptance and dispatch."
        />
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => {
            const fStatus = order.fulfilmentStatus || order.status;
            return (
              <div
                key={order.id}
                className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#315C49]">
                        {order.orderId || order.id}
                      </span>
                      <span className="text-sm font-semibold text-[#24332B]">
                        Buyer: {order.distributorName}
                      </span>
                      <StatusBadge status={fStatus} />
                      <StatusBadge status={order.paymentStatus || 'pending'} />
                    </div>
                    <p className="text-xs text-[#24332B]/70">
                      Delivery District: <strong>{order.deliveryDistrict}</strong> · Placed{' '}
                      {formatShortDate(order.createdAt)} · Terms:{' '}
                      <strong>{order.paymentTerms}</strong>
                    </p>
                    {order.paymentTransactionId && (
                      <p className="text-[11px] font-mono text-[#315C49]">
                        Demo Txn ID: {order.paymentTransactionId}
                      </p>
                    )}
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <div className="text-base font-semibold text-[#24332B]">
                      {formatCurrency(order.totalAmount)}
                    </div>
                    <div className="text-[11px] text-[#24332B]/60">
                      {order.items?.length || 0} line item(s)
                    </div>
                  </div>
                </div>

                <div className="bg-[#F7F8F5] border border-[#789783]/20 rounded-md p-3 text-xs space-y-1">
                  {(order.items || []).map((item, idx) => (
                    <div key={`${item.productId}-${idx}`} className="flex justify-between gap-2">
                      <span>
                        {item.name} — {item.quantity} {item.unitLabel} @ {formatCurrency(item.unitPrice)}
                      </span>
                      <span className="font-medium">
                        {formatCurrency(item.quantity * item.unitPrice)}
                      </span>
                    </div>
                  ))}
                  {order.deliveryInstructions && (
                    <p className="pt-1.5 border-t border-[#789783]/15 text-[#24332B]/75">
                      Delivery Instructions: {order.deliveryInstructions}
                    </p>
                  )}
                  {order.rejectionReason && (
                    <p className="pt-1.5 border-t border-rose-200 text-rose-800">
                      Rejection Reason: {order.rejectionReason}
                    </p>
                  )}
                  {order.trackingNumber && (
                    <p className="pt-1.5 border-t border-[#789783]/15 text-[#315C49]">
                      Tracking: <strong>{order.carrierName}</strong> ·{' '}
                      <span className="font-mono">{order.trackingNumber}</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {(fStatus === 'submitted' || fStatus === 'pending') && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentTermsInput(order.paymentTerms || 'Advance Payment');
                          setActionNote('');
                          setAcceptModal(order);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Accept Order
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReasonInput('');
                          setRejectModal(order);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-rose-200 text-rose-800 hover:bg-rose-50 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </>
                  )}

                  {['accepted', 'processing'].includes(fStatus) &&
                    order.paymentStatus !== 'paid' && (
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentTermsInput(order.paymentTerms || 'Advance Payment');
                          setTermsModal(order);
                        }}
                        className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#789783]/40 text-[#24332B] hover:bg-[#E8EFE9] cursor-pointer"
                      >
                        Confirm / Change Terms
                      </button>
                    )}

                  {fStatus === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => onUpdateOrderStatus(order.id, 'processing')}
                      className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#315C49]/40 text-[#315C49] hover:bg-[#E8EFE9] cursor-pointer"
                    >
                      Mark Processing
                    </button>
                  )}

                  {['accepted', 'processing'].includes(fStatus) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCarrierInput('Southern Express Logistics');
                        setTrackingInput(`TRK-${Date.now().toString().slice(-6)}`);
                        setTrackingUrlInput('');
                        setActionNote('');
                        setDispatchModal(order);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      Dispatch Order
                    </button>
                  )}

                  {fStatus === 'dispatched' && (
                    <button
                      type="button"
                      onClick={() => onUpdateOrderStatus(order.id, 'delivered')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark Delivered
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Wholesale Order Payment Receipts */}
      {orderPayments.length > 0 && (
        <section className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#24332B] flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#315C49]" />
            Wholesale Order Payment History ({orderPayments.length})
          </h3>
          <div className="divide-y divide-[#789783]/15 text-xs">
            {orderPayments.map((p) => (
              <div key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold text-[#315C49]">
                    {p.transactionId || p.gatewayOrderId}
                  </span>
                  <span className="text-[#24332B]/75 ml-2">{p.paymentPurpose}</span>
                  {p.isDemo && (
                    <span className="ml-2 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100 text-amber-900">
                      DEMO PAYMENT
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#24332B]">
                    {formatCurrency(p.amountInr)}
                  </span>
                  <StatusBadge status={p.status} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Preserved Enquiries sent by Founder */}
      {enquiries.length > 0 && (
        <section className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#24332B]">
            Partnership Enquiries Sent ({enquiries.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {enquiries.map((e) => (
              <div key={e.id} className="border border-[#789783]/20 rounded-md p-3 space-y-1">
                <div className="flex justify-between gap-2">
                  <strong className="text-[#24332B]">{e.subject}</strong>
                  <StatusBadge status={e.status} />
                </div>
                <div className="text-[#24332B]/70">To: {e.distributorName}</div>
                <p className="text-[#24332B]/80">{e.message}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Accept & Confirm Terms Modal */}
      {acceptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24332B]/40" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#789783]/30 rounded-lg w-full max-w-md p-5 space-y-4">
            <h3 className="text-base font-semibold text-[#24332B]">
              Accept Order {acceptModal.orderId}
            </h3>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Confirm Agreed Payment Terms
              <select
                value={paymentTermsInput}
                onChange={(e) => setPaymentTermsInput(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              >
                {PAYMENT_TERMS_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Acceptance Note (optional)
              <input
                type="text"
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder="e.g., Batch scheduled for packing"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAcceptModal(null)}
                className="px-3.5 py-1.5 text-xs rounded-md border border-[#789783]/35"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onUpdateOrderStatus(acceptModal.id, 'accepted', {
                    paymentTerms: paymentTermsInput,
                    responseNote: actionNote,
                  });
                  setAcceptModal(null);
                }}
                className="px-4 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white cursor-pointer"
              >
                Confirm Acceptance
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24332B]/40" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#789783]/30 rounded-lg w-full max-w-md p-5 space-y-4">
            <h3 className="text-base font-semibold text-[#24332B]">
              Reject Order {rejectModal.orderId}
            </h3>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Rejection Reason *
              <textarea
                rows="3"
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder="Explain why this order cannot be fulfilled..."
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="px-3.5 py-1.5 text-xs rounded-md border border-[#789783]/35"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!reasonInput.trim()}
                onClick={async () => {
                  await onUpdateOrderStatus(rejectModal.id, 'rejected', {
                    rejectionReason: reasonInput.trim(),
                  });
                  setRejectModal(null);
                }}
                className="px-4 py-1.5 text-xs font-medium rounded-md bg-rose-700 text-white disabled:opacity-50 cursor-pointer"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Terms Modal */}
      {termsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24332B]/40" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#789783]/30 rounded-lg w-full max-w-md p-5 space-y-4">
            <h3 className="text-base font-semibold text-[#24332B]">
              Update Payment Terms ({termsModal.orderId})
            </h3>
            <select
              value={paymentTermsInput}
              onChange={(e) => setPaymentTermsInput(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
            >
              {PAYMENT_TERMS_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTermsModal(null)}
                className="px-3.5 py-1.5 text-xs rounded-md border border-[#789783]/35"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onUpdateOrderStatus(termsModal.id, 'update_terms', {
                    paymentTerms: paymentTermsInput,
                  });
                  setTermsModal(null);
                }}
                className="px-4 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white cursor-pointer"
              >
                Save Terms
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dispatch Modal */}
      {dispatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24332B]/40" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#789783]/30 rounded-lg w-full max-w-md p-5 space-y-4">
            <h3 className="text-base font-semibold text-[#24332B]">
              Dispatch Order {dispatchModal.orderId}
            </h3>
            <div className="space-y-3">
              <label className="block text-xs font-medium text-[#24332B]/80">
                Logistics Carrier / Transport
                <input
                  type="text"
                  value={carrierInput}
                  onChange={(e) => setCarrierInput(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                />
              </label>
              <label className="block text-xs font-medium text-[#24332B]/80">
                Tracking Number
                <input
                  type="text"
                  value={trackingInput}
                  onChange={(e) => setTrackingInput(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                />
              </label>
              <label className="block text-xs font-medium text-[#24332B]/80">
                Tracking Link (optional)
                <input
                  type="url"
                  value={trackingUrlInput}
                  onChange={(e) => setTrackingUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                />
              </label>
              <label className="block text-xs font-medium text-[#24332B]/80">
                Dispatch Note
                <input
                  type="text"
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder="LR number, driver contact, or ETA"
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDispatchModal(null)}
                className="px-3.5 py-1.5 text-xs rounded-md border border-[#789783]/35"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await onUpdateOrderStatus(dispatchModal.id, 'dispatched', {
                    carrierName: carrierInput.trim(),
                    trackingNumber: trackingInput.trim(),
                    trackingUrl: trackingUrlInput.trim(),
                    responseNote: actionNote.trim(),
                  });
                  if (res?.ok !== false) setDispatchModal(null);
                }}
                className="px-4 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white cursor-pointer"
              >
                Confirm Dispatch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Standalone FounderHub section (used inside FounderDashboard routes)
export function FounderSellerHubSection({ mode = 'catalogue' }) {
  const { currentUser } = useApp();
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [payments, setPayments] = useState([]);
  const [toast, setToast] = useState(null);

  const loadSellerData = useCallback(async () => {
    if (!getAccessToken()) return;
    try {
      const [pRes, rRes, payRes] = await Promise.all([
        apiRequest('/founder/products'),
        apiRequest('/distributor-requests'),
        apiRequest('/payments/history').catch(() => ({ payments: [] })),
      ]);
      setProducts(pRes.products || []);
      setOrders(rRes.orders || []);
      setEnquiries(rRes.enquiries || []);
      setPayments(payRes.payments || []);
    } catch {
      // ignore transient load failure
    }
  }, []);

  useEffect(() => {
    loadSellerData();
  }, [loadSellerData, currentUser?.id]);

  const notify = (msg, tone = 'success') => {
    setToast({ msg, tone });
    window.setTimeout(() => setToast(null), 4000);
  };

  const handleAddProduct = async (payload) => {
    try {
      await apiRequest('/founder/products', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await loadSellerData();
      notify(`Added "${payload.name}" to your seller catalogue.`);
      return { ok: true };
    } catch (err) {
      notify(err.message || 'Unable to publish product.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const handleUpdateProduct = async (id, payload) => {
    try {
      await apiRequest(`/founder/products/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      await loadSellerData();
      notify('Wholesale product updated.');
      return { ok: true };
    } catch (err) {
      notify(err.message || 'Unable to update product.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const handleRemoveProduct = async (id) => {
    try {
      await apiRequest(`/founder/products/${id}`, { method: 'DELETE' });
      await loadSellerData();
      notify('Product removed from catalogue.');
      return { ok: true };
    } catch (err) {
      notify(err.message || 'Unable to remove product.', 'error');
      return { ok: false, error: err.message };
    }
  };

  const handleUpdateOrderStatus = async (orderId, nextStatus, extra = {}) => {
    try {
      await apiRequest(`/distributor-requests/${orderId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus, ...extra }),
      });
      await loadSellerData();
      notify(`Order updated (${nextStatus.replace(/_/g, ' ')}).`);
      return { ok: true };
    } catch (err) {
      notify(err.message || 'Unable to update order.', 'error');
      return { ok: false, error: err.message };
    }
  };

  return (
    <div className="space-y-4">
      {toast && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-lg border text-sm ${
            toast.tone === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-[#E8EFE9] border-[#315C49]/30 text-[#24332B]'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {mode === 'catalogue' ? (
        <FounderSellerCataloguePanel
          products={products}
          defaultDomain={currentUser?.details?.businessDomain || ''}
          businessName={currentUser?.details?.businessName || currentUser?.fullName || ''}
          onAddProduct={handleAddProduct}
          onUpdateProduct={handleUpdateProduct}
          onRemoveProduct={handleRemoveProduct}
        />
      ) : (
        <FounderIncomingOrdersPanel
          orders={orders}
          payments={payments}
          enquiries={enquiries}
          onUpdateOrderStatus={handleUpdateOrderStatus}
        />
      )}
    </div>
  );
}
