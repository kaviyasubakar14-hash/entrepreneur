import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, getAccessToken, setAccessToken, setSessionTokens } from './services/apiClient';
import { clearAiUserCache, setActiveAiUserId, wipeLegacyGlobalAiStorage } from './modules/ai/aiService';


const THEME_STORAGE_KEY = 'udyora_theme_v1';

const STORAGE_KEYS = {
  settings: 'udyora_settings_v1',
  inquiries: 'udyora_inquiries_v1',
};

function readPersistedTheme() {
  try {
    const explicit = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (explicit === 'dark' || explicit === 'light') return explicit;
    const raw = window.localStorage.getItem(STORAGE_KEYS.settings);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.theme === 'dark' || parsed?.theme === 'light') return parsed.theme;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

function applyAndPersistTheme(theme) {
  const clean = theme === 'dark' ? 'dark' : 'light';
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, clean);
  } catch {
    // Ignore storage access errors
  }
  const root = document.documentElement;
  if (clean === 'dark') {
    root.classList.add('dark');
    root.setAttribute('data-theme', 'dark');
  } else {
    root.classList.remove('dark');
    root.setAttribute('data-theme', 'light');
  }
}

const LEGACY_KEYS_TO_CLEAR = [
  'udyora_users_v1',
  'udyora_session_v1',
  'udyora_network_v1',
  'udyora_notifications_v1',
];

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Delhi',
  'Gujarat',
  'Haryana',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'West Bengal',
];

export const LANGUAGES = ['English', 'Tamil', 'Telugu', 'Kannada', 'Hindi'];

const LANG_CODE_TO_NAME = {
  en: 'English',
  ta: 'Tamil',
  te: 'Telugu',
  kn: 'Kannada',
  hi: 'Hindi',
};

export const ROLE_LABELS = {
  founder: 'Founder',
  mentor: 'Mentor',
  distributor: 'Distributor',
  admin: 'Admin',
};

export const ROLE_HOME_ROUTE = {
  founder: '/founder-hub',
  mentor: '/mentor-hub',
  distributor: '/distributor-hub',
  admin: '/admin/dashboard',
};

