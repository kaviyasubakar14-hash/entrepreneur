import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import ta from './ta.json';
import te from './te.json';
import kn from './kn.json';
import hi from './hi.json';

export const LANGUAGE_STORAGE_KEY = 'udyora_language';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English', shortLabel: 'English' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', shortLabel: 'தமிழ்' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', shortLabel: 'తెలుగు' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', shortLabel: 'ಕನ್ನಡ' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', shortLabel: 'हिन्दी' },
];

export const CODE_TO_NAME = Object.fromEntries(
  SUPPORTED_LANGUAGES.map((l) => [l.code, l.name])
);

export const NAME_TO_CODE = Object.fromEntries(
  SUPPORTED_LANGUAGES.map((l) => [l.name.toLowerCase(), l.code])
);

export function getInitialLanguage() {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored && SUPPORTED_LANGUAGES.some((l) => l.code === stored)) {
      return stored;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'en';
}

const resources = {
  en: { translation: en },
  ta: { translation: ta },
  te: { translation: te },
  kn: { translation: kn },
  hi: { translation: hi },
};

i18n.use(initReactI18next).init({
  resources,
  lng: getInitialLanguage(),
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
  returnEmptyString: false,
});

export default i18n;
