import { API_BASE } from './apiClient.js';

const CACHE_KEY = 'udyora_translation_cache_v1';
const MAX_CACHE_SIZE = 500;

const memoryCache = new Map();
const inFlightRequests = new Map();

function loadPersistentCache() {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      Object.entries(parsed).forEach(([k, v]) => {
        if (typeof v === 'string') memoryCache.set(k, v);
      });
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistCache() {
  try {
    const entries = Array.from(memoryCache.entries()).slice(-MAX_CACHE_SIZE);
    const obj = Object.fromEntries(entries);
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage quota errors
  }
}

loadPersistentCache();

function buildCacheKey(targetLanguage, text) {
  return `${targetLanguage}::${text}`;
}

export function getCachedTranslation(text, targetLanguage) {
  if (!text || targetLanguage === 'en') return text;
  return memoryCache.get(buildCacheKey(targetLanguage, text)) ?? null;
}

/**
 * Translates an array of dynamic UI strings via the secure backend endpoint (/api/translate).
 * API keys are kept strictly on the backend in server/.env.
 */
export async function translateTexts(texts, targetLanguage) {
  if (!Array.isArray(texts) || texts.length === 0) {
    return [];
  }

  if (targetLanguage === 'en') {
    return texts;
  }

  const results = new Array(texts.length);
  const missingIndexes = [];
  const missingValues = [];

  for (let i = 0; i < texts.length; i++) {
    const item = typeof texts[i] === 'string' ? texts[i] : '';
    if (!item.trim()) {
      results[i] = item;
      continue;
    }
    const cached = getCachedTranslation(item, targetLanguage);
    if (cached !== null) {
      results[i] = cached;
    } else {
      missingIndexes.push(i);
      missingValues.push(item);
    }
  }

  if (missingValues.length === 0) {
    return results;
  }

  const dedupeKey = `${targetLanguage}::${JSON.stringify(missingValues)}`;
  let requestPromise = inFlightRequests.get(dedupeKey);

  if (!requestPromise) {
    requestPromise = fetch(`${API_BASE}/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        texts: missingValues,
        targetLanguage,
      }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Translation failed (${res.status})`);
        }
        if (!Array.isArray(data.translations) || data.translations.length !== missingValues.length) {
          throw new Error('Invalid translation response.');
        }
        return data.translations;
      })
      .finally(() => {
        inFlightRequests.delete(dedupeKey);
      });

    inFlightRequests.set(dedupeKey, requestPromise);
  }

  const translatedList = await requestPromise;
  for (let j = 0; j < missingIndexes.length; j++) {
    const idx = missingIndexes[j];
    const sourceText = missingValues[j];
    const translated = translatedList[j] || sourceText;
    results[idx] = translated;
    memoryCache.set(buildCacheKey(targetLanguage, sourceText), translated);
  }

  persistCache();
  return results;
}

export async function translateText(text, targetLanguage) {
  if (!text || targetLanguage === 'en') return text;
  const [translated] = await translateTexts([text], targetLanguage);
  return translated ?? text;
}
