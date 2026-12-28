import { createUserSupabaseClient, isSupabaseConfigured, supabaseAdmin } from '../config/supabase.js';

export function extractBearerToken(req) {
  const header = req.headers.authorization || req.headers.Authorization || '';
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token || null;
}

function isTransientAuthError(error) {
  if (!error) return false;
  const msg = String(error.message || '');
  return (
    error.name === 'AuthRetryableFetchError' ||
    error.status === 0 ||
    error.status >= 500 ||
    /fetch failed|network|timeout|ECONNRESET|ETIMEDOUT|UND_ERR/i.test(msg)
  );
}

async function verifyTokenWithRetry(token) {
  let result = await supabaseAdmin.auth.getUser(token);
  if (result.error && isTransientAuthError(result.error)) {
    await new Promise((r) => setTimeout(r, 250));
    result = await supabaseAdmin.auth.getUser(token);
  }
  return result;
}

/**
 * Verifies the Supabase Auth JWT and attaches:
 * - req.user (auth user object)
 * - req.profile (matching row from public.profiles, if present)
 * - req.accessToken
 * - req.db (user-scoped Supabase client)
 */
export async function requireAuth(req, res, next) {
  try {
    if (!isSupabaseConfigured() || !supabaseAdmin) {
      return res.status(503).json({
        error: 'Supabase backend is not configured. Check backend/.env.',
      });
    }

    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        error: 'Authentication required. Please log in again.',
        errorCode: 'missingToken',
      });
    }

    const { data, error } = await verifyTokenWithRetry(token);
    if (error) {
      console.warn('[authMiddleware] getUser error:', error.name, error.status, error.message);
      if (isTransientAuthError(error)) {
        return res.status(503).json({
          error: 'Temporary connection issue verifying your session. Please try again in a moment.',
          errorCode: 'authUnavailable',
        });
      }
      return res.status(401).json({
        error: 'Invalid or expired session token. Please log in again.',
        errorCode: 'invalidToken',
      });
    }

    if (!data?.user) {
      return res.status(401).json({
        error: 'Invalid or expired session token. Please log in again.',
        errorCode: 'invalidToken',
      });
    }

    req.user = data.user;
    req.accessToken = token;
    req.db = createUserSupabaseClient(token);

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();

    req.profile = profile || null;
    return next();
  } catch (err) {
    console.error('[authMiddleware] unexpected error:', err?.message || err);
    return res.status(503).json({
      error: 'Temporary connection issue verifying your session. Please try again.',
      errorCode: 'authUnavailable',
    });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    const role = req.profile?.role || req.user?.user_metadata?.role;
    if (!role || !allowedRoles.includes(role)) {
      return res.status(403).json({
        error: 'You do not have permission to perform this action.',
      });
    }
    return next();
  };
}
