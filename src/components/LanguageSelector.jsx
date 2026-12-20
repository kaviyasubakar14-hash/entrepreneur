import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Languages, Loader2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function LanguageSelector({ onChangeLanguage, className = '', align = 'right' }) {
  const { language, currentLanguage, languages, setLanguage, isTranslating } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleSelect = (code) => {
    setLanguage(code);
    if (onChangeLanguage) {
      onChangeLanguage(code);
    }
    setOpen(false);
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Select language (current: ${currentLanguage.name})`}
        className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-sm font-medium transition-colors hover:opacity-90 cursor-pointer whitespace-nowrap"
        style={{
          backgroundColor: open ? 'var(--soft-green)' : 'var(--surface)',
          borderColor: open ? 'var(--primary)' : 'var(--border)',
          color: open ? 'var(--primary)' : 'var(--text)',
        }}
      >
        {isTranslating ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" style={{ color: 'var(--primary)' }} />
        ) : (
          <Languages className="h-4 w-4 shrink-0" style={{ color: 'var(--primary)' }} />
        )}
        <span className="max-w-[78px] truncate text-xs sm:max-w-none sm:text-sm">
          {currentLanguage.nativeName}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          style={{ color: 'var(--text-subtle)' }}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Language options"
          className={`absolute ${
            align === 'left' ? 'left-0' : 'right-0'
          } mt-2 w-48 rounded-xl border p-1.5 popover-shadow z-40`}
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          {languages.map((lang) => {
            const isSelected = lang.code === language;
            return (
              <button
                key={lang.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => handleSelect(lang.code)}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer"
                style={{
                  backgroundColor: isSelected ? 'var(--soft-green)' : 'transparent',
                  color: isSelected ? 'var(--primary)' : 'var(--text)',
                  fontWeight: isSelected ? 600 : 500,
                }}
              >
                <span className="flex flex-col leading-tight">
                  <span>{lang.nativeName}</span>
                  {lang.code !== 'en' && (
                    <span
                      className="text-[11px] font-normal"
                      style={{ color: isSelected ? 'var(--primary)' : 'var(--text-subtle)' }}
                    >
                      {lang.name}
                    </span>
                  )}
                </span>
                {isSelected && (
                  <Check className="h-4 w-4 shrink-0" style={{ color: 'var(--primary)' }} />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
