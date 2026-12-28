import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CreditCard,
  ExternalLink,
  Package,
  Plus,
  Search,
  Send,
  Trash2,
  Truck,
} from 'lucide-react';
import { DISTRICT_OPTIONS } from './data.js';
import {
  formatCurrency,
  formatShortDate,
} from './storage.js';
import {
  ConfirmModal,
  EmptyState,
  PaymentSummaryPanel,
  SectionHeader,
  StatusBadge,
} from './components.jsx';
import { DemoPaymentModal } from './MentorshipBookingModals.jsx';
import {
  FounderIncomingOrdersPanel,
  PAYMENT_TERMS_OPTIONS,
} from './FounderSellerWorkspace.jsx';

const ORDER_STEPS = ['submitted', 'accepted', 'processing', 'dispatched', 'delivered'];

function OrderProgress({ status, fulfilmentStatus }) {
  const effective = fulfilmentStatus || status;
  if (effective === 'rejected') {
    return (
      <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded px-2.5 py-1 inline-block">
        Order rejected by founder — no stock deducted.
      </div>
    );
  }
  if (effective === 'cancelled') {
    return (
      <div className="text-xs text-stone-700 bg-stone-100 border border-stone-200 rounded px-2.5 py-1 inline-block">
        Order cancelled — stock released &amp; any paid amount refunded.
      </div>
    );
  }
  if (effective === 'draft') {
    return (
      <div className="text-xs text-stone-700 bg-stone-100 border border-stone-200 rounded px-2.5 py-1 inline-block">
        Saved Draft — submit to send to Founder Seller.
      </div>
    );
  }
  const activeIdx = Math.max(0, ORDER_STEPS.indexOf(effective));
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {ORDER_STEPS.map((step, idx) => {
        const done = idx <= activeIdx;
        return (
          <React.Fragment key={step}>
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize border ${
                done
                  ? 'bg-[#315C49] text-white border-[#315C49]'
                  : 'bg-[#F7F8F5] text-[#24332B]/50 border-[#789783]/25'
              }`}
            >
              {step}
            </span>
            {idx < ORDER_STEPS.length - 1 && (
              <span
                className={`w-4 h-px ${
                  idx < activeIdx ? 'bg-[#315C49]' : 'bg-[#789783]/30'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

export default function DistributorOrders({
  view = 'orders',
  distributors = [],
  founderSellers = [],
  sellerProducts = [],
  orders = [],
  enquiries = [],
  payments = [],
  paymentConfig = null,
  activeRole,
  activeDistributorId,
  currentIdentity,
  onCreateOrder,
  onUpdateOrderStatus,
  onUpdateEnquiryStatus,
  onCreatePaymentOrder,
  onVerifyPayment,
}) {
  if (activeRole === 'founder') {
    if (view === 'history') {
      return (
        <OrderHistoryView
          orders={orders}
          payments={payments}
          activeRole={activeRole}
          activeDistributorId={activeDistributorId}
          currentIdentity={currentIdentity}
        />
      );
    }
    return (
      <div className="space-y-4">
        <div className="flex justify-end gap-2">
          <Link
            to="/founder-hub/catalogue"
            className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#789783]/40 bg-white text-[#24332B] hover:bg-[#E8EFE9]"
          >
            Manage Seller Catalogue
          </Link>
        </div>
        <FounderIncomingOrdersPanel
          orders={orders}
          payments={payments}
          enquiries={enquiries}
          onUpdateOrderStatus={onUpdateOrderStatus}
        />
      </div>
    );
  }

  if (activeRole === 'distributor' && !activeDistributorId) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="No distributor profile linked to this account"
        description="Your authenticated distributor user needs a distributor profile before placing wholesale orders."
      />
    );
  }

  if (view === 'history') {
    return (
      <OrderHistoryView
        orders={orders}
        payments={payments}
        activeRole={activeRole}
        activeDistributorId={activeDistributorId}
        currentIdentity={currentIdentity}
      />
    );
  }

  return (
    <DistributorBuyerOrdersView
      distributors={distributors}
      founderSellers={founderSellers}
      sellerProducts={sellerProducts}
      orders={orders}
      enquiries={enquiries}
      payments={payments}
      paymentConfig={paymentConfig}
      activeRole={activeRole}
      activeDistributorId={activeDistributorId}
      currentIdentity={currentIdentity}
      onCreateOrder={onCreateOrder}
      onUpdateOrderStatus={onUpdateOrderStatus}
      onUpdateEnquiryStatus={onUpdateEnquiryStatus}
      onCreatePaymentOrder={onCreatePaymentOrder}
      onVerifyPayment={onVerifyPayment}
    />
  );
}

function DistributorBuyerOrdersView({
  distributors = [],
  founderSellers = [],
  sellerProducts = [],
  orders = [],
  enquiries = [],
  payments = [],
  paymentConfig = null,
  activeRole,
  activeDistributorId,
  currentIdentity,
  onCreateOrder,
  onUpdateOrderStatus,
  onUpdateEnquiryStatus,
  onCreatePaymentOrder,
  onVerifyPayment,
}) {
  const [searchParams] = useSearchParams();
  const activeDistProfile = distributors.find((d) => d.id === activeDistributorId);

  const sellersWithProducts = useMemo(() => {
    const withProd = founderSellers.filter((f) => (f.products || []).length > 0);
    return withProd.length ? withProd : founderSellers;
  }, [founderSellers]);

  const paramFounderId = searchParams.get('founderId') || '';
  const paramProductId = searchParams.get('productId') || '';

  const [founderId, setFounderId] = useState(paramFounderId || sellersWithProducts[0]?.id || '');
  const [deliveryDistrict, setDeliveryDistrict] = useState(
    activeDistProfile?.serviceLocations?.[0] || DISTRICT_OPTIONS[0]
  );
  const [paymentTerms, setPaymentTerms] = useState(PAYMENT_TERMS_OPTIONS[0]);
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [draftItems, setDraftItems] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedQty, setSelectedQty] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [checkoutOrder, setCheckoutOrder] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    if (paramFounderId && founderSellers.some((f) => f.id === paramFounderId)) {
      setFounderId(paramFounderId);
    } else if (!founderId && sellersWithProducts[0]?.id) {
      setFounderId(sellersWithProducts[0].id);
    }
  }, [paramFounderId, founderSellers, sellersWithProducts, founderId]);

  useEffect(() => {
    if (activeDistProfile?.serviceLocations?.[0]) {
      setDeliveryDistrict(activeDistProfile.serviceLocations[0]);
    }
  }, [activeDistProfile?.id]);

  const selectedFounder = founderSellers.find((f) => f.id === founderId) || sellersWithProducts[0];

  const availableProducts = useMemo(() => {
    return sellerProducts.filter(
      (p) => p.founderId === (selectedFounder?.id || founderId) && p.isAvailable !== false
    );
  }, [sellerProducts, selectedFounder?.id, founderId]);

  useEffect(() => {
    if (availableProducts.length === 0) {
      setSelectedProductId('');
      setSelectedQty('');
      return;
    }
    const preset = availableProducts.find((p) => p.id === paramProductId);
    const chosen = preset || availableProducts[0];
    setSelectedProductId(chosen.id);
    setSelectedQty(String(chosen.moq));
    if (chosen.paymentTerms) setPaymentTerms(chosen.paymentTerms);

    if (preset && founderId === paramFounderId && draftItems.length === 0) {
      setDraftItems([
        {
          productId: preset.id,
          sku: preset.sku,
          name: preset.name,
          unitPrice: preset.wholesalePrice ?? preset.unitPrice,
          moq: preset.moq,
          stockAvailable: preset.stockAvailable,
          unitLabel: preset.unitLabel,
          quantity: preset.moq,
        },
      ]);
    }
  }, [selectedFounder?.id, availableProducts.length]);

  const districtChoices = useMemo(() => {
    const set = new Set([
      ...(activeDistProfile?.serviceLocations || []),
      ...DISTRICT_OPTIONS,
    ]);
    return Array.from(set);
  }, [activeDistProfile]);

  const handleAddItem = () => {
    const prod = availableProducts.find((p) => p.id === selectedProductId);
    const qty = Number(selectedQty);
    if (!prod) {
      setError('Choose a founder product to add.');
      return;
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      setError('Quantity must be a positive whole number.');
      return;
    }
    if (qty < (prod.moq || 1)) {
      setError(`Minimum order quantity for ${prod.name} is ${prod.moq} ${prod.unitLabel}.`);
      return;
    }
    const existing = draftItems.find((i) => i.productId === prod.id);
    const nextQty = (existing?.quantity || 0) + qty;
    if (nextQty > (prod.stockAvailable || 0)) {
      setError(
        `Insufficient stock for ${prod.name}: available ${prod.stockAvailable} ${prod.unitLabel}.`
      );
      return;
    }

    setError('');
    setDraftItems((prev) => {
      if (existing) {
        return prev.map((i) =>
          i.productId === prod.id ? { ...i, quantity: nextQty } : i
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
          quantity: qty,
        },
      ];
    });
  };

  const handleRemoveItem = (productId) => {
    setDraftItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const draftTotal = draftItems.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );

  const handleSubmitOrder = async (saveAsDraft = false) => {
    if (!selectedFounder) {
      setError('Select a Founder seller first.');
      return;
    }
    if (draftItems.length === 0) {
      setError('Add at least one founder product item before placing an order.');
      return;
    }
    if (!deliveryDistrict) {
      setError('Choose a delivery district.');
      return;
    }
    setSubmitting(true);
    setError('');
    const result = await onCreateOrder({
      founderId: selectedFounder.id,
      deliveryDistrict,
      deliveryInstructions: deliveryInstructions.trim(),
      paymentTerms,
      items: draftItems,
      totalAmount: draftTotal,
      saveAsDraft,
      idempotencyKey: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    });
    setSubmitting(false);
    if (result?.ok) {
      setDraftItems([]);
      setDeliveryInstructions('');
    } else if (result?.error) {
      setError(result.error);
    }
  };

  // Buyer-scoped orders
  const privateOrders = useMemo(() => {
    if (activeRole === 'admin') return orders;
    return orders.filter(
      (o) =>
        o.distributorId === activeDistributorId ||
        o.distributorUserId === currentIdentity?.id
    );
  }, [orders, activeRole, activeDistributorId, currentIdentity?.id]);

  const filteredOrders = useMemo(() => {
    return privateOrders
      .filter((o) => {
        if (statusFilter === 'all') return true;
        return o.fulfilmentStatus === statusFilter || o.status === statusFilter;
      })
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [privateOrders, statusFilter]);

  const scopedEnquiries = useMemo(() => {
    if (activeRole === 'admin') return enquiries;
    return enquiries.filter((e) => e.distributorId === activeDistributorId);
  }, [enquiries, activeRole, activeDistributorId]);

  const completedCount = privateOrders.filter(
    (o) => o.fulfilmentStatus === 'delivered' || o.status === 'delivered'
  ).length;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Distributor Purchase Orders & Tracking"
        subtitle={`Buy wholesale stock directly from Founder Sellers for ${activeDistProfile?.companyName || currentIdentity?.name || 'your distribution business'}.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/distributor/founders"
              className="px-3.5 py-2 text-sm font-medium rounded-md border border-[#789783]/40 bg-white text-[#24332B] hover:bg-[#E8EFE9]"
            >
              Discover Founders
            </Link>
            <Link
              to="/distributor/order-history"
              className="px-3.5 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
            >
              Order History ({completedCount} delivered)
            </Link>
          </div>
        }
      />

      {/* Place New Order to Founder Seller */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-[#789783]/25 rounded-lg p-5 space-y-4 min-w-0">
          <h2 className="text-sm font-semibold text-[#24332B]">
            Purchase Order from Founder Seller
          </h2>
          {error && (
            <div
              role="alert"
              className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-md px-3 py-2"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <label className="block text-xs font-medium text-[#24332B]/80">
              Founder Seller Business
              <select
                value={selectedFounder?.id || ''}
                onChange={(e) => {
                  setFounderId(e.target.value);
                  setDraftItems([]);
                  setError('');
                }}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              >
                {founderSellers.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.businessName} ({f.productCount || 0} products)
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#24332B]/80">
              Delivery District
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
              Agreed Payment Terms
              <select
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              >
                {PAYMENT_TERMS_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="bg-[#F7F8F5] border border-[#789783]/25 rounded-md p-3.5 space-y-3">
            <div className="text-xs font-semibold text-[#24332B]">
              Select Founder&apos;s Wholesale Product
            </div>
            {availableProducts.length === 0 ? (
              <p className="text-xs text-[#24332B]/65">
                This founder has not published available products yet. Pick another founder or browse all products in{' '}
                <Link to="/distributor/founders" className="text-[#315C49] underline font-medium">
                  Discover Founders
                </Link>.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <select
                  value={selectedProductId}
                  onChange={(e) => {
                    setSelectedProductId(e.target.value);
                    const prod = availableProducts.find((p) => p.id === e.target.value);
                    if (prod) {
                      setSelectedQty(String(prod.moq));
                      if (prod.paymentTerms) setPaymentTerms(prod.paymentTerms);
                    }
                  }}
                  aria-label="Select founder product"
                  className="sm:col-span-7 px-2.5 py-2 text-sm bg-white border border-[#789783]/35 rounded-md"
                >
                  {availableProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatCurrency(p.wholesalePrice)} (MOQ {p.moq}, Stock {p.stockAvailable})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={selectedQty}
                  onChange={(e) => setSelectedQty(e.target.value)}
                  placeholder="Qty"
                  aria-label="Order quantity"
                  className="sm:col-span-2 px-2.5 py-2 text-sm bg-white border border-[#789783]/35 rounded-md"
                />
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="sm:col-span-3 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add to Order
                </button>
              </div>
            )}

            {draftItems.length > 0 && (
              <div className="border-t border-[#789783]/20 pt-2.5 space-y-1.5">
                {draftItems.map((item) => (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between gap-2 text-xs bg-white border border-[#789783]/20 rounded px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#24332B] truncate">
                        {item.name}
                      </div>
                      <div className="text-[#24332B]/60">
                        {item.quantity} {item.unitLabel} × {formatCurrency(item.unitPrice)} (MOQ {item.moq})
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-semibold text-[#24332B]">
                        {formatCurrency(item.quantity * item.unitPrice)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.productId)}
                        className="text-rose-700 hover:bg-rose-50 p-1 rounded cursor-pointer"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <label className="block text-xs font-medium text-[#24332B]/80">
            Delivery Instructions (optional)
            <textarea
              rows="2"
              value={deliveryInstructions}
              onChange={(e) => setDeliveryInstructions(e.target.value)}
              placeholder="Receiving bay hours, vehicle size limit, invoicing instructions..."
              className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
            />
          </label>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmitOrder(true)}
              className="px-4 py-2 text-sm font-medium rounded-md border border-[#789783]/40 text-[#24332B] hover:bg-[#E8EFE9] cursor-pointer"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmitOrder(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Submitting...' : 'Submit Order to Founder'}
            </button>
          </div>
        </div>

        <PaymentSummaryPanel
          title="Order Payment Summary"
          referenceLabel="Seller"
          referenceId={selectedFounder?.businessName || '—'}
          gatewayConfig={paymentConfig}
          lineItems={draftItems.map((i) => ({
            label: `${i.name} (×${i.quantity})`,
            amount: i.quantity * i.unitPrice,
          }))}
          totalAmount={draftTotal}
          paymentStatus="awaiting_backend"
        />
      </div>

      {/* My Orders & Tracking */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#24332B]">
            My Orders &amp; Order Tracking ({filteredOrders.length})
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'All' },
              { id: 'draft', label: 'Drafts' },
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

        {filteredOrders.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No orders match this filter"
            description="Submit a wholesale purchase order to a Founder Seller above or switch filter tabs."
          />
        ) : (
          <div className="space-y-3">
            {filteredOrders.map((order) => {
              const fStatus = order.fulfilmentStatus || order.status;
              const canSubmitDraft = fStatus === 'draft';
              const canPayDemo =
                !['draft', 'submitted', 'pending', 'rejected', 'cancelled'].includes(fStatus) &&
                order.paymentStatus !== 'paid' &&
                order.paymentStatus !== 'refunded';
              const canCancel = ['draft', 'submitted', 'pending', 'accepted'].includes(fStatus);

              return (
                <div
                  key={order.id}
                  className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#315C49]">
                          {order.orderId || order.id}
                        </span>
                        <span className="text-sm font-semibold text-[#24332B]">
                          Seller: {order.founderBusiness} ({order.founderName})
                        </span>
                        <StatusBadge status={fStatus} />
                        <StatusBadge
                          status={order.paymentStatus || 'pending'}
                          label={
                            order.paymentStatus === 'paid'
                              ? 'Paid (Demo)'
                              : order.paymentStatus === 'failed'
                              ? 'Payment Failed'
                              : order.paymentRequiredBeforeDispatch
                              ? 'Awaiting Payment'
                              : 'Pay Per Terms'
                          }
                        />
                      </div>
                      <p className="text-xs text-[#24332B]/70">
                        Delivery: <strong>{order.deliveryDistrict}</strong> · Placed{' '}
                        {formatShortDate(order.createdAt)} · Terms:{' '}
                        <strong>{order.paymentTerms}</strong>
                      </p>
                      {order.paymentTransactionId && (
                        <p className="text-[11px] font-mono text-[#315C49]">
                          Demo Transaction ID: {order.paymentTransactionId}
                        </p>
                      )}
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <div className="text-base font-semibold text-[#24332B]">
                        {formatCurrency(order.totalAmount)}
                      </div>
                      <div className="text-[11px] text-[#789783]">
                        {order.items?.length || 0} item(s)
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#F7F8F5] border border-[#789783]/20 rounded-md p-3 text-xs space-y-1">
                    {(order.items || []).map((item, i) => (
                      <div
                        key={`${item.productId}-${i}`}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="text-[#24332B]">
                          {item.name} — {item.quantity} {item.unitLabel}
                        </span>
                        <span className="font-medium text-[#24332B] shrink-0">
                          {formatCurrency(item.quantity * item.unitPrice)}
                        </span>
                      </div>
                    ))}
                    {order.deliveryInstructions && (
                      <p className="pt-1.5 border-t border-[#789783]/15 text-[#24332B]/70">
                        Delivery Notes: {order.deliveryInstructions}
                      </p>
                    )}
                    {order.rejectionReason && (
                      <p className="pt-1.5 border-t border-rose-200 text-rose-800">
                        Rejection Reason: {order.rejectionReason}
                      </p>
                    )}
                    {order.trackingNumber && (
                      <div className="pt-1.5 border-t border-[#789783]/15 flex flex-wrap items-center gap-3 text-[#315C49]">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Truck className="w-3.5 h-3.5" />
                          Carrier: {order.carrierName}
                        </span>
                        <span className="font-mono">
                          Tracking ID: {order.trackingNumber}
                        </span>
                        {order.trackingUrl && (
                          <a
                            href={order.trackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 underline"
                          >
                            Track Shipment <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    )}
                    {Array.isArray(order.history) && order.history.length > 0 && (
                      <div className="pt-1.5 border-t border-[#789783]/15 space-y-0.5 text-[11px] text-[#24332B]/70">
                        {order.history.map((h, i) => (
                          <div key={i}>
                            <span className="font-medium capitalize">
                              {h.status.replace(/_/g, ' ')}
                            </span>{' '}
                            ({h.by}): {h.note}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <OrderProgress status={order.status} fulfilmentStatus={fStatus} />

                    <div className="flex flex-wrap items-center gap-2">
                      {canSubmitDraft && (
                        <button
                          type="button"
                          onClick={() => onUpdateOrderStatus(order.id, 'submitted')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Submit Draft Order
                        </button>
                      )}
                      {canPayDemo && (
                        <button
                          type="button"
                          onClick={() => setCheckoutOrder(order)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          {order.paymentStatus === 'failed'
                            ? `Retry Demo Payment (${formatCurrency(order.totalAmount)})`
                            : `Pay Now (${formatCurrency(order.totalAmount)})`}
                        </button>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({
                              order,
                              nextStatus: 'cancelled',
                              title:
                                order.paymentStatus === 'paid'
                                  ? 'Cancel & refund order?'
                                  : 'Cancel order?',
                              message:
                                order.paymentStatus === 'paid'
                                  ? `Cancel ${order.orderId}? Seller stock will be released and ${formatCurrency(order.totalAmount)} will be refunded.`
                                  : `Cancel ${order.orderId}?`,
                              confirmLabel:
                                order.paymentStatus === 'paid'
                                  ? 'Cancel & Process Refund'
                                  : 'Cancel Order',
                            })
                          }
                          className="px-3 py-1.5 text-xs font-medium rounded-md border border-rose-200 text-rose-800 hover:bg-rose-50 cursor-pointer"
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Distributor Payment History Ledger */}
      {payments.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-[#24332B]">
            Payment History ({payments.length})
          </h2>
          <div className="bg-white border border-[#789783]/25 rounded-lg overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[660px]">
              <thead className="bg-[#F7F8F5] uppercase tracking-wide text-[#24332B]/65 border-b border-[#789783]/20">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Transaction / Order ID</th>
                  <th className="px-4 py-2.5 font-medium">Recipient</th>
                  <th className="px-4 py-2.5 font-medium">Purpose</th>
                  <th className="px-4 py-2.5 font-medium">Amount</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#789783]/15">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-mono text-[#24332B]">
                      <div>{p.transactionId || p.gatewayOrderId}</div>
                      <div className="text-[11px] text-[#789783]">{p.gatewayOrderId}</div>
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#24332B]">
                      {p.recipientName || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-[#24332B]/80 max-w-[240px] truncate">
                      {p.paymentPurpose || 'Wholesale order payment'}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#24332B]">
                      {formatCurrency(p.amountInr)}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={p.status} />
                      {p.isDemo && (
                        <span className="ml-1.5 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100 text-amber-900">
                          DEMO PAYMENT
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-[#24332B]/70">
                      {formatShortDate(p.verifiedAt || p.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Preserved Partnership Enquiries from Founders */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[#24332B]">
          Incoming Distribution Enquiries ({scopedEnquiries.length})
        </h2>
        {scopedEnquiries.length === 0 ? (
          <div className="bg-white border border-[#789783]/25 rounded-lg p-5 text-xs text-[#24332B]/65">
            No incoming founder partnership enquiries yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {scopedEnquiries.map((enq) => (
              <div
                key={enq.id}
                className="bg-white border border-[#789783]/25 rounded-lg p-4 space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#24332B] text-sm">
                      {enq.subject}
                    </div>
                    <div className="text-[#24332B]/70 mt-0.5">
                      From: {enq.senderName}
                      {enq.senderBusiness ? ` (${enq.senderBusiness})` : ''}
                    </div>
                  </div>
                  <StatusBadge
                    status={enq.status === 'responded' ? 'confirmed' : enq.status}
                    label={enq.status}
                  />
                </div>
                <p className="text-[#24332B]/80">{enq.message}</p>
                {activeRole === 'distributor' &&
                  ['open', 'responded'].includes(enq.status) &&
                  onUpdateEnquiryStatus && (
                    <div className="flex flex-wrap gap-2 pt-1.5">
                      {enq.status === 'open' && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateEnquiryStatus(
                              enq.id,
                              'responded',
                              'Distributor acknowledged enquiry.'
                            )
                          }
                          className="px-2.5 py-1 rounded border border-[#315C49]/40 text-[#315C49] font-medium hover:bg-[#E8EFE9]"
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
                            'Distribution connection accepted.'
                          )
                        }
                        className="px-2.5 py-1 rounded bg-[#315C49] text-white font-medium hover:bg-[#274b3b]"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEnquiryStatus(
                            enq.id,
                            'rejected',
                            'Distribution enquiry declined.'
                          )
                        }
                        className="px-2.5 py-1 rounded border border-rose-200 text-rose-800 font-medium hover:bg-rose-50"
                      >
                        Reject
                      </button>
                    </div>
                  )}
              </div>
            ))}
          </div>
        )}
      </section>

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
            onUpdateOrderStatus(action.order.id, action.nextStatus);
          }
        }}
      />

      <DemoPaymentModal
        open={Boolean(checkoutOrder)}
        entityType="distributor_order"
        order={checkoutOrder}
        onClose={() => setCheckoutOrder(null)}
        onCreateOrder={onCreatePaymentOrder}
        onVerifyPayment={onVerifyPayment}
      />
    </div>
  );
}

function OrderHistoryView({
  orders,
  payments = [],
  activeRole,
  activeDistributorId,
  currentIdentity,
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedId, setExpandedId] = useState(null);

  const history = useMemo(() => {
    const q = query.trim().toLowerCase();
    const scoped =
      activeRole === 'distributor'
        ? orders.filter(
            (o) =>
              o.distributorId === activeDistributorId ||
              o.distributorUserId === currentIdentity?.id
          )
        : orders.filter((o) => o.founderId === currentIdentity?.id);

    return scoped
      .filter(
        (o) =>
          statusFilter === 'all' ||
          o.fulfilmentStatus === statusFilter ||
          o.status === statusFilter
      )
      .filter(
        (o) =>
          !q ||
          (o.orderId || o.id).toLowerCase().includes(q) ||
          (o.distributorName || '').toLowerCase().includes(q) ||
          (o.founderBusiness || '').toLowerCase().includes(q)
      )
      .sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
  }, [orders, activeRole, activeDistributorId, currentIdentity?.id, query, statusFilter]);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Order & Payment History"
        subtitle="Complete order log showing separate payment and fulfilment statuses."
        actions={
          <Link
            to="/distributor/orders"
            className="px-3.5 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
          >
            Back to Orders
          </Link>
        }
      />

      <div className="bg-white border border-[#789783]/25 rounded-lg p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#789783] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search order history"
            placeholder="Search by order ID, distributor, or founder seller..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter order history by status"
          className="px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="submitted">Submitted</option>
          <option value="accepted">Accepted</option>
          <option value="processing">Processing</option>
          <option value="dispatched">Dispatched</option>
          <option value="delivered">Delivered</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {history.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No matching orders"
          description="No orders in your account match the current search and status filter."
        />
      ) : (
        <div className="bg-white border border-[#789783]/25 rounded-lg overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[760px]">
            <thead className="bg-[#F7F8F5] text-xs uppercase tracking-wide text-[#24332B]/65 border-b border-[#789783]/20">
              <tr>
                <th className="px-4 py-3 font-medium">Order ID</th>
                <th className="px-4 py-3 font-medium">Counterparty</th>
                <th className="px-4 py-3 font-medium">District</th>
                <th className="px-4 py-3 font-medium">Value</th>
                <th className="px-4 py-3 font-medium">Fulfilment</th>
                <th className="px-4 py-3 font-medium">Payment</th>
                <th className="px-4 py-3 font-medium text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#789783]/15">
              {history.map((order) => {
                const isOpen = expandedId === order.id;
                const fStatus = order.fulfilmentStatus || order.status;
                return (
                  <React.Fragment key={order.id}>
                    <tr className="hover:bg-[#F7F8F5]/50">
                      <td className="px-4 py-3 font-mono text-xs text-[#315C49] font-medium">
                        {order.orderId || order.id}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#24332B]">
                          {activeRole === 'distributor'
                            ? order.founderBusiness
                            : order.distributorName}
                        </div>
                        <div className="text-xs text-[#24332B]/60">
                          {order.paymentTerms}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#24332B]/80">
                        {order.deliveryDistrict}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#24332B]">
                        {formatCurrency(order.totalAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={fStatus} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={order.paymentStatus || 'pending'} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setExpandedId(isOpen ? null : order.id)}
                          aria-expanded={isOpen}
                          className="text-xs font-medium text-[#315C49] hover:underline cursor-pointer"
                        >
                          {isOpen ? 'Hide' : 'Items'}
                        </button>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-[#F7F8F5]/70">
                        <td colSpan="7" className="px-6 py-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            <div className="space-y-1">
                              <div className="font-semibold text-[#24332B]">Line Items</div>
                              {(order.items || []).map((item, i) => (
                                <div
                                  key={`${item.productId}-${i}`}
                                  className="flex justify-between gap-2 text-[#24332B]/80"
                                >
                                  <span>
                                    {item.name} ({item.sku}) × {item.quantity}
                                  </span>
                                  <span>
                                    {formatCurrency(item.quantity * item.unitPrice)}
                                  </span>
                                </div>
                              ))}
                            </div>
                            <div className="space-y-1 text-[#24332B]/75">
                              <div className="font-semibold text-[#24332B]">
                                Tracking &amp; Payment
                              </div>
                              <div>
                                Payment Transaction ID:{' '}
                                <span className="font-mono">
                                  {order.paymentTransactionId || 'Not paid yet'}
                                </span>
                              </div>
                              {order.trackingNumber && (
                                <div>
                                  Tracking: {order.carrierName} ·{' '}
                                  <span className="font-mono">{order.trackingNumber}</span>
                                </div>
                              )}
                              <div>Updated: {formatShortDate(order.updatedAt)}</div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {payments.length > 0 && (
        <div className="bg-white border border-[#789783]/25 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#24332B]">
            Complete Payment History ({payments.length})
          </h2>
          <div className="divide-y divide-[#789783]/15 text-xs">
            {payments.map((p) => (
              <div key={p.id} className="py-2 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold text-[#315C49]">
                    {p.transactionId || p.gatewayOrderId}
                  </span>{' '}
                  · {p.paymentPurpose}
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{formatCurrency(p.amountInr)}</span>
                  <StatusBadge status={p.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
