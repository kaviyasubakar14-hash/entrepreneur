import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react';
import { StatusBadge } from './components.jsx';
import {
  PAYMENT_STATUS_META,
  formatCurrency,
  formatShortDate,
  getLocalTodayString,
  isSlotInFuture,
} from './storage.js';

const PLATFORM_OPTIONS = ['Google Meet', 'Zoom', 'Microsoft Teams', 'Other'];

export function MeetingConfigModal({
  open,
  booking,
  mode = 'accept', // 'accept' | 'edit'
  onClose,
  onSubmit,
}) {
  const [meetingMode, setMeetingMode] = useState('online');
  const [meetingPlatform, setMeetingPlatform] = useState('Google Meet');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [meetingVenueName, setMeetingVenueName] = useState('');
  const [meetingAddress, setMeetingAddress] = useState('');
  const [meetingCity, setMeetingCity] = useState('');
  const [meetingInstructions, setMeetingInstructions] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !booking) return;
    setMeetingMode(booking.meetingMode === 'in_person' ? 'in_person' : 'online');
    setMeetingPlatform(booking.meetingPlatform || 'Google Meet');
    setMeetingUrl(booking.meetingUrl || '');
    setMeetingVenueName(booking.meetingVenueName || '');
    setMeetingAddress(booking.meetingAddress || '');
    setMeetingCity(booking.meetingCity || '');
    setMeetingInstructions(booking.meetingInstructions || '');
    setError('');
    setSaving(false);
  }, [open, booking?.id]);

  if (!open || !booking) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (meetingMode === 'online') {
      if (!meetingPlatform.trim()) {
        setError('Choose a video conferencing platform.');
        return;
      }
      try {
        const u = new URL(meetingUrl.trim());
        if (u.protocol !== 'http:' && u.protocol !== 'https:') {
          setError('Meeting URL must start with https:// or http://.');
          return;
        }
      } catch {
        setError('Enter a valid meeting URL (for example, https://meet.google.com/abc-defg-hij).');
        return;
      }
    } else {
      if (!meetingVenueName.trim() || !meetingAddress.trim() || !meetingCity.trim()) {
        setError('Venue name, complete street address, and city are required for in-person meetings.');
        return;
      }
    }

    setError('');
    setSaving(true);
    const payload =
      meetingMode === 'online'
        ? {
            meetingMode: 'online',
            meetingPlatform: meetingPlatform.trim(),
            meetingUrl: meetingUrl.trim(),
            meetingInstructions: meetingInstructions.trim(),
          }
        : {
            meetingMode: 'in_person',
            meetingVenueName: meetingVenueName.trim(),
            meetingAddress: meetingAddress.trim(),
            meetingCity: meetingCity.trim(),
            meetingInstructions: meetingInstructions.trim(),
          };

    const res = await onSubmit(booking.id, payload);
    setSaving(false);
    if (res?.ok) {
      onClose();
    } else if (res?.error) {
      setError(res.error);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24332B]/45"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'accept' ? 'Accept booking and configure meeting' : 'Update meeting details'}
    >
      <div className="bg-white border border-[#789783]/30 rounded-lg w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#789783]/20">
          <div>
            <h2 className="text-base font-semibold text-[#24332B]">
              {mode === 'accept'
                ? 'Accept Booking & Set Meeting Details'
                : 'Update Meeting Details'}
            </h2>
            <p className="text-xs text-[#24332B]/70 mt-0.5">
              {booking.bookingId || booking.id} · {booking.founderName} ({booking.founderBusiness}) ·{' '}
              {formatShortDate(booking.date)} at {booking.time} · {booking.sessionDurationMinutes || 45} mins ·{' '}
              {formatCurrency(booking.sessionPrice)}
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

        <div className="bg-[#F7F8F5] border border-[#789783]/20 rounded-md p-3 text-xs text-[#24332B]/80">
          <strong>Session Purpose:</strong> {booking.topic}
          {booking.notes && <div className="mt-1 text-[#24332B]/65">Notes: {booking.notes}</div>}
        </div>

        {error && (
          <div
            role="alert"
            className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-md px-3 py-2"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#24332B]">
              1. Select Meeting Mode *
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setMeetingMode('online')}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-md border text-xs font-medium cursor-pointer ${
                  meetingMode === 'online'
                    ? 'bg-[#E8EFE9] border-[#315C49] text-[#315C49]'
                    : 'bg-white border-[#789783]/35 text-[#24332B]/75 hover:bg-[#F7F8F5]'
                }`}
              >
                <Video className="w-4 h-4" />
                Online Video Call
              </button>
              <button
                type="button"
                onClick={() => setMeetingMode('in_person')}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-md border text-xs font-medium cursor-pointer ${
                  meetingMode === 'in_person'
                    ? 'bg-[#E8EFE9] border-[#315C49] text-[#315C49]'
                    : 'bg-white border-[#789783]/35 text-[#24332B]/75 hover:bg-[#F7F8F5]'
                }`}
              >
                <MapPin className="w-4 h-4" />
                In-person Meeting
              </button>
            </div>
          </div>

          {meetingMode === 'online' ? (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-[#24332B]/80">
                Video Conferencing Platform *
                <select
                  value={meetingPlatform}
                  onChange={(e) => setMeetingPlatform(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
                >
                  {PLATFORM_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-[#24332B]/80">
                Meeting URL *
                <input
                  type="url"
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  placeholder="https://meet.google.com/xxx-yyyy-zzz"
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-[#24332B]/80">
                Meeting Venue Name *
                <input
                  type="text"
                  value={meetingVenueName}
                  onChange={(e) => setMeetingVenueName(e.target.value)}
                  placeholder="e.g., T-Hub Innovation Lounge / Brookefields Cafe"
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
                />
              </label>
              <label className="block text-xs font-medium text-[#24332B]/80">
                Complete Address *
                <textarea
                  rows="2"
                  value={meetingAddress}
                  onChange={(e) => setMeetingAddress(e.target.value)}
                  placeholder="Building number, street, landmark, PIN code"
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
                />
              </label>
              <label className="block text-xs font-medium text-[#24332B]/80">
                City &amp; Location Details *
                <input
                  type="text"
                  value={meetingCity}
                  onChange={(e) => setMeetingCity(e.target.value)}
                  placeholder="e.g., Coimbatore, Tamil Nadu"
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
                />
              </label>
            </div>
          )}

          <label className="block text-xs font-medium text-[#24332B]/80">
            Meeting Instructions (optional)
            <textarea
              rows="2"
              value={meetingInstructions}
              onChange={(e) => setMeetingInstructions(e.target.value)}
              placeholder="Any preparation checklist, lobby pass note, or dial-in tip."
              className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md text-[#24332B]"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#789783]/15">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#789783]/35 text-[#24332B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? 'Saving...'
                : mode === 'accept'
                ? 'Accept & Request Payment'
                : 'Save Meeting Details'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function DemoPaymentModal({
  open,
  entityType = 'mentor_booking',
  booking = null,
  order = null,
  onClose,
  onCreateOrder,
  onVerifyPayment,
}) {
  const target = order || booking;
  const resolvedType = order ? 'distributor_order' : entityType;
  const targetId = target?.id || '';

  const [step, setStep] = useState('preparing'); // 'preparing' | 'ready' | 'processing' | 'failed' | 'paid'
  const [orderInfo, setOrderInfo] = useState(null);
  const [gatewayInfo, setGatewayInfo] = useState(null);
  const [completedTxnId, setCompletedTxnId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !targetId) return;
    let cancelled = false;
    setStep('preparing');
    setError('');
    setOrderInfo(null);
    setCompletedTxnId('');

    onCreateOrder(
      resolvedType === 'distributor_order'
        ? { entityType: 'distributor_order', orderId: targetId }
        : targetId
    ).then((res) => {
      if (cancelled) return;
      if (!res?.ok) {
        setError(res?.error || 'Unable to prepare payment order.');
        setStep('failed');
        return;
      }
      setOrderInfo(res.order);
      setGatewayInfo(res.gateway);
      setStep('ready');
    });

    return () => {
      cancelled = true;
    };
  }, [open, targetId, resolvedType]);

  if (!open || !target) return null;

  const referenceCode =
    orderInfo?.referenceCode ||
    (resolvedType === 'distributor_order'
      ? target.orderId || target.id
      : target.bookingId || target.id);
  const recipientName =
    orderInfo?.recipientName ||
    (resolvedType === 'distributor_order'
      ? target.founderBusiness || target.founderName
      : target.mentorName);
  const paymentPurpose =
    orderInfo?.paymentPurpose ||
    (resolvedType === 'distributor_order'
      ? `Wholesale Order ${referenceCode}`
      : `Mentorship Session: ${target.topic || referenceCode}`);
  const amountInr =
    orderInfo?.amountInr ??
    (resolvedType === 'distributor_order' ? target.totalAmount : target.sessionPrice);

  const launchLiveCheckout = async () => {
    setStep('processing');
    setError('');
    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      setError('Unable to load Razorpay Checkout script. Check network access.');
      setStep('failed');
      return;
    }

    const rzp = new window.Razorpay({
      key: gatewayInfo.keyId,
      amount: orderInfo.amountPaise,
      currency: orderInfo.currency || 'INR',
      name: 'Udyora Platform',
      description: `${referenceCode} — ${recipientName}`,
      order_id: orderInfo.gatewayOrderId,
      prefill: {
        name: target.founderName || target.distributorName || undefined,
      },
      handler: async (response) => {
        const verified = await onVerifyPayment({
          entityType: resolvedType,
          ...(resolvedType === 'distributor_order'
            ? { orderId: target.id }
            : { bookingId: target.id }),
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        });
        if (verified?.ok) {
          setCompletedTxnId(verified?.payment?.transactionId || response.razorpay_payment_id || '');
          setStep('paid');
        } else {
          setError(verified?.error || 'Backend signature verification failed.');
          setStep('failed');
        }
      },
      modal: {
        ondismiss: () => {
          setStep('ready');
        },
      },
    });
    rzp.open();
  };

  const handleDemoAction = async (sandboxAction) => {
    if (!orderInfo?.gatewayOrderId) return;
    setStep('processing');
    setError('');
    const res = await onVerifyPayment({
      entityType: resolvedType,
      ...(resolvedType === 'distributor_order'
        ? { orderId: target.id }
        : { bookingId: target.id }),
      razorpay_order_id: orderInfo.gatewayOrderId,
      sandboxAction,
      action: sandboxAction === 'succeed' ? 'complete' : 'fail',
      failureReason:
        sandboxAction === 'fail' ? 'Simulated payment decline (Demo mode)' : undefined,
    });
    if (res?.ok) {
      setCompletedTxnId(res?.payment?.transactionId || '');
      setStep('paid');
    } else {
      setError(res?.error || 'Demo payment failed.');
      setStep('failed');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24332B]/45"
      role="dialog"
      aria-modal="true"
      aria-label="Payment confirmation checkout"
    >
      <div className="bg-white border border-[#789783]/30 rounded-lg w-full max-w-md p-5 space-y-4">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#789783]/20">
          <div className="flex items-center gap-2 min-w-0">
            <CreditCard className="w-5 h-5 text-[#315C49] shrink-0" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-[#24332B]">
                  Payment Confirmation
                </h2>
                {!gatewayInfo?.configured && (
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-amber-100 text-amber-900 border border-amber-300">
                    DEMO PAYMENT
                  </span>
                )}
              </div>
              <p className="text-xs text-[#24332B]/65 truncate">
                {referenceCode} · {recipientName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#E8EFE9]"
            aria-label="Close payment modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-[#F7F8F5] border border-[#789783]/25 rounded-md p-3.5 space-y-2 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-[#24332B]/70">Transaction / Order ID</span>
            <span className="font-mono text-[#24332B] font-medium">
              {completedTxnId || orderInfo?.gatewayOrderId || 'Initializing...'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#24332B]/70">
              {resolvedType === 'distributor_order' ? 'Order ID' : 'Booking ID'}
            </span>
            <span className="font-mono text-[#315C49] font-semibold">
              {referenceCode}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#24332B]/70">Recipient</span>
            <span className="font-medium text-[#24332B] text-right">
              {recipientName}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#24332B]/70">Payment Purpose</span>
            <span className="font-medium text-[#24332B] text-right max-w-[62%]">
              {paymentPurpose}
            </span>
          </div>
          {resolvedType === 'mentor_booking' ? (
            <div className="flex justify-between gap-2">
              <span className="text-[#24332B]/70">Session Schedule</span>
              <span className="font-medium text-[#24332B]">
                {formatShortDate(target.date)} · {target.time}
              </span>
            </div>
          ) : (
            <div className="flex justify-between gap-2">
              <span className="text-[#24332B]/70">Payment Terms</span>
              <span className="font-medium text-[#24332B]">
                {target.paymentTerms || 'Advance Payment'}
              </span>
            </div>
          )}
          <div className="pt-2 border-t border-[#789783]/20 flex justify-between items-center text-sm">
            <span className="font-semibold text-[#24332B]">Amount</span>
            <span className="text-lg font-semibold text-[#315C49]">
              {formatCurrency(amountInr)}
            </span>
          </div>
        </div>

        {step === 'preparing' && (
          <p className="text-xs text-[#24332B]/70 py-3 text-center">
            Creating backend payment order...
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-md p-3 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {step === 'paid' && (
          <div className="bg-[#E8EFE9] border border-[#315C49]/35 rounded-md p-3.5 text-xs text-[#24332B] space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-[#315C49] text-sm">
              <CheckCircle2 className="w-4 h-4" />
              {gatewayInfo?.configured
                ? 'Payment Verified!'
                : resolvedType === 'distributor_order'
                ? 'DEMO PAYMENT Completed & Saved!'
                : 'DEMO PAYMENT Completed — Session Confirmed!'}
            </div>
            {completedTxnId && (
              <p className="font-mono text-[11px] text-[#315C49]">
                Transaction ID: {completedTxnId}
              </p>
            )}
            <p>
              Transaction saved permanently in the database. Both buyer and {recipientName}&apos;s dashboards have been updated.
            </p>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-md bg-[#315C49] text-white font-medium cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {(step === 'ready' || step === 'failed') && orderInfo && (
          <div className="space-y-3">
            <div className="rounded-md border border-[#789783]/25 bg-amber-50/40 p-3 text-xs text-[#24332B]/80 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#315C49] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#24332B]">
                  Mode:{' '}
                  {gatewayInfo?.configured
                    ? 'Razorpay Checkout'
                    : 'Simulated Demo Payment Mode'}
                </p>
                {!gatewayInfo?.configured && (
                  <p className="mt-0.5 text-[11px] text-[#24332B]/75">
                    This is a simulated <strong>DEMO PAYMENT</strong> verified via backend APIs. No real money is transferred, and no card details are collected.
                  </p>
                )}
              </div>
            </div>

            {gatewayInfo?.configured ? (
              <button
                type="button"
                onClick={launchLiveCheckout}
                className="w-full py-2.5 rounded-md bg-[#315C49] text-white text-sm font-medium hover:bg-[#274b3b] cursor-pointer"
              >
                Proceed to Razorpay Checkout ({formatCurrency(amountInr)})
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleDemoAction('succeed')}
                  className="w-full py-2.5 rounded-md bg-[#315C49] text-white text-sm font-medium hover:bg-[#274b3b] cursor-pointer"
                >
                  Complete Demo Payment ({formatCurrency(amountInr)})
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoAction('fail')}
                  className="w-full py-2 rounded-md border border-rose-200 text-rose-800 text-xs font-medium hover:bg-rose-50 cursor-pointer"
                >
                  Simulate Failed Payment
                </button>
              </div>
            )}
          </div>
        )}

        {step === 'processing' && (
          <p className="text-xs text-[#315C49] font-medium py-3 text-center">
            Processing and verifying transaction on backend...
          </p>
        )}
      </div>
    </div>
  );
}

export const RazorpayCheckoutModal = DemoPaymentModal;

export function RescheduleModal({ open, booking, onClose, onSubmit }) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('11:00 AM');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !booking) return;
    setDate(booking.date || getLocalTodayString());
    setTime(booking.time || '11:00 AM');
    setReason('');
    setError('');
    setSaving(false);
  }, [open, booking?.id]);

  if (!open || !booking) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isSlotInFuture(date, time)) {
      setError('Select a valid future date and time.');
      return;
    }
    setError('');
    setSaving(true);
    const res = await onSubmit(booking.id, { date, time, reason: reason.trim() });
    setSaving(false);
    if (res?.ok) {
      onClose();
    } else if (res?.error) {
      setError(res.error);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24332B]/45"
      role="dialog"
      aria-modal="true"
      aria-label="Request session reschedule"
    >
      <div className="bg-white border border-[#789783]/30 rounded-lg w-full max-w-md p-5 space-y-4">
        <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#789783]/20">
          <div>
            <h2 className="text-base font-semibold text-[#24332B]">
              Request Reschedule
            </h2>
            <p className="text-xs text-[#24332B]/65">
              {booking.bookingId || booking.id} · Current: {formatShortDate(booking.date)} {booking.time}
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

        {error && (
          <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded px-3 py-2">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-[#24332B]/80">
              Proposed Date *
              <input
                type="date"
                min={getLocalTodayString()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
            <label className="block text-xs font-medium text-[#24332B]/80">
              Proposed Time *
              <input
                type="text"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                placeholder="e.g., 04:00 PM"
                className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
              />
            </label>
          </div>
          <label className="block text-xs font-medium text-[#24332B]/80">
            Reason (optional)
            <textarea
              rows="2"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why you would like to move this session."
              className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F8F5] border border-[#789783]/35 rounded-md"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs rounded-md border border-[#789783]/35"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {saving ? 'Sending...' : 'Send Reschedule Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function BookingDetailsPanel({
  booking,
  activeRole,
  onPayNow,
  onEditMeeting,
  onAcceptRequest,
  onRejectRequest,
  onCancelBooking,
  onRequestReschedule,
  onDecideReschedule,
  onMarkCompleted,
}) {
  if (!booking) return null;

  const isOnline = booking.meetingMode === 'online';
  const isInPerson = booking.meetingMode === 'in_person';
  const mapQuery = [
    booking.meetingVenueName,
    booking.meetingAddress,
    booking.meetingCity,
  ]
    .filter(Boolean)
    .join(', ');
  const mapsUrl = mapQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`
    : '';

  const payMeta =
    PAYMENT_STATUS_META[booking.paymentStatus] || PAYMENT_STATUS_META.pending;

  const canFounderPay =
    activeRole !== 'mentor' &&
    booking.status === 'accepted_awaiting_payment' &&
    booking.paymentStatus !== 'paid' &&
    (isOnline || isInPerson);

  const canReschedule =
    ['pending', 'accepted_awaiting_payment', 'confirmed'].includes(booking.status);
  const canCancel =
    ['pending', 'accepted_awaiting_payment', 'confirmed', 'reschedule_requested'].includes(
      booking.status
    );

  const pendingRescheduleForMe =
    booking.status === 'reschedule_requested' &&
    booking.rescheduleInfo?.status === 'pending' &&
    booking.rescheduleInfo?.requestedBy !== activeRole;

  return (
    <div className="bg-white border border-[#315C49]/35 rounded-lg p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#789783]/20">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-[#E8EFE9] text-[#315C49]">
              {booking.bookingId || booking.id}
            </span>
            <h2 className="text-base font-semibold text-[#24332B]">
              {booking.topic}
            </h2>
            <StatusBadge status={booking.status} />
          </div>
          <p className="text-xs text-[#24332B]/70 mt-1">
            {activeRole === 'mentor'
              ? `Founder: ${booking.founderName} (${booking.founderBusiness})`
              : `Mentor: ${booking.mentorName}${
                  booking.mentorProfile?.expertise
                    ? ` · ${booking.mentorProfile.expertise}`
                    : ''
                }${
                  booking.mentorProfile?.organization
                    ? ` · ${booking.mentorProfile.organization}`
                    : ''
                }`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canFounderPay && onPayNow && (
            <button
              type="button"
              onClick={() => onPayNow(booking)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" />
              {booking.paymentStatus === 'failed'
                ? `Retry Payment (${formatCurrency(booking.sessionPrice)})`
                : `Pay Now (${formatCurrency(booking.sessionPrice)})`}
            </button>
          )}
          {activeRole === 'mentor' && booking.status === 'pending' && onAcceptRequest && (
            <button
              type="button"
              onClick={() => onAcceptRequest(booking)}
              className="px-3.5 py-2 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
            >
              Accept &amp; Add Meeting Details
            </button>
          )}
          {activeRole === 'mentor' &&
            booking.status === 'pending' &&
            onRejectRequest && (
              <button
                type="button"
                onClick={() => onRejectRequest(booking)}
                className="px-3 py-2 text-xs font-medium rounded-md border border-rose-200 text-rose-800 hover:bg-rose-50 cursor-pointer"
              >
                Reject
              </button>
            )}
          {activeRole === 'mentor' &&
            ['accepted_awaiting_payment', 'confirmed'].includes(booking.status) &&
            onEditMeeting && (
              <button
                type="button"
                onClick={() => onEditMeeting(booking)}
                className="px-3 py-2 text-xs font-medium rounded-md border border-[#789783]/40 text-[#24332B] hover:bg-[#E8EFE9] cursor-pointer"
              >
                Edit Meeting Details
              </button>
            )}
          {activeRole === 'mentor' &&
            booking.status === 'confirmed' &&
            onMarkCompleted && (
              <button
                type="button"
                onClick={() => onMarkCompleted(booking.id)}
                className="px-3.5 py-2 text-xs font-medium rounded-md bg-[#315C49] text-white hover:bg-[#274b3b] cursor-pointer"
              >
                Mark Completed
              </button>
            )}
        </div>
      </div>

      {/* Key Booking Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        {/* Session Schedule & Participants */}
        <div className="bg-[#F7F8F5] border border-[#789783]/20 rounded-md p-3.5 space-y-2">
          <div className="font-semibold text-[#24332B] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#315C49]" />
            Session &amp; Profile
          </div>
          <div>
            <span className="text-[#24332B]/60">Date &amp; Time:</span>{' '}
            <strong className="text-[#24332B]">
              {formatShortDate(booking.date)} · {booking.time}
            </strong>
          </div>
          <div>
            <span className="text-[#24332B]/60">Duration:</span>{' '}
            <strong className="text-[#24332B]">
              {booking.sessionDurationMinutes || 45} minutes
            </strong>
          </div>
          <div>
            <span className="text-[#24332B]/60">
              {activeRole === 'mentor' ? 'Founder:' : 'Mentor:'}
            </span>{' '}
            <strong className="text-[#24332B]">
              {activeRole === 'mentor'
                ? `${booking.founderName} (${booking.founderBusiness})`
                : booking.mentorName}
            </strong>
          </div>
          {booking.mentorProfile?.location && (
            <div className="text-[#24332B]/70">
              Location: {booking.mentorProfile.location}
            </div>
          )}
        </div>

        {/* Meeting Details */}
        <div className="bg-[#F7F8F5] border border-[#789783]/20 rounded-md p-3.5 space-y-2">
          <div className="font-semibold text-[#24332B] flex items-center gap-1.5">
            {isInPerson ? (
              <MapPin className="w-3.5 h-3.5 text-[#315C49]" />
            ) : (
              <Video className="w-3.5 h-3.5 text-[#315C49]" />
            )}
            Meeting Location &amp; Access
          </div>
          {!booking.meetingMode ? (
            <p className="text-[#24332B]/65">
              Waiting for mentor to accept and share Online or In-person meeting details.
            </p>
          ) : isOnline ? (
            <div className="space-y-1.5">
              <div>
                <span className="text-[#24332B]/60">Mode:</span>{' '}
                <strong className="text-[#24332B]">
                  Online ({booking.meetingPlatform || 'Video Call'})
                </strong>
              </div>
              <div className="break-all text-[#24332B]/80">{booking.meetingUrl}</div>
              {booking.meetingInstructions && (
                <p className="text-[#24332B]/70">
                  Instructions: {booking.meetingInstructions}
                </p>
              )}
              {booking.meetingUrl && (
                <a
                  href={booking.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-1 px-3 py-1.5 rounded-md bg-[#315C49] text-white font-medium hover:bg-[#274b3b]"
                >
                  Join Meeting
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <div>
                <span className="text-[#24332B]/60">Mode:</span>{' '}
                <strong className="text-[#24332B]">In-person Meeting</strong>
              </div>
              <div>
                <strong>{booking.meetingVenueName}</strong>
              </div>
              <div className="text-[#24332B]/80">
                {booking.meetingAddress}, {booking.meetingCity}
              </div>
              {booking.meetingInstructions && (
                <p className="text-[#24332B]/70">
                  Instructions: {booking.meetingInstructions}
                </p>
              )}
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-1 px-3 py-1.5 rounded-md border border-[#315C49]/40 bg-white text-[#315C49] font-medium hover:bg-[#E8EFE9]"
                >
                  Open Map &amp; Directions
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Payment Details */}
        <div className="bg-[#F7F8F5] border border-[#789783]/20 rounded-md p-3.5 space-y-2">
          <div className="font-semibold text-[#24332B] flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-[#315C49]" />
              Payment Details
            </span>
            <StatusBadge
              status={booking.paymentStatus}
              label={payMeta.shortLabel}
            />
          </div>
          <div>
            <span className="text-[#24332B]/60">Session Fee:</span>{' '}
            <strong className="text-[#315C49] text-sm">
              {formatCurrency(booking.sessionPrice)}
            </strong>
          </div>
          <div>
            <span className="text-[#24332B]/60">Transaction ID:</span>{' '}
            <span className="font-mono text-[#24332B]">
              {booking.paymentTransactionId || 'Not paid yet'}
            </span>
          </div>
          {booking.paidAt && (
            <div className="text-[#24332B]/70">
              Paid on: {formatShortDate(booking.paidAt)}
            </div>
          )}
          <p className="text-[11px] text-[#24332B]/65 leading-relaxed">
            {payMeta.description}
          </p>
        </div>
      </div>

      {/* Reschedule & Policy Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="rounded-md border border-[#789783]/20 p-3.5 space-y-1.5">
          <div className="font-semibold text-[#24332B] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#315C49]" />
            Cancellation Policy
          </div>
          <p className="text-[#24332B]/75 leading-relaxed">
            {booking.cancellationPolicy}
          </p>
        </div>

        <div className="rounded-md border border-[#789783]/20 p-3.5 space-y-2">
          <div className="font-semibold text-[#24332B] flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5 text-[#315C49]" />
            Rescheduling &amp; Booking Actions
          </div>
          {booking.rescheduleInfo ? (
            <div className="bg-amber-50 border border-amber-200 rounded p-2.5 text-[11px] text-amber-950 space-y-1">
              <div>
                <strong>Proposal ({booking.rescheduleInfo.status}):</strong> Move to{' '}
                {formatShortDate(booking.rescheduleInfo.requestedDate)} at{' '}
                {booking.rescheduleInfo.requestedTime}
              </div>
              {booking.rescheduleInfo.reason && (
                <div>Reason: {booking.rescheduleInfo.reason}</div>
              )}
              {pendingRescheduleForMe && onDecideReschedule && (
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onDecideReschedule(booking.id, 'approve')}
                    className="px-2.5 py-1 rounded bg-[#315C49] text-white font-medium cursor-pointer"
                  >
                    Approve New Slot
                  </button>
                  <button
                    type="button"
                    onClick={() => onDecideReschedule(booking.id, 'decline')}
                    className="px-2.5 py-1 rounded border border-rose-200 text-rose-800 bg-white font-medium cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>
          ) : (
            <p className="text-[#24332B]/70">
              No reschedule requested. Both founder and mentor can propose a slot change before session completion.
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            {canReschedule && onRequestReschedule && (
              <button
                type="button"
                onClick={() => onRequestReschedule(booking)}
                className="px-3 py-1.5 rounded-md border border-[#315C49]/40 text-[#315C49] font-medium hover:bg-[#E8EFE9] cursor-pointer"
              >
                Request Reschedule
              </button>
            )}
            {canCancel && onCancelBooking && (
              <button
                type="button"
                onClick={() => onCancelBooking(booking)}
                className="px-3 py-1.5 rounded-md border border-rose-200 text-rose-800 font-medium hover:bg-rose-50 cursor-pointer"
              >
                {booking.paymentStatus === 'paid' ? 'Cancel & Refund' : 'Cancel Booking'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Activity Timeline */}
      {Array.isArray(booking.history) && booking.history.length > 0 && (
        <div className="pt-3 border-t border-[#789783]/15 space-y-1.5 text-xs">
          <div className="font-semibold text-[#24332B]/80">Booking Timeline</div>
          <div className="space-y-1 text-[11px] text-[#24332B]/70">
            {booking.history.map((item, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#315C49] capitalize">
                  {item.status.replace(/_/g, ' ')}
                </span>
                <span>· {item.by}:</span>
                <span>{item.note}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