export function isRouteAllowedForRole(pathname, role) {
  const clean = String(pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
  if (!role) return false;
  if (role === 'admin') return true;

  if (clean === '/profile' || clean === '/settings') return true;

  if (clean.startsWith('/founder') || clean.startsWith('/ai')) {
    return role === 'founder';
  }

  if (clean === '/admin' || clean.startsWith('/admin/')) {
    return false;
  }

  if (clean.startsWith('/mentor-hub') || clean === '/mentor/dashboard' || clean === '/mentor/mentees' || clean === '/mentor/earnings') {
    return role === 'mentor';
  }
  if (clean === '/mentor/discover') {
    return role === 'founder';
  }
  if (clean.startsWith('/mentor/bookings') || clean.startsWith('/mentor/sessions')) {
    return role === 'founder' || role === 'mentor';
  }
  if (clean.startsWith('/mentor/profile')) {
    if (String(pathname || '').includes('?id=')) {
      return role === 'founder' || role === 'mentor';
    }
    return role === 'mentor';
  }

  if (clean.startsWith('/distributor-hub') || clean === '/distributor/dashboard' || clean === '/distributor/catalogue' || clean === '/distributor/founders') {
    return role === 'distributor';
  }
  if (clean === '/distributor/discover') {
    return role === 'founder';
  }
  if (clean.startsWith('/distributor/orders') || clean.startsWith('/distributor/order-history')) {
    return role === 'founder' || role === 'distributor';
  }
  if (clean.startsWith('/distributor/profile')) {
    if (String(pathname || '').includes('?id=')) {
      return role === 'founder' || role === 'distributor';
    }
    return role === 'distributor';
  }

  return false;
}

export const UI_TEXT = {
  English: {
    home: 'Home',
    features: 'Features',
    about: 'About',
    contact: 'Contact',
    login: 'Login',
    getStarted: 'Get Started',
    dashboard: 'Dashboard',
    profile: 'Profile',
    settings: 'Settings',
    admin: 'Admin',
    signOut: 'Sign out',
    workspace: 'Workspace',
    modules: 'Platform Modules',
    account: 'Account',
    notifications: 'Notifications',
    noNotifications: 'You are all caught up.',
    markAllRead: 'Mark all read',
    aiGuidance: 'AI Guidance',
    founderHub: 'Founder Hub',
    mentorHub: 'Mentor Hub',
    distributorHub: 'Distributor Hub',
  },
  Tamil: {
    home: 'முகப்பு',
    features: 'அம்சங்கள்',
    about: 'எங்களைப் பற்றி',
    contact: 'தொடர்புக்கு',
    login: 'உள்நுழைக',
    getStarted: 'தொடங்குக',
    dashboard: 'டாஷ்போர்டு',
    profile: 'சுயவிவரம்',
    settings: 'அமைப்புகள்',
    admin: 'நிர்வாகம்',
    signOut: 'வெளியேறு',
    workspace: 'பணியிடம்',
    modules: 'தள தொகுதிகள்',
    account: 'கணக்கு',
    notifications: 'அறிவிப்புகள்',
    noNotifications: 'புதிய அறிவிப்புகள் இல்லை.',
    markAllRead: 'அனைத்தையும் படித்ததாக குறி',
    aiGuidance: 'AI வழிகாட்டல்',
    founderHub: 'நிறுவனர் மையம்',
    mentorHub: 'வழிகாட்டி மையம்',
    distributorHub: 'விநியோகஸ்தர் மையம்',
  },
  Telugu: {
    home: 'హోమ్',
    features: 'ఫీచర్లు',
    about: 'మా గురించి',
    contact: 'సంప్రదించండి',
    login: 'లాగిన్',
    getStarted: 'ప్రారంభించండి',
    dashboard: 'డ్యాష్‌బోర్డ్',
    profile: 'ప్రొఫైల్',
    settings: 'సెట్టింగ్‌లు',
    admin: 'అడ్మిన్',
    signOut: 'సైన్ అవుట్',
    workspace: 'వర్క్‌స్పేస్',
    modules: 'ప్లాట్‌ఫారమ్ మాడ్యూల్స్',
    account: 'ఖాతా',
    notifications: 'నోటిఫికేషన్లు',
    noNotifications: 'కొత్త నోటిఫికేషన్లు లేవు.',
    markAllRead: 'అన్నీ చదివినట్లు గుర్తించు',
    aiGuidance: 'AI మార్గదర్శకత్వం',
    founderHub: 'ఫౌండర్ హబ్',
    mentorHub: 'మెంటార్ హబ్',
    distributorHub: 'డిస్ట్రిబ్యూటర్ హబ్',
  },
  Kannada: {
    home: 'ಮುಖಪುಟ',
    features: 'ವೈಶಿಷ್ಟ್ಯಗಳು',
    about: 'ನಮ್ಮ ಬಗ್ಗೆ',
    contact: 'ಸಂಪರ್ಕಿಸಿ',
    login: 'ಲಾಗಿನ್',
    getStarted: 'ಪ್ರಾರಂಭಿಸಿ',
    dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    profile: 'ಪ್ರೊఫೈಲ್',
    settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
    admin: 'ಆಡಳಿತ',
    signOut: 'ಸೈನ್ ಔಟ್',
    workspace: 'ಕಾರ್ಯಕ್ಷೇತ್ರ',
    modules: 'ವೇದಿಕೆ ಮಾಡ್ಯೂಲ್‌ಗಳು',
    account: 'ಖಾತೆ',
    notifications: 'ಸೂಚನೆಗಳು',
    noNotifications: 'ಹೊಸ ಸೂಚನೆಗಳಿಲ್ಲ.',
    markAllRead: 'ಎಲ್ಲವನ್ನು ಓದಿದಂತೆ ಗುರುತಿಸಿ',
    aiGuidance: 'AI ಮಾರ್ಗದರ್ಶನ',
    founderHub: 'ಸ್ಥಾಪಕರ ಕೇಂದ್ರ',
    mentorHub: 'ಮಾರ್ಗದರ್ಶಕರ ಕೇಂದ್ರ',
    distributorHub: 'ವಿತರಕರ ಕೇಂದ್ರ',
  },
};

const DEFAULT_SETTINGS = {
  theme: 'light',
  language: 'English',
  fontSize: 'md',
  notifications: {
    emailUpdates: true,
    mobileAlerts: true,
    mentorMessages: true,
    fundingAlerts: true,
    distributorInquiries: false,
  },
  privacy: {
    profileVisible: true,
    shareContactWithVerified: false,
    analyticsConsent: true,
  },
};

function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function normalizeMobile(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 10);
}

