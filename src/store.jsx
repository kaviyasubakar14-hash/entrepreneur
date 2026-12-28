import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, getAccessToken, setAccessToken, setSessionTokens } from './services/apiClient';
import { clearAiUserCache, setActiveAiUserId, wipeLegacyGlobalAiStorage } from './modules/ai/aiService';

const STORAGE_KEYS = {
  users: 'udyora_users_v1',
  session: 'udyora_session_v1',
  settings: 'udyora_settings_v1',
  notifications: 'udyora_notifications_v1',
  inquiries: 'udyora_inquiries_v1',
};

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

export const ROLE_LABELS = {
  founder: 'Founder',
  mentor: 'Mentor',
  distributor: 'Distributor',
  admin: 'Admin',
};

export const ROLE_HOME_ROUTE = {
  founder: '/founder-hub',
  mentor: '/founder-hub',
  distributor: '/founder-hub',
  admin: '/founder-hub',
};

// Concise UI strings for key navigation & shell controls so language preference gives live feedback.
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
    profile: 'ಪ್ರೊಫೈಲ್',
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

const SEEDED_USERS = [
  {
    id: 'usr-admin-1',
    fullName: 'Kaviya Raman',
    mobile: '9000000000',
    email: 'kaviya.admin@udyora.example',
    password: 'admin123',
    role: 'admin',
    state: 'Tamil Nadu',
    district: 'Chennai',
    city: 'Chennai',
    language: 'English',
    bio: 'Platform foundation lead overseeing user onboarding and verification workflows.',
    verificationStatus: 'verified',
    details: {
      organization: 'Udyora Platform Team',
      department: 'Operations & Governance',
    },
    createdAt: '2026-09-12T09:00:00.000Z',
  },
  {
    id: 'usr-founder-1',
    fullName: 'Arjun Nair',
    mobile: '9876543210',
    email: 'arjun.nair@udyora.example',
    password: 'demo1234',
    role: 'founder',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    city: 'Bengaluru',
    language: 'English',
    bio: 'First-time founder building a regional millet snacks brand sourced directly from farmers.',
    verificationStatus: 'verified',
    details: {
      businessName: 'Deccan Grain Foods',
      businessStage: 'Early Stage',
      industry: 'Food & Beverages',
      businessDomain: 'food_beverages',
      businessSubdomain: 'Packaged Foods & Snacks',
      secondaryDomains: ['agriculture_produce'],
      legalStructure: 'Sole Proprietorship',
      annualTurnoverBand: 'Under ₹12L',
      employeeCount: 3,
      hasPhysicalPremises: true,
      sellsOnline: true,
      interstateSales: false,
      exportsGoodsOrServices: false,
      fundingRange: '₹5L – ₹25L',
    },
    createdAt: '2026-10-03T10:30:00.000Z',
  },
  {
    id: 'usr-founder-2',
    fullName: 'Priya Dharshini',
    mobile: '9840123456',
    email: 'priya.d@udyora.example',
    password: 'demo1234',
    role: 'founder',
    state: 'Tamil Nadu',
    district: 'Coimbatore',
    city: 'Coimbatore',
    language: 'Tamil',
    bio: 'Launching eco-friendly packaging solutions for D2C home care brands.',
    verificationStatus: 'verified',
    details: {
      businessName: 'GreenFold Packs',
      businessStage: 'Idea',
      industry: 'Manufacturing & Wholesale',
      businessDomain: 'manufacturing',
      businessSubdomain: 'Sustainable / Eco Manufacturing',
      secondaryDomains: [],
      legalStructure: 'Partnership',
      annualTurnoverBand: 'Under ₹12L',
      employeeCount: 6,
      hasPhysicalPremises: true,
      sellsOnline: false,
      interstateSales: true,
      exportsGoodsOrServices: false,
      fundingRange: 'Under ₹5L',
    },
    createdAt: '2026-11-11T14:15:00.000Z',
  },
  {
    id: 'usr-mentor-1',
    fullName: 'Meenakshi Sundaram',
    mobile: '9876543211',
    email: 'meenakshi.s@udyora.example',
    password: 'demo1234',
    role: 'mentor',
    state: 'Tamil Nadu',
    district: 'Madurai',
    city: 'Madurai',
    language: 'Tamil',
    bio: 'Advises early-stage consumer brands on pricing, unit economics, and retail readiness.',
    verificationStatus: 'pending',
    details: {
      expertise: 'Finance & Unit Economics',
      experienceYears: '12',
      organization: 'Southern MSME Advisory',
      availability: 'Weekends (4 hrs/week)',
    },
    createdAt: '2026-11-19T08:45:00.000Z',
  },
  {
    id: 'usr-mentor-2',
    fullName: 'Raghavendra Rao',
    mobile: '9885011223',
    email: 'raghavendra.r@udyora.example',
    password: 'demo1234',
    role: 'mentor',
    state: 'Telangana',
    district: 'Hyderabad',
    city: 'Hyderabad',
    language: 'Telugu',
    bio: 'Former FMCG regional head helping first-time founders prepare for institutional funding.',
    verificationStatus: 'verified',
    details: {
      expertise: 'Go-to-Market & Fundraising',
      experienceYears: '15',
      organization: 'Deccan Venture Circle',
      availability: 'Weekday Evenings',
    },
    createdAt: '2026-10-22T11:20:00.000Z',
  },
  {
    id: 'usr-distributor-1',
    fullName: 'Suresh Gowda',
    mobile: '9876543212',
    email: 'suresh.g@udyora.example',
    password: 'demo1234',
    role: 'distributor',
    state: 'Karnataka',
    district: 'Mysuru',
    city: 'Mysuru',
    language: 'Kannada',
    bio: 'Regional distribution partner connecting organic staples and beverages to general trade.',
    verificationStatus: 'verified',
    details: {
      companyName: 'Kaveri Trade Links',
      region: 'South Karnataka (Mysuru, Mandya, Hassan)',
      categories: 'Packaged Foods, Beverages, Wellness',
      networkSize: '420 retail outlets',
    },
    createdAt: '2026-10-28T07:50:00.000Z',
  },
  {
    id: 'usr-distributor-2',
    fullName: 'Lakshmi Narayanan',
    mobile: '9444112233',
    email: 'lakshmi.n@udyora.example',
    password: 'demo1234',
    role: 'distributor',
    state: 'Andhra Pradesh',
    district: 'Visakhapatnam',
    city: 'Visakhapatnam',
    language: 'Telugu',
    bio: 'Expanding regional distribution network for personal care and household essentials.',
    verificationStatus: 'pending',
    details: {
      companyName: 'Coastal Supply Co.',
      region: 'North Andhra & Coastal Belt',
      categories: 'Personal Care, Home Essentials',
      networkSize: '185 retail outlets',
    },
    createdAt: '2026-12-02T16:10:00.000Z',
  },
  {
    id: 'usr-distributor-3',
    fullName: 'Harish Deshmukh',
    mobile: '9822334455',
    email: 'harish.d@udyora.example',
    password: 'demo1234',
    role: 'distributor',
    state: 'Maharashtra',
    district: 'Pune',
    city: 'Pune',
    language: 'English',
    bio: 'Warehouse and last-mile fulfillment partner focused on D2C and specialty retail.',
    verificationStatus: 'rejected',
    details: {
      companyName: 'Sahyadri Logistics Hub',
      region: 'Pune & Satara',
      categories: 'Specialty Retail, Artisanal Goods',
      networkSize: '60 retail outlets',
    },
    createdAt: '2026-11-05T12:00:00.000Z',
  },
];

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

