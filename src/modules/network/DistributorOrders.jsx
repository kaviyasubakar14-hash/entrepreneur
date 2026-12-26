import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Package,
  Plus,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { DISTRICT_OPTIONS } from './data.js';
import {
  ORDER_SYNC_EVENT,
  canTransitionOrder,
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

const ORDER_STEPS = ['pending', 'accepted', 'dispatched', 'delivered'];

function OrderProgress({ status }) {
  if (status === 'rejected') {
    return (
      <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded px-2.5 py-1 inline-block">
        Order rejected — no stock deducted.
      </div>
    );
  }
  if (status === 'cancelled') {
    return (
      <div className="text-xs text-stone-700 bg-stone-100 border border-stone-200 rounded px-2.5 py-1 inline-block">
        Order cancelled — reserved stock released via sync event.
      </div>
    );
  }
  const activeIdx = ORDER_STEPS.indexOf(status);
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
  distributors,
  products,
  orders,
  activeRole,
  activeDistributorId,
  currentIdentity,
  onCreateOrder,
  onUpdateOrderStatus,
}) {
  if (activeRole === 'distributor' && !activeDistributorId) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="No distributor profile linked to this account"
        description="Your authenticated distributor user needs a distributorProfileId mapped by Udhyora Admin before accessing assigned orders."
      />
    );
  }

  if (view === 'history') {
    return (
      <OrderHistoryView
        orders={orders}
        activeRole={activeRole}
        activeDistributorId={activeDistributorId}
        currentIdentity={currentIdentity}
      />
    );
  }

  return (
    <ActiveOrdersView
      distributors={distributors}
      products={products}
      orders={orders}
      activeRole={activeRole}
      activeDistributorId={activeDistributorId}
      currentIdentity={currentIdentity}
      onCreateOrder={onCreateOrder}
      onUpdateOrderStatus={onUpdateOrderStatus}
    />
  );
}