export function mapBackendUser(p, roleDetails = {}) {
  if (!p?.id) return null;
  const rd = roleDetails || {};
  const role = p.role || 'founder';

  let normalizedDetails = rd;
  if (role === 'founder') {
    normalizedDetails = {
      ...rd,
      businessName: rd.business_name || rd.businessName || '',
      businessStage: rd.business_stage || rd.businessStage || 'Idea',
      industry: rd.business_category || rd.industry || '',
      businessDomain: rd.business_domain || rd.businessDomain || '',
      businessSubdomain: rd.business_subdomain || rd.businessSubdomain || '',
      secondaryDomains: Array.isArray(rd.secondary_domains)
        ? rd.secondary_domains
        : rd.secondaryDomains || [],
      legalStructure: rd.legal_structure || rd.legalStructure || 'Sole Proprietorship',
      businessActivities: Array.isArray(rd.business_activities)
        ? rd.business_activities
        : rd.businessActivities || [],
      annualTurnoverBand: rd.annual_turnover_band || rd.annualTurnoverBand || 'Under ₹12L',
      employeeCount: Number(rd.employee_count ?? rd.employeeCount ?? 0) || 0,
      hasPhysicalPremises: Boolean(rd.has_physical_premises ?? rd.hasPhysicalPremises),
      interstateSales: Boolean(rd.interstate_sales ?? rd.interstateSales),
      sellsOnline: Boolean(rd.sells_online ?? rd.sellsOnline),
      exportsGoodsOrServices: Boolean(rd.exports_goods_or_services ?? rd.exportsGoodsOrServices),
      businessLocation: rd.business_location || rd.businessLocation || '',
      businessDescription: rd.business_description || rd.businessDescription || '',
      productsAndServices: rd.products_and_services || rd.productsAndServices || '',
      fundingRange: rd.funding_range || rd.fundingRange || 'Under ₹5L',
    };
  } else if (role === 'mentor') {
    normalizedDetails = {
      ...rd,
      businessDomain: rd.business_domain || rd.businessDomain || '',
      expertise: rd.expertise || '',
      experienceYears: String(rd.experience ?? rd.experienceYears ?? ''),
      organization: rd.organization || '',
      availability: rd.availability || '',
      location: rd.location || '',
      sessionPrice: Number(rd.session_price ?? rd.sessionPrice ?? 1200) || 1200,
    };
  } else if (role === 'distributor') {
    const catFromStr = String(rd.product_category || rd.productCategory || '').trim();
    const catFromArr = Array.isArray(rd.categories)
      ? rd.categories.map((c) => String(c || '').trim()).filter(Boolean).join(', ')
      : String(rd.categories || '').trim();
    const productsText = Array.isArray(rd.products_distributed)
      ? rd.products_distributed.map((p) => String(p || '').trim()).filter(Boolean).join(', ')
      : Array.isArray(rd.productsDistributed)
        ? rd.productsDistributed.map((p) => String(p || '').trim()).filter(Boolean).join(', ')
        : String(rd.products || '').trim();
    normalizedDetails = {
      ...rd,
      businessDomain: rd.business_domain || rd.businessDomain || '',
      companyName: rd.business_name || rd.businessName || rd.companyName || '',
      region:
        rd.location ||
        rd.region ||
        (Array.isArray(rd.service_locations) ? rd.service_locations.filter(Boolean).join(', ') : '') ||
        (Array.isArray(rd.serviceLocations) ? rd.serviceLocations.filter(Boolean).join(', ') : '') ||
        '',
      categories: catFromStr || catFromArr || '',
      products: productsText,
      networkSize: rd.network_size || rd.networkSize || rd.capacity || '',
    };
  }

  return {
    id: p.id,
    fullName: p.full_name || 'Entrepreneur',
    mobile: p.phone || '',
    email: p.email || '',
    role,
    state: p.state || '',
    district: p.district || '',
    city: p.city || '',
    language: LANG_CODE_TO_NAME[p.preferred_language] || p.preferred_language || 'English',
    bio: p.bio || '',
    verificationStatus: p.verification_status || 'verified',
    mentorProfileId: role === 'mentor' ? rd.id || null : null,
    distributorProfileId: role === 'distributor' ? rd.id || null : null,
    details: normalizedDetails,
    createdAt: p.created_at || new Date().toISOString(),
  };
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const currentUserId = currentUser?.id || null;
  const [authReady, setAuthReady] = useState(() => !getAccessToken());

  const [settings, setSettings] = useState(() => {
    const stored = readStorage(STORAGE_KEYS.settings, null);
    const activeTheme = readPersistedTheme();
    if (!stored) return { ...DEFAULT_SETTINGS, theme: activeTheme };
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      theme: activeTheme,
      notifications: {
        ...DEFAULT_SETTINGS.notifications,
        ...(stored.notifications || {}),
      },
      privacy: {
        ...DEFAULT_SETTINGS.privacy,
        ...(stored.privacy || {}),
      },
    };
  });

  // Notifications strictly backed by Supabase (/api/notifications)
  const [notifications, setNotifications] = useState([]);
  const [serverUnreadCount, setServerUnreadCount] = useState(0);

  const [inquiries, setInquiries] = useState(() =>
    readStorage(STORAGE_KEYS.inquiries, [])
  );

  // Active confirmed business — strictly sourced from Supabase (/api/businesses/active)
  const [activeBusiness, setActiveBusiness] = useState(null);
  const [activeBusinessLoading, setActiveBusinessLoading] = useState(false);

  function mapSupabaseProfile(p, rd = {}) {
    const normalizedDetails =
      p.role === 'founder'
        ? {
            ...rd,
            businessName: rd.business_name || rd.businessName || '',
            businessStage: rd.business_stage || rd.businessStage || 'Idea',
            industry: rd.business_category || rd.industry || '',
            businessDomain: rd.business_domain || rd.businessDomain || '',
            businessSubdomain: rd.business_subdomain || rd.businessSubdomain || '',
            secondaryDomains: Array.isArray(rd.secondary_domains)
              ? rd.secondary_domains
              : rd.secondaryDomains || [],
            legalStructure: rd.legal_structure || rd.legalStructure || 'Sole Proprietorship',
            businessActivities: Array.isArray(rd.business_activities)
              ? rd.business_activities
              : rd.businessActivities || [],
            annualTurnoverBand: rd.annual_turnover_band || rd.annualTurnoverBand || 'Under ₹12L',
            employeeCount: Number(rd.employee_count ?? rd.employeeCount ?? 0) || 0,
            hasPhysicalPremises: Boolean(rd.has_physical_premises ?? rd.hasPhysicalPremises),
            interstateSales: Boolean(rd.interstate_sales ?? rd.interstateSales),
            sellsOnline: Boolean(rd.sells_online ?? rd.sellsOnline),
            exportsGoodsOrServices: Boolean(
              rd.exports_goods_or_services ?? rd.exportsGoodsOrServices
            ),
            businessLocation: rd.business_location || rd.businessLocation || '',
            businessDescription: rd.business_description || rd.businessDescription || '',
            productsAndServices: rd.products_and_services || rd.productsAndServices || '',
            fundingRange: rd.funding_range || rd.fundingRange || 'Under ₹5L',
          }
        : rd;

    return {
      id: p.id,
      fullName: p.full_name || 'Entrepreneur',
      mobile: p.phone || '',
      email: p.email,
      role: p.role || 'founder',
      state: p.state || '',
      district: p.district || '',
      city: p.city || '',
      language: p.preferred_language || 'en',
      bio: p.bio || '',
      verificationStatus: p.verification_status || 'verified',
      details: normalizedDetails,
      createdAt: p.created_at || new Date().toISOString(),
    };
  }

  const refreshActiveBusiness = async () => {
    const token = getAccessToken();
    if (!token) {
      setActiveBusiness(null);
      setActiveBusinessLoading(false);
      return null;
    }
    setActiveBusinessLoading(true);
    try {
      const res = await apiRequest('/businesses/active');
      const biz = res?.business || null;
      setActiveBusiness(biz);
      return biz;
    } catch {
      setActiveBusiness(null);
      return null;
    } finally {
      setActiveBusinessLoading(false);
    }
  };

  const confirmBusiness = async (payload) => {
    if (!getAccessToken()) {
      return {
        ok: false,
        error: 'Please sign in with your Udyora account to confirm and save your business in Supabase.',
      };
    }
    try {
      const res = await apiRequest('/businesses/confirm', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const biz = res?.business || null;
      setActiveBusiness(biz);
      if (biz && currentUserId) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === currentUserId
              ? {
                  ...u,
                  details: {
                    ...(u.details || {}),
                    businessName: biz.business_name,
                    industry: biz.category,
                    businessDescription: biz.description,
                  },
                }
              : u
          )
        );
      }
      return {
        ok: true,
        business: biz,
        duplicateAvoided: Boolean(res?.duplicateAvoided),
      };
    } catch (err) {
      return {
        ok: false,
        error: err?.message || 'Unable to confirm business right now.',
      };
    }
  };

  const updateActiveBusiness = async (businessId, updates) => {
    if (!getAccessToken()) {
      return { ok: false, error: 'Please sign in to update your business.' };
    }
    try {
      const res = await apiRequest(`/businesses/${businessId}`, {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
      const biz = res?.business || null;
      if (biz?.is_active) setActiveBusiness(biz);
      return { ok: true, business: biz };
    } catch (err) {
      return { ok: false, error: err?.message || 'Unable to update business.' };
    }
  };

  const t = UI_TEXT[settings.language] || UI_TEXT.English;

  // Clear stale cross-account prototype storage keys once
  useEffect(() => {
    try {
      LEGACY_KEYS_TO_CLEAR.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore
    }
  }, []);

  // Persist device-independent theme & user-scoped settings without overriding theme on login/logout
  useEffect(() => {
    applyAndPersistTheme(settings.theme);
    const globalStored = readStorage(STORAGE_KEYS.settings, {}) || {};
    writeStorage(STORAGE_KEYS.settings, {
      ...DEFAULT_SETTINGS,
      ...globalStored,
      ...settings,
    });
    if (currentUserId) {
      const scopedKey = `${STORAGE_KEYS.settings}__u_${encodeURIComponent(currentUserId)}`;
      writeStorage(scopedKey, settings);
    }
    document.documentElement.setAttribute('data-font-size', settings.fontSize || 'md');
  }, [settings, currentUserId]);

  // Load saved per-user non-theme preferences when switching accounts (keep chosen UI theme independent of auth)
  useEffect(() => {
    if (!currentUserId) return;
    const scopedKey = `${STORAGE_KEYS.settings}__u_${encodeURIComponent(currentUserId)}`;
    const savedLocal = readStorage(scopedKey, null);
    if (savedLocal) {
      setSettings((prev) => ({
        ...prev,
        fontSize: savedLocal.fontSize || prev.fontSize,
        notifications: { ...DEFAULT_SETTINGS.notifications, ...(savedLocal.notifications || {}) },
        privacy: { ...DEFAULT_SETTINGS.privacy, ...(savedLocal.privacy || {}) },
      }));
    }
  }, [currentUserId]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.inquiries, inquiries);
  }, [inquiries]);


  // Fetch and refresh notifications
  const refreshNotifications = useCallback(async () => {
    if (!getAccessToken()) {
      setNotifications([]);
      setServerUnreadCount(0);
      return [];
    }

    try {
      const res = await apiRequest('/notifications');
      const list = Array.isArray(res?.notifications)
        ? res.notifications
        : [];

      const mapped = list.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        read: Boolean(n.is_read ?? n.read),
        time: n.created_at
          ? new Date(n.created_at).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
            })
          : 'Just now',
      }));

      setNotifications(mapped);

      setServerUnreadCount(
        Number.isFinite(Number(res?.unreadCount))
          ? Number(res.unreadCount)
          : list.filter((n) => !(n.is_read ?? n.read)).length
      );

      return mapped;
    } catch {
      // Preserve current notifications on transient errors
      return [];
    }
  }, []);

  // Keep compatibility with existing notification fetching calls
  const fetchNotifications = refreshNotifications;

  // Listen for notification updates
  useEffect(() => {
    const handler = () => refreshNotifications();

    window.addEventListener('udyora:notifications-updated', handler);

    return () => {
      window.removeEventListener('udyora:notifications-updated', handler);
    };
  }, [refreshNotifications]);

  // Check inventory stock alerts
  const checkStockAlerts = async (items) => {
    if (!getAccessToken()) return null;

    const list = Array.isArray(items) ? items : [items];

    const clean = list
      .filter((it) => it && (it.productId || it.id))
      .map((it) => ({
        productId: String(it.productId || it.id),
        productName: String(it.productName || it.name || 'Product'),
        currentStock: Math.max(
          0,
          Math.floor(Number(it.currentStock ?? it.quantity) || 0)
        ),
      }));

    if (clean.length === 0) return null;

    try {
      const res = await apiRequest('/notifications/check-stock', {
        method: 'POST',
        body: JSON.stringify({ items: clean }),
      });

      await refreshNotifications();
      return res;
    } catch {
      return null;
    }
  };

  // Restore authenticated session from backend on mount
  useEffect(() => {
    const token = getAccessToken();

    if (!token) {
      setActiveBusiness(null);
      setAuthReady(true);
      return;
    }

    let cancelled = false;

    apiRequest('/auth/me')
      .then(async (res) => {
        if (cancelled) return;

        const mapped = mapBackendUser(res?.user, res?.roleDetails);

        if (mapped) {
          setCurrentUser(mapped);
          setUsers((prev) =>
            prev.some((u) => u.id === mapped.id)
              ? prev.map((u) => (u.id === mapped.id ? { ...u, ...mapped } : u))
              : [mapped, ...prev]
          );
          await Promise.all([refreshNotifications(), refreshActiveBusiness()]);
        } else {
          setSessionTokens(null);
          setActiveBusiness(null);
          setCurrentUser(null);
        }
      })
      .catch(() => {
        if (cancelled) return;

        setSessionTokens(null);
        setActiveBusiness(null);
        setCurrentUser(null);
      })
      .finally(() => {
        if (!cancelled) setAuthReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshNotifications]);

  const addNotification = (title, message) => {
    const entry = {
      id: `notif-${Date.now()}`,
      title,
      message,
      created_at: new Date().toISOString(),
      is_read: false,
      read: false,
      notification_type: 'general',
    };
    setNotifications((prev) => [entry, ...prev].slice(0, 30));
    setServerUnreadCount((c) => c + 1);
  };

  const markAllNotificationsRead = async () => {
    setNotifications((prev) =>
      prev.map((n) => ({
        ...n,
        read: true,
        is_read: true,
      }))
    );

    setServerUnreadCount(0);

    if (getAccessToken()) {
      try {
        await apiRequest('/notifications/read-all', {
          method: 'PUT',
        });

        await refreshNotifications();
      } catch {
        // Keep optimistic state if the request fails
      }
    }
  };

  const markNotificationRead = async (id) => {
    const target = notifications.find((n) => n.id === id);
    const wasUnread = target && !target.is_read && !target.read;
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true, is_read: true } : n))
    );

    // Mark individual notification as read
    if (wasUnread) {
      setServerUnreadCount((c) => Math.max(0, c - 1));
    }

    if (getAccessToken() && target && !String(id).startsWith('notif-')) {
      try {
        await apiRequest(`/notifications/${id}/read`, {
          method: 'PUT',
        });
        await refreshNotifications();
      } catch {
        // Keep optimistic state
      }
    }
  };

  // Keep notification bell live without full page refresh
  useEffect(() => {
    if (!currentUserId || !getAccessToken()) {
      setNotifications([]);
      setServerUnreadCount(0);
      return;
    }

    refreshNotifications();

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshNotifications();
      }
    }, 15000);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        refreshNotifications();
      }
    };

    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [currentUserId, activeBusiness?.business_id, refreshNotifications]);

  // Register user using existing backend authentication
  const register = async (payload) => {
    try {
      const mobile = normalizeMobile(payload.mobile);

      const res = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: payload.fullName,
          mobile,
          email: payload.email,
          password: payload.password,
          role: payload.role,
          state: payload.state,
          district: payload.district,
          city: payload.city,
          preferredLanguage: payload.language || 'English',
          bio: payload.bio || '',
          details: payload.details || {},
        }),
      });

      if (res?.session?.access_token) {
        setSessionTokens(res.session);
      }

      const mapped = mapBackendUser(res.user, res.roleDetails);

      setCurrentUser(mapped);
      setActiveBusiness(null);
      if (mapped) {
        setUsers((prev) =>
          prev.some((u) => u.id === mapped.id)
            ? prev.map((u) => (u.id === mapped.id ? { ...u, ...mapped } : u))
            : [mapped, ...prev]
        );
      }

      if (mapped?.language && UI_TEXT[mapped.language]) {
        setSettings((prev) => ({
          ...prev,
          language: mapped.language,
        }));
      }

      fetchNotifications();

      return { ok: true, user: mapped };
    } catch (err) {
      return {
        ok: false,
        errorCode: err?.code || null,
        error: err?.message || 'Unable to register account. Please try again.',
      };
    }
  };

  const login = async (identifierInput, password, expectedRole = '') => {
    const raw = String(identifierInput || '').trim();
    const cleanExpectedRole = String(expectedRole || '').trim().toLowerCase();
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: raw,
          password,
          ...(cleanExpectedRole ? { role: cleanExpectedRole } : {}),
        }),
      });

      const mapped = mapBackendUser(res.user, res.roleDetails);
      if (cleanExpectedRole && mapped?.role && mapped.role !== cleanExpectedRole) {
        setSessionTokens(null);
        const actualLabel = ROLE_LABELS[mapped.role] || mapped.role;
        const expectedLabel = ROLE_LABELS[cleanExpectedRole] || cleanExpectedRole;
        return {
          ok: false,
          errorCode: 'roleMismatch',
          error: `This account is registered as a ${actualLabel}, not a ${expectedLabel}. Please select "${actualLabel}" above to sign in.`,
        };
      }

      if (res?.session?.access_token) {
        setSessionTokens(res.session);
      }
      if (mapped) {
        setUsers((prev) =>
          prev.some((u) => u.id === mapped.id)
            ? prev.map((u) => (u.id === mapped.id ? { ...u, ...mapped } : u))
            : [mapped, ...prev]
        );
      }
      setCurrentUser(mapped);
      if (mapped?.language && UI_TEXT[mapped.language]) {
        setSettings((prev) => ({
          ...prev,
          language: mapped.language,
        }));
      }
      await Promise.all([refreshNotifications(), refreshActiveBusiness()]);
      return { ok: true, user: mapped };
    } catch (err) {
      return {
        ok: false,
        errorCode: err?.code || null,
        error: err?.message || 'Invalid email address or password.',
      };
    }
  };

  const logout = () => {
    const previousUserId = currentUserId;
    const token = getAccessToken();
    if (token) {
      apiRequest('/auth/logout', { method: 'POST' }).catch(() => {});
      setSessionTokens(null);
    }

    clearAiUserCache(previousUserId);
    setActiveAiUserId('');
    setActiveBusiness(null);
    setCurrentUser(null);
    setUsers([]);
    setNotifications([]);
    setServerUnreadCount(0);
  };

  // Wipe legacy unscoped AI localStorage keys once on app mount
  useEffect(() => {
    wipeLegacyGlobalAiStorage();
  }, []);

  // Keep active AI cache namespace synchronized with authenticated user
  useEffect(() => {
    setActiveAiUserId(currentUserId || '');
  }, [currentUserId]);

  const resetPasswordByMobile = async (mobileInput, newPassword) => {
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          mobile: normalizeMobile(mobileInput),
          newPassword,
        }),
      });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        errorCode: err?.code || null,
        error: err?.message || 'Password reset failed.',
      };
    }
  };

  const deleteAccount = (userId) => {
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    if (currentUserId === userId) {
      setCurrentUser(null);
    }
  };


  const updateProfile = async (userId, updates) => {
    if (!currentUser || currentUser.id !== userId) {
      return { ok: false, error: 'Unauthorized profile update.' };
    }
    try {
      const res = await apiRequest('/users/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: updates.fullName,
          phone: updates.mobile,
          email: updates.email,
          state: updates.state,
          district: updates.district,
          city: updates.city,
          bio: updates.bio,
          preferredLanguage: updates.language,
        }),
      });

      let updatedRoleDetails = currentUser.details || {};
      if (updates.details) {
        const mergedDetails = { ...(currentUser.details || {}), ...updates.details };
        if (currentUser.role === 'founder') {
          const fpRes = await apiRequest('/compliance/profile', {
            method: 'PUT',
            body: JSON.stringify(mergedDetails),
          });
          updatedRoleDetails = fpRes?.profile || mergedDetails;
        } else if (currentUser.role === 'mentor') {
          const mRes = await apiRequest('/mentors/me', {
            method: 'PUT',
            body: JSON.stringify(mergedDetails),
          });
          updatedRoleDetails = mRes?.mentor || mergedDetails;
        } else if (currentUser.role === 'distributor') {
          const dRes = await apiRequest('/distributors/me', {
            method: 'PUT',
            body: JSON.stringify(mergedDetails),
          });
          updatedRoleDetails = dRes?.distributor || mergedDetails;
        }
      }

      const mapped = mapBackendUser(res.profile, updatedRoleDetails);
      setCurrentUser(mapped);
      if (updates.language && UI_TEXT[updates.language]) {
        setSettings((prev) => ({ ...prev, language: updates.language }));
      }
      return { ok: true, user: mapped };
    } catch (err) {
      return { ok: false, error: err.message || 'Unable to save profile.' };
    }
  };

  const changePassword = async (_userId, currentPassword, newPassword) => {
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message || 'Unable to update password.' };
    }
  };

  const refreshAdminUsers = useCallback(async () => {
    if (currentUser?.role !== 'admin') return;
    try {
      const res = await apiRequest('/users/admin');
      const mappedList = (res.users || []).map((u) => mapBackendUser(u, u.roleDetails)).filter(Boolean);
      setUsers(mappedList);
    } catch {
      // Ignore transient error
    }
  }, [currentUser?.role]);

  useEffect(() => {
    if (currentUser?.role === 'admin') {
      refreshAdminUsers();
    }
  }, [currentUser?.role, refreshAdminUsers]);

  const updateVerificationStatus = async (userId, status) => {
    try {
      await apiRequest(`/users/admin/${userId}/verification`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, verificationStatus: status } : u))
      );
      addNotification('Verification status updated', `Account marked as ${status}.`);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const updateSettings = (patch) => {
    setSettings((prev) => ({
      ...prev,
      ...patch,
      notifications: patch.notifications
        ? { ...prev.notifications, ...patch.notifications }
        : prev.notifications,
      privacy: patch.privacy ? { ...prev.privacy, ...patch.privacy } : prev.privacy,
    }));

    if (patch?.theme && (patch.theme === 'light' || patch.theme === 'dark') && getAccessToken()) {
      apiRequest('/users/preferences', {
        method: 'PUT',
        body: JSON.stringify({ preferredTheme: patch.theme }),
      }).catch(() => {});
    }
  };

  const resetDemoData = () => {
    setSettings((prev) => ({ ...DEFAULT_SETTINGS, theme: prev.theme || readPersistedTheme() }));
    setInquiries([]);
  };

  const submitInquiry = (payload) => {
    const item = {
      id: `inq-${Date.now()}`,
      ...payload,
      createdAt: new Date().toISOString(),
    };
    setInquiries((prev) => [item, ...prev]);
    addNotification('Inquiry recorded', `Your message "${payload.subject}" was recorded.`);
    return item;
  };

  const clearInquiries = () => setInquiries([]);


  const value = useMemo(
    () => ({
      users,
      currentUser,
      currentUserId,
      activeBusiness,
      activeBusinessLoading,
      refreshActiveBusiness,
      confirmBusiness,
      updateActiveBusiness,

      authReady,
      settings,
      t,
      notifications,
      refreshNotifications,
      fetchNotifications,
      checkStockAlerts,

      inquiries,

      unreadCount: getAccessToken()
        ? serverUnreadCount
        : notifications.filter((n) => !n.read && !n.is_read).length,

      register,
      login,
      logout,
      resetPasswordByMobile,
      updateProfile,
      changePassword,
      updateVerificationStatus,
      refreshAdminUsers,
      updateSettings,
      deleteAccount,
      resetDemoData,

      markAllNotificationsRead,
      markNotificationRead,
      submitInquiry,
      clearInquiries,
    }),
    [
      users,
      currentUser,
      currentUserId,
      activeBusiness,
      activeBusinessLoading,
      refreshActiveBusiness,
      confirmBusiness,
      updateActiveBusiness,
      authReady,
      settings,
      t,
      notifications,
      refreshNotifications,
      fetchNotifications,
      checkStockAlerts,
      inquiries,
      serverUnreadCount,
      refreshAdminUsers,
    ]
  );


  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
