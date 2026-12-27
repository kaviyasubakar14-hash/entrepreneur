import { createUserSupabaseClient, isSupabaseConfigured, supabaseAdmin } from '../config/supabase.js';

export function extractBearerToken(req) {
  const header = req.headers.authorization || req.headers.Authorization || '';
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token || null;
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
        error: 'Authentication required. Missing Bearer token.',
      });
    }

    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({
        error: 'Invalid or expired session token. Please log in again.',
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
    console.error('[authMiddleware] error:', err?.message || err);
    return res.status(500).json({ error: 'Authentication verification failed.' });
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