function ActiveOrdersView({
  distributors,
  products,
  orders,
  activeRole,
  activeDistributorId,
  currentIdentity,
  onCreateOrder,
  onUpdateOrderStatus,
}) {
  const [searchParams] = useSearchParams();
  const approvedDistributors = useMemo(
    () => distributors.filter((d) => d.verificationStatus === 'approved'),
    [distributors]
  );

  const paramDistId = searchParams.get('distributorId') || '';
  const initialDistId = approvedDistributors.some((d) => d.id === paramDistId)
    ? paramDistId
    : approvedDistributors[0]?.id || '';
  const initialProductId = searchParams.get('productId') || '';

  const [distributorId, setDistributorId] = useState(initialDistId);
  const [deliveryDistrict, setDeliveryDistrict] = useState('Coimbatore');
  const [notes, setNotes] = useState('');
  const [draftItems, setDraftItems] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedQty, setSelectedQty] = useState('');
  const [error, setError] = useState('');
  const [pendingAction, setPendingAction] = useState(null);

  const selectedDistributor = approvedDistributors.find(
    (d) => d.id === distributorId
  );
  const availableProducts = useMemo(() => {
    const matched = products.filter((p) =>
      p.distributorIds.includes(distributorId)
    );
    return matched.length ? matched : products;
  }, [products, distributorId]);

  useEffect(() => {
    if (availableProducts.length === 0) return;
    const preset = availableProducts.find((p) => p.id === initialProductId);
    const chosen = preset || availableProducts[0];
    setSelectedProductId(chosen.id);
    setSelectedQty(String(chosen.moq));

    if (preset && distributorId === paramDistId && draftItems.length === 0) {
      setDraftItems([
        {
          productId: preset.id,
          sku: preset.sku,
          name: preset.name,
          unitPrice: preset.unitPrice,
          unitLabel: preset.unitLabel,
          quantity: preset.moq,
        },
      ]);
    }
  }, [distributorId]);

  const handleAddItem = () => {
    const prod = availableProducts.find((p) => p.id === selectedProductId);
    const qty = Number(selectedQty);
    if (!prod) {
      setError('Choose a product to add.');
      return;
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      setError('Quantity must be a positive whole number.');
      return;
    }
    setError('');
    setDraftItems((prev) => {
      const existing = prev.find((i) => i.productId === prod.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === prod.id ? { ...i, quantity: i.quantity + qty } : i
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          sku: prod.sku,
          name: prod.name,
          unitPrice: prod.unitPrice,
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

  const handleSubmitOrder = (e) => {
    e.preventDefault();
    if (!selectedDistributor || selectedDistributor.verificationStatus !== 'approved') {
      setError('Select a verified distributor.');
      return;
    }
    if (!currentIdentity?.id) {
      setError('Authenticated founder identity is required to submit an order.');
      return;
    }
    if (draftItems.length === 0) {
      setError('Add at least one product item before submitting an order.');
      return;
    }
    if (!deliveryDistrict) {
      setError('Choose a delivery district.');
      return;
    }
    setError('');
    const result = onCreateOrder({
      distributorId: selectedDistributor.id,
      deliveryDistrict,
      notes: notes.trim(),
      items: draftItems,
      totalAmount: draftTotal,
    });
    if (result?.ok) {
      setDraftItems([]);
      setNotes('');
    } else if (result?.error) {
      setError(result.error);
    }
  };

  // Strict identity-based privacy filtering.
  const privateOrders = useMemo(() => {
    if (activeRole === 'distributor') {
      return orders.filter((o) => o.distributorId === activeDistributorId);
    }
    return orders.filter((o) => o.founderId === currentIdentity?.id);
  }, [orders, activeRole, activeDistributorId, currentIdentity?.id]);

  const scopedOrders = useMemo(() => {
    return privateOrders
      .filter(
        (o) =>
          o.status !== 'delivered' &&
          o.status !== 'rejected' &&
          o.status !== 'cancelled'
      )
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [privateOrders]);

  const completedCount = privateOrders.filter(
    (o) => o.status === 'delivered'
  ).length;

  return (
    <div className="space-y-5">
      <SectionHeader
        title={
          activeRole === 'distributor'
            ? 'Distributor Orders Dashboard'
            : 'My Order Requests'
        }
        subtitle={
          activeRole === 'distributor'
            ? 'Only orders assigned to your distributor profile are shown. Inventory sync events emit once per accepted/released order.'
            : `Showing private orders for ${currentIdentity?.name || 'your account'} (${currentIdentity?.business || 'Founder'}).`
        }
        actions={
          <Link
            to="/distributor/order-history"
            className="px-3.5 py-2 text-sm font-medium rounded-md border border-[#789783]/40 bg-white text-[#24332B] hover:bg-[#E8EFE9]"
          >
            Order History ({completedCount} completed)
          </Link>
        }
      />

      {activeRole === 'distributor' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            {
              label: 'Incoming Pending',
              value: scopedOrders.filter((o) => o.status === 'pending').length,
            },
            {
              label: 'Accepted / Packing',
              value: scopedOrders.filter((o) => o.status === 'accepted').length,
            },
            {
              label: 'In Transit',
              value: scopedOrders.filter((o) => o.status === 'dispatched').length,
            },
            { label: 'Completed Orders', value: completedCount },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white border border-[#789783]/25 rounded-lg p-4"
            >
              <div className="text-xs text-[#24332B]/65">{stat.label}</div>
              <div className="text-xl font-semibold text-[#24332B] mt-1">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeRole !== 'distributor' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleSubmitOrder}
            className="lg:col-span-2 bg-white border border-[#789783]/25 rounded-lg p-5 space-y-4 min-w-0"
          >
            <h2 className="text-sm font-semibold text-[#24332B]">
              Create Order Request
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
                Verified Distributor
                <select
                  value={distributorId}
                  onChange={(e) => {
                    setDistributorId(e.target.value);
                    setDraftItems([]);
                  }}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
                >
                  {approvedDistributors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.companyName}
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
                  {DISTRICT_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="bg-[#F7F8F5] border border-[#789783]/25 rounded-md p-3.5 space-y-3">
              <div className="text-xs font-semibold text-[#24332B]">
                Add Order Items
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <select
                  value={selectedProductId}
                  onChange={(e) => {
                    setSelectedProductId(e.target.value);
                    const prod = availableProducts.find(
                      (p) => p.id === e.target.value
                    );
                    if (prod) setSelectedQty(String(prod.moq));
                  }}
                  aria-label="Select product"
                  className="sm:col-span-7 px-2.5 py-2 text-sm bg-white border border-[#789783]/35 rounded-md"
                >
                  {availableProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatCurrency(p.unitPrice)} (MOQ {p.moq})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={selectedQty}
                  onChange={(e) => setSelectedQty(e.target.value)}
                  placeholder="Qty"
                  aria-label="Quantity"
                  className="sm:col-span-2 px-2.5 py-2 text-sm bg-white border border-[#789783]/35 rounded-md"
                />
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="sm:col-span-3 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add Item
                </button>
              </div>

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
                          {item.quantity} {item.unitLabel} ×{' '}
                          {formatCurrency(item.unitPrice)}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-semibold text-[#24332B]">
                          {formatCurrency(item.quantity * item.unitPrice)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.productId)}
                          className="text-rose-700 hover:bg-rose-50 p-1 rounded"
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
              Dispatch / Packaging Notes (optional)
              <textarea
                rows="2"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any delivery timing, palletization, or invoicing notes."
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
              >
                Submit Order Request
              </button>
            </div>
          </form>

          <PaymentSummaryPanel
            title="Order Payment Summary"
            referenceLabel="Distributor"
            referenceId={selectedDistributor?.companyName || '—'}
            lineItems={draftItems.map((i) => ({
              label: `${i.name} (×${i.quantity})`,
              amount: i.quantity * i.unitPrice,
            }))}
            totalAmount={draftTotal}
            paymentStatus="awaiting_backend"
          />
        </div>
      )}

      {/* Active orders list */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#24332B]">
            Active Orders &amp; Tracking ({scopedOrders.length})
          </h2>
          <span className="text-xs text-[#789783]">
            Sync event: <code className="font-mono">{ORDER_SYNC_EVENT}</code>
          </span>
        </div>

        {scopedOrders.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No active orders"
            description="No active orders match this account. Check Order History for past orders."
          />
        ) : (
          <div className="space-y-3">
            {scopedOrders.map((order) => {
              const canAccept =
                activeRole === 'distributor' &&
                canTransitionOrder(order.status, 'accepted');
              const canReject =
                activeRole === 'distributor' &&
                canTransitionOrder(order.status, 'rejected');
              const canDispatch =
                activeRole === 'distributor' &&
                canTransitionOrder(order.status, 'dispatched');
              const canDeliver =
                activeRole === 'distributor' &&
                canTransitionOrder(order.status, 'delivered');
              const canCancelAccepted =
                activeRole === 'distributor' &&
                canTransitionOrder(order.status, 'cancelled');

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
                          {activeRole === 'distributor'
                            ? `${order.founderBusiness} (${order.founderName})`
                            : order.distributorName}
                        </span>
                        <StatusBadge status={order.status} />
                      </div>
                      <p className="text-xs text-[#24332B]/70">
                        Delivery: {order.deliveryDistrict} • Placed{' '}
                        {formatShortDate(order.createdAt)} • Stock sync:{' '}
                        <span className="font-mono">{order.stockSyncStatus}</span>
                      </p>
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <div className="text-base font-semibold text-[#24332B]">
                        {formatCurrency(order.totalAmount)}
                      </div>
                      <div className="text-[11px] text-[#789783]">
                        Payment: Pending backend
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#F7F8F5] border border-[#789783]/20 rounded-md p-3 text-xs space-y-1">
                    {order.items.map((item) => (
                      <div
                        key={item.productId}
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
                    {order.notes && (
                      <p className="pt-1.5 border-t border-[#789783]/15 text-[#24332B]/70">
                        Note: {order.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <OrderProgress status={order.status} />

                    <div className="flex flex-wrap items-center gap-2">
                      {canAccept && (
                        <button
                          type="button"
                          onClick={() => onUpdateOrderStatus(order.id, 'accepted')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          Accept Order
                        </button>
                      )}
                      {canReject && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({
                              order,
                              nextStatus: 'rejected',
                              title: 'Reject pending order?',
                              message: `Reject ${order.id} from ${order.founderBusiness}? No stock will be deducted.`,
                              confirmLabel: 'Reject Order',
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-rose-200 text-rose-800 hover:bg-rose-50"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          Reject
                        </button>
                      )}
                      {canDispatch && (
                        <button
                          type="button"
                          onClick={() => onUpdateOrderStatus(order.id, 'dispatched')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
                        >
                          <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                          Mark Dispatched
                        </button>
                      )}
                      {canCancelAccepted && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({
                              order,
                              nextStatus: 'cancelled',
                              title: 'Cancel accepted order?',
                              message: `Cancel ${order.id} and emit a RELEASE_STOCK event so Madhu's Inventory module releases the reserved stock?`,
                              confirmLabel: 'Cancel & Release Stock',
                            })
                          }
                          className="px-3 py-1.5 text-xs font-medium rounded-md border border-rose-200 text-rose-800 hover:bg-rose-50"
                        >
                          Cancel Order
                        </button>
                      )}
                      {canDeliver && (
                        <button
                          type="button"
                          onClick={() => onUpdateOrderStatus(order.id, 'delivered')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b]"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          Mark Delivered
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
    </div>
  );
}

function OrderHistoryView({
  orders,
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
        ? orders.filter((o) => o.distributorId === activeDistributorId)
        : orders.filter((o) => o.founderId === currentIdentity?.id);
    return scoped
      .filter((o) => statusFilter === 'all' || o.status === statusFilter)
      .filter(
        (o) =>
          !q ||
          (o.orderId || o.id).toLowerCase().includes(q) ||
          o.distributorName.toLowerCase().includes(q) ||
          o.founderBusiness.toLowerCase().includes(q)
      )
      .sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
  }, [orders, activeRole, activeDistributorId, currentIdentity?.id, query, statusFilter]);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Order History"
        subtitle="Private order log for your account including status, items, and inventory sync metadata."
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
            placeholder="Search by order ID, distributor, or business..."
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
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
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
          <table className="w-full text-left text-sm min-w-[720px]">
            <thead className="bg-[#F7F8F5] text-xs uppercase tracking-wide text-[#24332B]/65 border-b border-[#789783]/20">
              <tr>
                <th className="px-4 py-3 font-medium">Order ID</th>
                <th className="px-4 py-3 font-medium">Partner</th>
                <th className="px-4 py-3 font-medium">District</th>
                <th className="px-4 py-3 font-medium">Updated</th>
                <th className="px-4 py-3 font-medium">Value</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#789783]/15">
              {history.map((order) => {
                const isOpen = expandedId === order.id;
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
                          {activeRole === 'distributor'
                            ? order.founderName
                            : order.founderBusiness}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#24332B]/80">
                        {order.deliveryDistrict}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#24332B]/75">
                        {formatShortDate(order.updatedAt)}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#24332B]">
                        {formatCurrency(order.totalAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setExpandedId(isOpen ? null : order.id)}
                          aria-expanded={isOpen}
                          className="text-xs font-medium text-[#315C49] hover:underline"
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
                              <div className="font-semibold text-[#24332B]">
                                Line Items
                              </div>
                              {order.items.map((item) => (
                                <div
                                  key={item.productId}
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
                                Sync &amp; Payment Status
                              </div>
                              <div>
                                Stock Sync Status:{' '}
                                <span className="font-mono">
                                  {order.stockSyncStatus}
                                </span>
                              </div>
                              <div>
                                Last Sync Event ID:{' '}
                                <span className="font-mono">
                                  {order.lastStockEventId || 'none'}
                                </span>
                              </div>
                              <div>
                                Payment Reference:{' '}
                                <span className="font-mono">
                                  {order.paymentReference}
                                </span>
                              </div>
                              {activeRole !== 'distributor' && (
                                <Link
                                  to={`/distributor/orders?distributorId=${order.distributorId}&productId=${
                                    order.items[0]?.productId || ''
                                  }`}
                                  className="inline-block mt-1 text-[#315C49] font-medium hover:underline"
                                >
                                  Reorder similar batch
                                </Link>
                              )}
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
    </div>
  );
}