const SEEDED_NOTIFICATIONS = [
  {
    id: 'notif-1',
    title: 'Welcome to Udyora Prototype',
    message: 'Your workspace, profile, and settings persist locally in your browser using localStorage.',
    time: 'Just now',
    read: false,
  },
  {
    id: 'notif-2',
    title: 'Reserved team modules ready',
    message: 'Routes /founder/*, /ai/*, /mentor/*, and /distributor/* are prepared for module integration.',
    time: '2h ago',
    read: false,
  },
  {
    id: 'notif-3',
    title: 'Verification queue updated',
    message: 'Two partner profiles are currently awaiting review in the Admin console.',
    time: '1d ago',
    read: true,
  },
];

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
    // Ignore storage quota errors in restricted contexts
  }
}

export function normalizeMobile(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 10);
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [users, setUsers] = useState(() => {
    const stored = readStorage(STORAGE_KEYS.users, null);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    writeStorage(STORAGE_KEYS.users, SEEDED_USERS);
    return SEEDED_USERS;
  });

  const [currentUserId, setCurrentUserId] = useState(() =>
    readStorage(STORAGE_KEYS.session, null)
  );

  const [settings, setSettings] = useState(() => {
    const stored = readStorage(STORAGE_KEYS.settings, null);
    if (!stored) return DEFAULT_SETTINGS;
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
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

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) || null,
    [users, currentUserId]
  );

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

  // Persist users
  useEffect(() => {
    writeStorage(STORAGE_KEYS.users, users);
  }, [users]);

  // Persist session
  useEffect(() => {
    if (currentUserId) {
      writeStorage(STORAGE_KEYS.session, currentUserId);
    } else {
      window.localStorage.removeItem(STORAGE_KEYS.session);
    }
  }, [currentUserId]);

  // Persist & apply theme/font settings immediately
  useEffect(() => {
    writeStorage(STORAGE_KEYS.settings, settings);
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-font-size', settings.fontSize || 'md');
  }, [settings]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.inquiries, inquiries);
  }, [inquiries]);

  const refreshNotifications = async () => {
    if (!getAccessToken()) {
      setNotifications([]);
      setServerUnreadCount(0);
      return [];
    }
    try {
      const res = await apiRequest('/notifications');
      const list = Array.isArray(res?.notifications) ? res.notifications : [];
      setNotifications(list);
      setServerUnreadCount(
        Number.isFinite(Number(res?.unreadCount))
          ? Number(res.unreadCount)
          : list.filter((n) => !n.is_read && !n.read).length
      );
      return list;
    } catch {
      return [];
    }
  };

  const checkStockAlerts = async (items) => {
    if (!getAccessToken()) return null;
    const list = Array.isArray(items) ? items : [items];
    const clean = list
      .filter((it) => it && (it.productId || it.id))
      .map((it) => ({
        productId: String(it.productId || it.id),
        productName: String(it.productName || it.name || 'Product'),
        currentStock: Math.max(0, Math.floor(Number(it.currentStock ?? it.quantity) || 0)),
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
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true, is_read: true })));
    setServerUnreadCount(0);
    if (getAccessToken()) {
      try {
        await apiRequest('/notifications/read-all', { method: 'PUT' });
        await refreshNotifications();
      } catch {
        // Keep optimistic state
      }
    }
  };

  const markNotificationRead = async (id) => {
    const target = notifications.find((n) => n.id === id);
    const wasUnread = target && !target.is_read && !target.read;
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true, is_read: true } : n))
    );
    if (wasUnread) {
      setServerUnreadCount((c) => Math.max(0, c - 1));
    }
    if (getAccessToken() && target && !String(id).startsWith('notif-')) {
      try {
        await apiRequest(`/notifications/${id}/read`, { method: 'PUT' });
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
      if (document.visibilityState === 'visible') refreshNotifications();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [currentUserId, activeBusiness?.business_id]);

  const register = async (payload) => {
    const mobile = normalizeMobile(payload.mobile);
    const email = String(payload.email || '').trim().toLowerCase();

    try {
      const res = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: payload.fullName.trim(),
          mobile,
          phone: mobile,
          email,
          password: payload.password,
          role: payload.role,
          state: payload.state,
          district: payload.district.trim(),
          city: payload.city.trim(),
          preferredLanguage: payload.language || 'en',
          details: payload.details || {},
        }),
      });

      if (res?.session?.access_token) {
        setSessionTokens(res.session);
      }
      const mapped = mapSupabaseProfile(res.user, payload.details || {});
      setUsers((prev) =>
        prev.some((u) => u.id === mapped.id)
          ? prev.map((u) => (u.id === mapped.id ? { ...u, ...mapped } : u))
          : [mapped, ...prev]
      );
      setCurrentUserId(mapped.id);
      setActiveBusiness(null); // New account starts with no confirmed business until confirmed in AI Guidance
      if (payload.language && UI_TEXT[payload.language]) {
        setSettings((prev) => ({ ...prev, language: payload.language }));
      }
      return { ok: true, user: mapped };
    } catch (err) {
      return {
        ok: false,
        errorCode: err?.code || null,
        error: err?.message || 'Unable to register account. Please try again.',
      };
    }
  };

  const login = async (identifierInput, password) => {
    const raw = String(identifierInput || '').trim();
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: raw,
          password,
        }),
      });

      if (res?.session?.access_token) {
        setSessionTokens(res.session);
      }
      const mapped = mapSupabaseProfile(res.user, {});
      setUsers((prev) =>
        prev.some((u) => u.id === mapped.id)
          ? prev.map((u) => (u.id === mapped.id ? { ...u, ...mapped } : u))
          : [mapped, ...prev]
      );
      setCurrentUserId(mapped.id);
      await refreshActiveBusiness();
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
    setNotifications([]);
    setServerUnreadCount(0);
    setCurrentUserId(null);
  };

  // Wipe legacy un-scoped AI localStorage keys once on app mount
  useEffect(() => {
    wipeLegacyGlobalAiStorage();
  }, []);

  // Keep active AI cache namespace strictly in sync with authenticated userId
  useEffect(() => {
    setActiveAiUserId(currentUserId || '');
  }, [currentUserId]);

  // Restore Supabase session & active confirmed business on mount / refresh
  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setActiveBusiness(null);
      return;
    }
    apiRequest('/auth/me')
      .then((res) => {
        if (!res?.user?.id) return;
        const mapped = mapSupabaseProfile(res.user, res.roleDetails || {});
        setUsers((prev) =>
          prev.some((u) => u.id === mapped.id)
            ? prev.map((u) => (u.id === mapped.id ? { ...u, ...mapped } : u))
            : [mapped, ...prev]
        );
        setCurrentUserId(mapped.id);
        return refreshActiveBusiness();
      })
      .catch(() => {
        setActiveBusiness(null);
      });
  }, []);

  const resetPasswordByMobile = (mobileInput, newPassword) => {
    const mobile = normalizeMobile(mobileInput);
    const match = users.find((u) => normalizeMobile(u.mobile) === mobile);
    if (!match) {
      return {
        ok: false,
        errorCode: 'notFound',
        error: 'No registered account matches this mobile number.',
      };
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === match.id ? { ...u, password: newPassword } : u))
    );
    addNotification(
      'Password updated',
      `Password reset completed in the prototype store for ${match.fullName}.`
    );
    return { ok: true };
  };

  const updateProfile = (userId, updates) => {
    const nextMobile =
      updates.mobile !== undefined ? normalizeMobile(updates.mobile) : undefined;
    const nextEmail =
      updates.email !== undefined ? String(updates.email).trim().toLowerCase() : undefined;

    if (
      nextMobile &&
      users.some((u) => u.id !== userId && normalizeMobile(u.mobile) === nextMobile)
    ) {
      return { ok: false, error: 'Another account already uses this mobile number.' };
    }
    if (
      nextEmail &&
      users.some((u) => u.id !== userId && u.email.toLowerCase() === nextEmail)
    ) {
      return { ok: false, error: 'Another account already uses this email address.' };
    }

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== userId) return u;
        return {
          ...u,
          ...updates,
          mobile: nextMobile ?? u.mobile,
          email: nextEmail ?? u.email,
          details: updates.details ? { ...u.details, ...updates.details } : u.details,
        };
      })
    );

    if (updates.language && UI_TEXT[updates.language]) {
      setSettings((prev) => ({ ...prev, language: updates.language }));
    }

    // Best-effort sync to backend Supabase if Bearer token is active
    if (getAccessToken() && updates.details) {
      const targetUser = users.find((u) => u.id === userId);
      if (targetUser?.role === 'founder') {
        const mergedDetails = { ...(targetUser.details || {}), ...updates.details };
        apiRequest('/compliance/profile', {
          method: 'PUT',
          body: JSON.stringify(mergedDetails),
        }).catch(() => {});
      }
    }

    return { ok: true };
  };

  const changePassword = (userId, currentPassword, newPassword) => {
    const user = users.find((u) => u.id === userId);
    if (!user) return { ok: false, error: 'User account not found.' };
    if (user.password !== currentPassword) {
      return { ok: false, error: 'Current password does not match.' };
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, password: newPassword } : u))
    );
    return { ok: true };
  };

  const updateVerificationStatus = (userId, status) => {
    const target = users.find((u) => u.id === userId);
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, verificationStatus: status } : u))
    );
    if (target) {
      addNotification(
        'Verification status updated',
        `${target.fullName} (${ROLE_LABELS[target.role]}) marked as ${status}.`
      );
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
  };

  const deleteAccount = (userId) => {
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    if (currentUserId === userId) {
      setCurrentUserId(null);
    }
  };

  const resetDemoData = () => {
    setUsers(SEEDED_USERS);
    setNotifications(SEEDED_NOTIFICATIONS);
    setInquiries([]);
    setSettings(DEFAULT_SETTINGS);
    setCurrentUserId(null);
    Object.values(STORAGE_KEYS).forEach((k) => window.localStorage.removeItem(k));
  };

  const submitInquiry = (payload) => {
    const item = {
      id: `inq-${Date.now()}`,
      ...payload,
      createdAt: new Date().toISOString(),
    };
    setInquiries((prev) => [item, ...prev]);
    addNotification(
      'Inquiry saved locally',
      `Your message "${payload.subject}" was recorded in this browser prototype.`
    );
    return item;
  };

  const clearInquiries = () => setInquiries([]);

  const value = {
    users,
    currentUser,
    activeBusiness,
    activeBusinessLoading,
    refreshActiveBusiness,
    confirmBusiness,
    updateActiveBusiness,
    settings,
    t,
    notifications,
    refreshNotifications,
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
    updateSettings,
    deleteAccount,
    resetDemoData,
    markAllNotificationsRead,
    markNotificationRead,
    submitInquiry,
    clearInquiries,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
