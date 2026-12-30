import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  X,
} from 'lucide-react';

export function UdyoraLogo({
  compact = false,
  size = 'md',
  stacked = false,
  className = '',
}) {
  const boxSize = {
    sm: 'h-7 w-7 rounded-md',
    md: 'h-9 w-9 rounded-lg',
    lg: 'h-12 w-12 rounded-xl',
    xl: 'h-20 w-20 sm:h-24 sm:w-24 rounded-2xl',
  }[size] || 'h-9 w-9 rounded-lg';

  const textSize = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-xl',
    xl: 'text-2xl',
  }[size] || 'text-lg';

  return (
    <span
      className={`inline-flex items-center select-none ${
        stacked ? 'flex-col gap-2 text-center' : 'gap-2.5'
      } ${className}`}
    >
      <span
        className={`flex shrink-0 items-center justify-center overflow-hidden border bg-white shadow-xs ${boxSize}`}
        style={{ borderColor: 'var(--border)' }}
      >
        <img
          src="/assets/icon.jpeg"
          alt="Udyora Logo"
          className="h-full w-full object-contain"
          loading="eager"
          decoding="async"
        />
      </span>
      {!compact && (
        <span
          className={`font-display font-semibold tracking-tight ${textSize}`}
          style={{ color: 'var(--text)' }}
        >
          Udyora
        </span>
      )}
    </span>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}) {
  const sizeClass = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-5 py-3 text-[0.95rem]',
  }[size];

  const variantStyle = {
    primary: {
      backgroundColor: 'var(--primary)',
      color: 'var(--primary-text)',
      borderColor: 'var(--primary)',
    },
    secondary: {
      backgroundColor: 'var(--surface)',
      color: 'var(--text)',
      borderColor: 'var(--border-strong)',
    },
    soft: {
      backgroundColor: 'var(--soft-green)',
      color: 'var(--primary)',
      borderColor: 'transparent',
    },
    ghost: {
      backgroundColor: 'transparent',
      color: 'var(--text-muted)',
      borderColor: 'transparent',
    },
    danger: {
      backgroundColor: 'var(--danger-bg)',
      color: 'var(--danger)',
      borderColor: 'transparent',
    },
  }[variant];

  return (
    <button
      type={type}
      style={variantStyle}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border font-medium transition-opacity duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer whitespace-nowrap ${sizeClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Field({ label, htmlFor, error, hint, required, children }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-sm font-medium"
          style={{ color: 'var(--text)' }}
        >
          {label}
          {required && (
            <span className="ml-0.5" style={{ color: 'var(--danger)' }}>
              *
            </span>
          )}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const inputBaseClass =
  'w-full rounded-lg border px-3.5 py-2.5 text-sm outline-none transition-colors duration-150 placeholder:opacity-60';

export function Input({ error, className = '', type = 'text', ...props }) {
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const resolvedType = isPassword ? (showPassword ? 'text' : 'password') : type;

  return (
    <div className="relative">
      <input
        type={resolvedType}
        style={{
          backgroundColor: 'var(--surface)',
          color: 'var(--text)',
          borderColor: error ? 'var(--danger)' : 'var(--border-strong)',
        }}
        className={`${inputBaseClass} ${isPassword ? 'pr-10' : ''} ${className}`}
        {...props}
      />
      {isPassword && (
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
          aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded cursor-pointer"
          style={{ color: 'var(--text-subtle)' }}
        >
          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}

export function Select({ error, className = '', children, ...props }) {
  return (
    <select
      style={{
        backgroundColor: 'var(--surface)',
        color: 'var(--text)',
        borderColor: error ? 'var(--danger)' : 'var(--border-strong)',
      }}
      className={`${inputBaseClass} cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({ error, className = '', rows = 4, ...props }) {
  return (
    <textarea
      rows={rows}
      style={{
        backgroundColor: 'var(--surface)',
        color: 'var(--text)',
        borderColor: error ? 'var(--danger)' : 'var(--border-strong)',
      }}
      className={`${inputBaseClass} resize-y ${className}`}
      {...props}
    />
  );
}

export function Badge({ tone = 'neutral', children, className = '' }) {
  const styles = {
    neutral: {
      backgroundColor: 'var(--surface-subtle)',
      color: 'var(--text-muted)',
      borderColor: 'var(--border)',
    },
    green: {
      backgroundColor: 'var(--soft-green)',
      color: 'var(--success)',
      borderColor: 'transparent',
    },
    amber: {
      backgroundColor: 'var(--warning-bg)',
      color: 'var(--warning)',
      borderColor: 'transparent',
    },
    red: {
      backgroundColor: 'var(--danger-bg)',
      color: 'var(--danger)',
      borderColor: 'transparent',
    },
    info: {
      backgroundColor: 'var(--info-bg)',
      color: 'var(--info)',
      borderColor: 'transparent',
    },
  }[tone];

  return (
    <span
      style={styles}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${className}`}
    >
      {children}
    </span>
  );
}

export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        {eyebrow && (
          <p
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: 'var(--primary)' }}
          >
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-semibold sm:text-[1.7rem]" style={{ color: 'var(--text)' }}>
          {title}
        </h1>
        {description && (
          <p className="max-w-2xl text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function Alert({ tone = 'info', title, children, onClose, className = '' }) {
  const config = {
    info: {
      bg: 'var(--info-bg)',
      color: 'var(--info)',
      Icon: Info,
    },
    success: {
      bg: 'var(--success-bg)',
      color: 'var(--success)',
      Icon: CheckCircle2,
    },
    warning: {
      bg: 'var(--warning-bg)',
      color: 'var(--warning)',
      Icon: AlertCircle,
    },
    error: {
      bg: 'var(--danger-bg)',
      color: 'var(--danger)',
      Icon: AlertCircle,
    },
  }[tone];

  const Icon = config.Icon;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      style={{ backgroundColor: config.bg, color: config.color }}
      className={`flex items-start gap-3 rounded-lg px-4 py-3 text-sm ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div className="leading-relaxed opacity-95">{children}</div>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss message"
          className="rounded p-0.5 opacity-75 hover:opacity-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5">
      <div className="space-y-0.5">
        <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
          {label}
        </p>
        {description && (
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        style={{
          backgroundColor: checked ? 'var(--primary)' : 'var(--border-strong)',
        }}
        className="relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 cursor-pointer"
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-150 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center"
      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border-strong)' }}
    >
      {Icon && (
        <div
          className="mb-3 flex h-11 w-11 items-center justify-center rounded-full"
          style={{ backgroundColor: 'var(--soft-green)', color: 'var(--primary)' }}
        >
          <Icon className="h-5 w-5" />
        </div>
      )}
      <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
        {title}
      </h3>
      {description && (
        <p className="mt-1 max-w-md text-sm" style={{ color: 'var(--text-muted)' }}>
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, description, children, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const modalNode = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div
        className={`relative z-10 w-full ${maxWidth} rounded-xl border p-6 popover-shadow max-h-[85vh] overflow-y-auto`}
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
              {title}
            </h2>
            {description && (
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 hover:opacity-75 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
}
