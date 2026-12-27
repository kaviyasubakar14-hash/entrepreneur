import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n, {
  CODE_TO_NAME,
  LANGUAGE_STORAGE_KEY,
  NAME_TO_CODE,
  SUPPORTED_LANGUAGES,
  getInitialLanguage,
} from '../i18n/i18n';
import { translateText, translateTexts } from '../services/translationService';
import { apiRequest, getAccessToken } from '../services/apiClient';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const { t } = useTranslation();
  const [language, setLanguageState] = useState(() => getInitialLanguage());
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationError, setTranslationError] = useState('');

  const syncLanguageToBackend = useCallback(async (code) => {
    if (!getAccessToken()) return;
    try {
      await apiRequest('/users/preferences', {
        method: 'PUT',
        body: JSON.stringify({ preferredLanguage: code }),
      });
    } catch {
      // Keep locally selected language if backend/Supabase is temporarily unavailable
    }
  }, []);

  const applyLanguage = useCallback(
    (input, { skipBackendSync = false } = {}) => {
      if (!input) return 'en';
      const normalized = String(input).trim();
      const resolvedCode = SUPPORTED_LANGUAGES.some((l) => l.code === normalized)
        ? normalized
        : NAME_TO_CODE[normalized.toLowerCase()] || 'en';

      setLanguageState(resolvedCode);
      setTranslationError('');
      try {
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, resolvedCode);
      } catch {
        // Ignore storage errors
      }
      if (i18n.language !== resolvedCode) {
        i18n.changeLanguage(resolvedCode);
      }
      document.documentElement.lang = resolvedCode;

      if (!skipBackendSync) {
        syncLanguageToBackend(resolvedCode);
      }
      return resolvedCode;
    },
    [syncLanguageToBackend]
  );

  // Keep <html lang> and i18next synced on mount and across browser tabs
  useEffect(() => {
    document.documentElement.lang = language;
    if (i18n.language !== language) {
      i18n.changeLanguage(language);
    }
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
  }, [language]);

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === LANGUAGE_STORAGE_KEY && event.newValue) {
        if (SUPPORTED_LANGUAGES.some((l) => l.code === event.newValue)) {
          setLanguageState(event.newValue);
          i18n.changeLanguage(event.newValue);
          document.documentElement.lang = event.newValue;
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const translateDynamic = useCallback(
    async (input, targetOverride) => {
      const target = targetOverride || language;
      if (target === 'en') return input;

      setIsTranslating(true);
      setTranslationError('');
      try {
        if (Array.isArray(input)) {
          return await translateTexts(input, target);
        }
        return await translateText(String(input || ''), target);
      } catch (err) {
        setTranslationError(err?.message || t('translation.error'));
        return input;
      } finally {
        setIsTranslating(false);
      }
    },
    [language, t]
  );

  const currentLanguageMeta = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0],
    [language]
  );

  const value = useMemo(
    () => ({
      language,
      languageName: CODE_TO_NAME[language] || 'English',
      currentLanguage: currentLanguageMeta,
      languages: SUPPORTED_LANGUAGES,
      setLanguage: applyLanguage,
      translateDynamic,
      isTranslating,
      translationError,
      clearTranslationError: () => setTranslationError(''),
    }),
    [language, currentLanguageMeta, applyLanguage, translateDynamic, isTranslating, translationError]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
