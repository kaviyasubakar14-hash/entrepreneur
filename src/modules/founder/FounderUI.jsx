import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export function PageHeader({ title, subtitle, badge, action }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[#24332B]">{title}</h1>
          {badge && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#E8EFE9] text-[#315C49] border border-[#DCE4DD]">
              {badge}
            </span>
          )}
        </div>
        {subtitle && <p className="text-sm text-[#5B6B62] mt-1">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function StatCard({ label, value, helper, icon: Icon, tone = 'default' }) {
  const iconBg =
    tone === 'alert'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : tone === 'negative'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : 'bg-[#E8EFE9] text-[#315C49] border-[#DCE4DD]';

  const valueColor =
    tone === 'negative' ? 'text-rose-700' : 'text-[#24332B]';

  return (
    <div className="bg-white border border-[#DCE4DD] rounded-xl p-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-[#5B6B62]">{label}</p>
        <p className={`text-2xl font-semibold tracking-tight mt-1.5 truncate ${valueColor}`}>{value}</p>
        {helper && <p className="text-xs text-[#6B7A71] mt-1">{helper}</p>}
      </div>
      {Icon && (
        <div className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${iconBg}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}

export function StatusBadge({ variant = 'neutral', children }) {
  const styles = {
    primary: 'bg-[#E8EFE9] text-[#315C49] border-[#C9D8CC]',
    secondary: 'bg-[#F0F4F1] text-[#4C6A58] border-[#DCE4DD]',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-rose-50 text-rose-700 border-rose-200',
    neutral: 'bg-[#F7F8F5] text-[#4C5C53] border-[#DCE4DD]'
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap ${
        styles[variant] || styles.neutral
      }`}
    >
      {children}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="bg-white border border-dashed border-[#C9D8CC] rounded-xl px-6 py-12 text-center">
      {Icon && (
        <div className="w-11 h-11 rounded-full bg-[#E8EFE9] text-[#315C49] flex items-center justify-center mx-auto mb-3">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-[#24332B]">{title}</h3>
      {description && <p className="text-sm text-[#5B6B62] mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({ open, title, subtitle, onClose, children, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24332B]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={`bg-white border border-[#DCE4DD] rounded-2xl w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden shadow-xl`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E5ECE6]">
          <div>
            <h2 className="text-lg font-semibold text-[#24332B]">{title}</h2>
            {subtitle && <p className="text-xs text-[#5B6B62] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5B6B62] hover:bg-[#E8EFE9] hover:text-[#24332B] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function FormField({ label, error, required, hint, children }) {
  return (
    <div>
      <label className="block text-xs font-medium text-[#24332B] mb-1.5">
        {label}
        {required && <span className="text-rose-600 ml-0.5">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-[#6B7A71] mt-1">{hint}</p>}
      {error && <p className="text-xs text-rose-600 mt-1">{error}</p>}
    </div>
  );
}

export const inputClass =
  'w-full px-3 py-2 text-sm bg-white border border-[#CBD6CE] rounded-lg text-[#24332B] placeholder:text-[#8A988F] focus:outline-none focus:border-[#315C49] focus:ring-2 focus:ring-[#315C49]/15 transition-colors';

export const primaryBtnClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#315C49] text-white hover:bg-[#264939] disabled:opacity-50 transition-colors cursor-pointer';

export const secondaryBtnClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-white border border-[#CBD6CE] text-[#24332B] hover:bg-[#E8EFE9] transition-colors cursor-pointer';
