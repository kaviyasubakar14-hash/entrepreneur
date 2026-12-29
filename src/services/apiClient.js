const TOKEN_STORAGE_KEY = 'udyora_access_token';
const REFRESH_TOKEN_STORAGE_KEY = 'udyora_refresh_token';
export const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

let activeRefreshPromise = null;

export function getAccessToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function getRefreshToken() {
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setAccessToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function setSessionTokens(session) {
  try {
    if (session?.access_token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, session.access_token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    if (session?.refresh_token) {
      window.localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, session.refresh_token);
    } else if (!session) {
      window.localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

async function tryRefreshSession() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  if (!activeRefreshPromise) {
    activeRefreshPromise = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json().catch(() => ({}));
        if (data?.session?.access_token) {
          setSessionTokens(data.session);
          return data.session.access_token;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        activeRefreshPromise = null;
      });
  }

  return activeRefreshPromise;
}

export async function apiRequest(path, options = {}, _retried = false) {
  const token = getAccessToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  // Automatically refresh an expired Supabase access token once and retry
  if (
    response.status === 401 &&
    !_retried &&
    path !== '/auth/login' &&
    path !== '/auth/register' &&
    path !== '/auth/refresh' &&
    getRefreshToken()
  ) {
    const newAccessToken = await tryRefreshSession();
    if (newAccessToken) {
      return apiRequest(path, options, true);
    }
  }

  if (!response.ok) {
    const fallbackMsg =
      !data?.error && [500, 502, 503, 504].includes(response.status)
        ? 'Cannot reach the Udyora backend server right now. Please wait a moment and try again.'
        : `Request failed (${response.status})`;
    const error = new Error(data?.error || fallbackMsg);
    error.status = response.status;
    error.code = data?.errorCode || null;
    error.payload = data;
    throw error;
  }
  return data;
}
