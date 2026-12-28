import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BadgeCheck,
  Bell,
  Briefcase,
  Building2,
  CheckCheck,
  Clock,
  CreditCard,
  Info,
  Menu,
  Package,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  PAYMENT_STATUS_META,
  formatCurrency,
  formatShortDate,
  getRazorpayConfigStatus,
} from './storage.js';

export const STATUS_STYLES = {
  draft: 'bg-stone-100 text-stone-700 border-stone-300',
  submitted: 'bg-amber-50 text-amber-800 border-amber-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  accepted_awaiting_payment: 'bg-sky-50 text-sky-800 border-sky-200',
  awaiting_payment: 'bg-amber-50 text-amber-900 border-amber-300',
  confirmed: 'bg-[#E8EFE9] text-[#315C49] border-[#789783]/40',
  accepted: 'bg-[#E8EFE9] text-[#315C49] border-[#789783]/40',
  processing: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  dispatched: 'bg-sky-50 text-sky-800 border-sky-200',
  completed: 'bg-[#315C49] text-white border-[#315C49]',
  delivered: 'bg-[#315C49] text-white border-[#315C49]',
  reschedule_requested: 'bg-amber-100 text-amber-900 border-amber-300',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  cancelled: 'bg-stone-100 text-stone-600 border-stone-200',
  open: 'bg-[#E8EFE9] text-[#315C49] border-[#789783]/40',
  paid: 'bg-[#E8EFE9] text-[#315C49] border-[#789783]/40',
  failed: 'bg-rose-50 text-rose-800 border-rose-200',
  refunded: 'bg-stone-100 text-stone-700 border-stone-300',
  created: 'bg-amber-50 text-amber-800 border-amber-200',
  order_created: 'bg-amber-50 text-amber-800 border-amber-200',
  awaiting_backend: 'bg-stone-100 text-[#24332B] border-[#789783]/30',
  not_required: 'bg-stone-100 text-[#24332B] border-[#789783]/30',
};

export const STATUS_LABELS = {
  draft: 'Draft',
  submitted: 'Submitted',
  pending: 'Requested',
  accepted_awaiting_payment: 'Accepted – Awaiting payment',
  awaiting_payment: 'Awaiting Payment',
  confirmed: 'Confirmed',
  accepted: 'Accepted',
  processing: 'Processing',
  dispatched: 'Dispatched',
  completed: 'Completed',
  delivered: 'Delivered',
  reschedule_requested: 'Reschedule Requested',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  open: 'Open',
  paid: 'Paid',
  failed: 'Payment Failed',
  refunded: 'Refunded',
  created: 'Created',
  order_created: 'Created',
  awaiting_backend: 'Demo Mode Ready',
  not_required: 'Net / COD Terms',
};

export function StatusBadge({ status, label }) {
  const cls = STATUS_STYLES[status] || 'bg-stone-100 text-stone-700 border-stone-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${cls}`}
    >
      {label || STATUS_LABELS[status] || status}
    </span>
  );
}

export function VerificationBadge({ status = 'pending' }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#E8EFE9] text-[#315C49] border border-[#789783]/40 whitespace-nowrap">
        <BadgeCheck className="w-3 h-3" aria-hidden="true" />
        Verified
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-800 border border-rose-200 whitespace-nowrap">
        <ShieldAlert className="w-3 h-3" aria-hidden="true" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
      <Clock className="w-3 h-3" aria-hidden="true" />
      Pending Verification
    </span>
  );
}

export function AvatarBadge({ initials, size = 'md', dark = false }) {
  const sizes = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-14 h-14 text-base',
  };
  return (
    <div
      aria-hidden="true"
      className={`${sizes[size] || sizes.md} ${
        dark ? 'bg-[#315C49] text-white' : 'bg-[#E8EFE9] text-[#315C49]'
      } rounded-full flex items-center justify-center font-semibold tracking-wide shrink-0 border border-[#789783]/30`}
    >
      {initials || 'UD'}
    </div>
  );
}

export function SectionHeader({ title, subtitle, actions }) {
  return (
    <div
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b"
      style={{ borderColor: 'var(--border)' }}
    >
      <div className="min-w-0">
        <h1
          className="text-xl sm:text-2xl font-semibold tracking-tight"
          style={{ color: 'var(--text)' }}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon = Info, title, description, action }) {
  return (
    <div className="bg-white border border-[#789783]/25 rounded-lg p-8 text-center">
      <div className="w-10 h-10 rounded-full bg-[#E8EFE9] text-[#315C49] flex items-center justify-center mx-auto mb-3">
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-[#24332B]">{title}</h3>
      {description && (
        <p className="text-sm text-[#24332B]/65 mt-1 max-w-md mx-auto">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24332B]/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="bg-white border border-[#789783]/30 rounded-lg w-full max-w-md p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
              destructive
                ? 'bg-rose-50 text-rose-700'
                : 'bg-[#E8EFE9] text-[#315C49]'
            }`}
          >
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="confirm-modal-title"
              className="text-sm font-semibold text-[#24332B]"
            >
              {title}
            </h2>
            <p className="text-xs text-[#24332B]/75 mt-1 leading-relaxed">
              {message}
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-[#789783]/15">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-1.5 text-xs font-medium rounded-md border border-[#789783]/35 text-[#24332B] hover:bg-[#F7F8F5]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md text-white ${
              destructive
                ? 'bg-rose-700 hover:bg-rose-800'
                : 'bg-[#315C49] hover:bg-[#274b3b]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastBanner({ message, tone = 'info', onDismiss }) {
  if (!message) return null;
  const tones = {
    success: 'bg-[#E8EFE9] border-[#315C49]/30 text-[#24332B]',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
    error: 'bg-rose-50 border-rose-200 text-rose-900',
    info: 'bg-white border-[#789783]/35 text-[#24332B]',
  };
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-start justify-between gap-3 px-4 py-3 rounded-lg border text-sm ${tones[tone] || tones.info}`}
    >
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-[#24332B]/60 hover:text-[#24332B] shrink-0"
          aria-label="Dismiss notification"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function PaymentSummaryPanel({
  title = 'Payment Summary',
  referenceLabel = 'Reference',
  referenceId = 'Assigned on submit',
  lineItems = [],
  totalAmount = 0,
  paymentStatus = 'awaiting_backend',
  gatewayConfig = null,
  compact = false,
}) {
  const gateway = getRazorpayConfigStatus(gatewayConfig);
  const statusInfo =
    PAYMENT_STATUS_META[paymentStatus] || PAYMENT_STATUS_META.awaiting_backend;

  return (
    <div className="bg-white border border-[#789783]/30 rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#789783]/20">
        <div className="flex items-center gap-2 min-w-0">
          <CreditCard className="w-4 h-4 text-[#315C49] shrink-0" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[#24332B] truncate">{title}</h3>
        </div>
        <StatusBadge status={paymentStatus} label={statusInfo.shortLabel} />
      </div>

      {!compact && (
        <div className="text-xs text-[#24332B]/70 flex items-center justify-between gap-2">
          <span>{referenceLabel}</span>
          <span className="font-mono text-[#24332B] truncate">{referenceId}</span>
        </div>
      )}

      {lineItems.length > 0 && (
        <div className="space-y-1.5 text-sm">
          {lineItems.map((item, idx) => (
            <div key={idx} className="flex items-center justify-between gap-2">
              <span className="text-[#24332B]/75 truncate">{item.label}</span>
              <span className="text-[#24332B] font-medium shrink-0">
                {formatCurrency(item.amount)}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="pt-2 border-t border-[#789783]/20 flex items-center justify-between">
        <span className="text-sm font-semibold text-[#24332B]">Total Amount</span>
        <span className="text-base font-semibold text-[#315C49]">
          {formatCurrency(totalAmount)}
        </span>
      </div>

      <div className="bg-[#F7F8F5] border border-[#789783]/25 rounded-md p-2.5 flex items-start gap-2 text-xs text-[#24332B]/80">
        <ShieldCheck className="w-4 h-4 text-[#315C49] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-medium text-[#24332B]">
            Payment Gateway: {gateway.mode}
          </p>
          <p className="mt-0.5 leading-relaxed">
            {statusInfo.description} Simulated Demo Payments are validated and stored permanently on the backend. Live Razorpay Checkout activates automatically when gateway keys are configured.
          </p>
        </div>
      </div>
    </div>
  );
}

const NOTIF_LABELS = {
  new_booking: 'Booking Request',
  booking_confirmed: 'Booking Confirmed',
  booking_cancelled: 'Booking Update',
  new_order: 'New Order',
  order_accepted: 'Order Accepted',
  order_rejected: 'Order Rejected',
  order_status: 'Order Update',
};

export function NotificationsDrawer({
  open,
  onClose,
  notifications,
  onMarkRead,
  onMarkAllRead,
}) {
  const [filter, setFilter] = useState('all');
  const navigate = useNavigate();

  const visible = useMemo(() => {
    const list =
      filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;
    return [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [notifications, filter]);

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#24332B]/30"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
    >
      <div className="w-full max-w-md bg-white h-full border-l border-[#789783]/30 flex flex-col">
        <div className="px-5 py-4 border-b border-[#789783]/25 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#24332B]">
              Notifications
            </h2>
            <p className="text-xs text-[#24332B]/65">
              {unreadCount} unread
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md hover:bg-[#E8EFE9] text-[#24332B]"
            aria-label="Close notifications"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-[#789783]/20 flex items-center justify-between gap-2 bg-[#F7F8F5]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1 text-xs rounded-md font-medium ${
                filter === 'all'
                  ? 'bg-[#315C49] text-white'
                  : 'text-[#24332B]/75 hover:bg-[#E8EFE9]'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-2.5 py-1 text-xs rounded-md font-medium ${
                filter === 'unread'
                  ? 'bg-[#315C49] text-white'
                  : 'text-[#24332B]/75 hover:bg-[#E8EFE9]'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#315C49] hover:underline"
            >
              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Mark all read
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#789783]/15">
          {visible.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#24332B]/65">
              No notifications in this view.
            </div>
          ) : (
            visible.map((notif) => (
              <div
                key={notif.id}
                className={`px-5 py-4 transition-colors ${
                  notif.read ? 'bg-white' : 'bg-[#E8EFE9]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-[#315C49]">
                    {NOTIF_LABELS[notif.type] || 'Update'}
                  </span>
                  <span className="text-[11px] text-[#24332B]/55">
                    {formatShortDate(notif.createdAt)}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#24332B]">{notif.title}</p>
                <p className="text-xs text-[#24332B]/75 mt-1 leading-relaxed">
                  {notif.message}
                </p>
                <div className="flex items-center gap-3 mt-2.5">
                  {notif.route && (
                    <button
                      type="button"
                      onClick={() => {
                        onMarkRead(notif.id);
                        onClose();
                        navigate(notif.route);
                      }}
                      className="text-xs font-medium text-[#315C49] hover:underline"
                    >
                      Open view
                    </button>
                  )}
                  {!notif.read && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(notif.id)}
                      className="text-xs text-[#24332B]/60 hover:text-[#24332B]"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

const MENTOR_LINKS = [
  { to: '/mentor/discover', label: 'Discover Mentors' },
  { to: '/mentor/profile', label: 'Mentor Profile' },
  { to: '/mentor/bookings', label: 'Bookings' },
  { to: '/mentor/sessions', label: 'Sessions' },
  { to: '/mentor/earnings', label: 'Earnings' },
];

const DISTRIBUTOR_LINKS = [
  { to: '/distributor/discover', label: 'Discover & Products' },
  { to: '/distributor/profile', label: 'Distributor Profile' },
  { to: '/distributor/orders', label: 'Orders' },
  { to: '/distributor/order-history', label: 'Order History' },
];

export function NetworkShell({
  children,
  demoMode,
  activeRole,
  demoRoleValue,
  onDemoRoleChange,
  identityLabel,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onResetDemo,
  toast,
  onDismissToast,
}) {
  const location = useLocation();
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const isDistributorSection = location.pathname.startsWith('/distributor');
  const sectionLinks = isDistributorSection ? DISTRIBUTOR_LINKS : MENTOR_LINKS;

  return (
    <div className="min-h-screen bg-[#F7F8F5] text-[#24332B] overflow-x-hidden">
      <header className="bg-white border-b border-[#789783]/25 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="h-14 flex items-center justify-between gap-3">
            {/* Brand + Section Switch */}
            <div className="flex items-center gap-4 min-w-0">
              <Link
                to="/mentor/discover"
                className="flex items-center gap-2 shrink-0"
              >
                <div className="w-7 h-7 rounded-md bg-[#315C49] text-white flex items-center justify-center font-semibold text-sm">
                  U
                </div>
                <span className="font-semibold text-[#24332B] tracking-tight">
                  Udhyora
                </span>
              </Link>

              <nav
                className="hidden md:flex items-center gap-1"
                aria-label="Udhyora network sections"
              >
                <Link
                  to="/mentor/discover"
                  aria-current={!isDistributorSection ? 'true' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium whitespace-nowrap ${
                    !isDistributorSection
                      ? 'bg-[#E8EFE9] text-[#315C49]'
                      : 'text-[#24332B]/75 hover:bg-[#F7F8F5]'
                  }`}
                >
                  <UserCheck className="w-4 h-4" aria-hidden="true" />
                  Udhyora Mentor Connect
                </Link>
                <Link
                  to="/distributor/discover"
                  aria-current={isDistributorSection ? 'true' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium whitespace-nowrap ${
                    isDistributorSection
                      ? 'bg-[#E8EFE9] text-[#315C49]'
                      : 'text-[#24332B]/75 hover:bg-[#F7F8F5]'
                  }`}
                >
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                  Udhyora Distributor Connect
                </Link>
              </nav>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2 shrink-0">
              {demoMode && (
                <span className="hidden lg:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-[#E8EFE9] text-[#315C49] border border-[#789783]/30 whitespace-nowrap">
                  Demo Mode • localStorage
                </span>
              )}

              {!demoMode && identityLabel && (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-[#F7F8F5] border border-[#789783]/30 text-[#24332B] whitespace-nowrap">
                  <Briefcase className="w-3.5 h-3.5 text-[#789783]" aria-hidden="true" />
                  {identityLabel}
                </span>
              )}

              {demoMode && (
                <div className="hidden sm:flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-[#789783]" aria-hidden="true" />
                  <label htmlFor="demo-role-select" className="sr-only">
                    Select demo account
                  </label>
                  <select
                    id="demo-role-select"
                    value={demoRoleValue}
                    onChange={(e) => onDemoRoleChange(e.target.value)}
                    className="text-xs bg-[#F7F8F5] border border-[#789783]/35 rounded-md px-2 py-1.5 text-[#24332B] focus:outline-none focus:ring-1 focus:ring-[#315C49]"
                  >
                    <option value="founder">Demo: Founder (Ananya)</option>
                    <option value="founder2">Demo: Founder 2 (Vikram)</option>
                    <option value="mentor">Demo: Mentor (Raghavendra)</option>
                    <option value="distributor">Demo: Distributor (Kongu Fresh)</option>
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                className="relative p-2 rounded-md hover:bg-[#E8EFE9] text-[#24332B]"
                aria-label={`Open notifications (${unreadCount} unread)`}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#315C49] text-white text-[10px] font-semibold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {demoMode && (
                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(true)}
                  title="Reset demo data"
                  className="hidden sm:inline-flex p-2 rounded-md hover:bg-[#E8EFE9] text-[#24332B]/70 hover:text-[#24332B]"
                  aria-label="Reset demo data"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="md:hidden p-2 rounded-md hover:bg-[#E8EFE9] text-[#24332B]"
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Sub-route Navigation */}
          <nav
            className="hidden md:flex items-center gap-1 border-t border-[#789783]/15 overflow-x-auto py-1.5"
            aria-label={
              isDistributorSection
                ? 'Distributor Connect navigation'
                : 'Mentor Connect navigation'
            }
          >
            {sectionLinks.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#315C49] text-white'
                      : 'text-[#24332B]/75 hover:bg-[#E8EFE9] hover:text-[#315C49]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#789783]/20 bg-white px-4 py-3 space-y-3">
            <div className="flex gap-2">
              <Link
                to="/mentor/discover"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border ${
                  !isDistributorSection
                    ? 'bg-[#E8EFE9] text-[#315C49] border-[#789783]/40'
                    : 'bg-white text-[#24332B] border-[#789783]/25'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Mentor Connect
              </Link>
              <Link
                to="/distributor/discover"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border ${
                  isDistributorSection
                    ? 'bg-[#E8EFE9] text-[#315C49] border-[#789783]/40'
                    : 'bg-white text-[#24332B] border-[#789783]/25'
                }`}
              >
                <Package className="w-3.5 h-3.5" aria-hidden="true" />
                Distributor Connect
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {sectionLinks.map((item) => {
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`px-3 py-2 rounded-md text-xs font-medium ${
                      active
                        ? 'bg-[#315C49] text-white'
                        : 'bg-[#F7F8F5] text-[#24332B]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
            {demoMode && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#789783]/15">
                <label htmlFor="mobile-demo-role-select" className="sr-only">
                  Select demo account
                </label>
                <select
                  id="mobile-demo-role-select"
                  value={demoRoleValue}
                  onChange={(e) => onDemoRoleChange(e.target.value)}
                  className="flex-1 text-xs bg-[#F7F8F5] border border-[#789783]/35 rounded-md px-2.5 py-2 text-[#24332B]"
                >
                  <option value="founder">Demo: Founder (Ananya)</option>
                  <option value="founder2">Demo: Founder 2 (Vikram)</option>
                  <option value="mentor">Demo: Mentor (Raghavendra)</option>
                  <option value="distributor">Demo: Distributor (Kongu Fresh)</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setResetConfirmOpen(true);
                  }}
                  className="px-3 py-2 text-xs rounded-md border border-[#789783]/35 text-[#24332B]"
                >
                  Reset
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5 min-w-0">
        {toast && (
          <ToastBanner
            message={toast.message}
            tone={toast.tone}
            onDismiss={onDismissToast}
          />
        )}
        {children}
      </main>

      <footer className="max-w-7xl mx-auto px-4 sm:px-6 py-6 border-t border-[#789783]/20 mt-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#24332B]/60">
          <span>
            Udhyora Mentor Connect &amp; Udhyora Distributor Connect
            {demoMode ? ' • Prototype demo data (localStorage).' : '.'}
          </span>
          <span>
            Role: <span className="capitalize font-medium">{activeRole}</span> • Razorpay
            &amp; Inventory backend hooks prepared.
          </span>
        </div>
      </footer>

      <NotificationsDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        onMarkRead={onMarkNotificationRead}
        onMarkAllRead={onMarkAllNotificationsRead}
      />

      <ConfirmModal
        open={resetConfirmOpen}
        title="Reset prototype demo data?"
        message="This will clear local demo changes in browser storage and restore the initial Udhyora seed data."
        confirmLabel="Reset Demo Data"
        destructive
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          setResetConfirmOpen(false);
          onResetDemo();
        }}
      />
    </div>
  );
}
