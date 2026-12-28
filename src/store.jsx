import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, getAccessToken, setAccessToken } from './services/apiClient';

const STORAGE_KEYS = {
  settings: 'udyora_settings_v1',
  inquiries: 'udyora_inquiries_v1',
};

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
  admin: '/admin',
};

export function isRouteAllowedForRole(pathname, role) {
  const clean = String(pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
  if (!role) return false;
  if (role === 'admin') return true;

  if (clean === '/profile' || clean === '/settings') return true;

  if (clean.startsWith('/founder') || clean.startsWith('/ai')) {
    return role === 'founder';
  }

  if (clean === '/admin') {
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
    normalizedDetails = {
      ...rd,
      businessDomain: rd.business_domain || rd.businessDomain || '',
      companyName: rd.business_name || rd.companyName || '',
      region: rd.location || rd.region || '',
      categories: rd.product_category || (Array.isArray(rd.categories) ? rd.categories.join(', ') : rd.categories) || '',
      networkSize: rd.network_size || rd.networkSize || '',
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
  const [authReady, setAuthReady] = useState(() => !getAccessToken());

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

  const [notifications, setNotifications] = useState([]);
  const [inquiries, setInquiries] = useState(() =>
    readStorage(STORAGE_KEYS.inquiries, [])
  );

  const t = UI_TEXT[settings.language] || UI_TEXT.English;

  // Clear stale cross-account prototype storage keys once
  useEffect(() => {
    try {
      LEGACY_KEYS_TO_CLEAR.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore
    }
  }, []);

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

  const fetchNotifications = useCallback(async () => {
    if (!getAccessToken()) {
      setNotifications([]);
      return;
    }
    try {
      const res = await apiRequest('/notifications');
      const mapped = (res.notifications || []).map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        read: Boolean(n.is_read),
        time: n.created_at
          ? new Date(n.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
          : 'Just now',
      }));
      setNotifications(mapped);
    } catch {
      // Leave current notifications on transient error
    }
  }, []);

  useEffect(() => {
    const handler = () => fetchNotifications();
    window.addEventListener('udyora:notifications-updated', handler);
    return () => window.removeEventListener('udyora:notifications-updated', handler);
  }, [fetchNotifications]);

  // Restore authenticated session from backend on mount
  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setAuthReady(true);
      return;
    }
    let cancelled = false;
    apiRequest('/auth/me')
      .then((res) => {
        if (cancelled) return;
        const mapped = mapBackendUser(res?.user, res?.roleDetails);
        if (mapped) {
          setCurrentUser(mapped);
          fetchNotifications();
        } else {
          setAccessToken('');
          setCurrentUser(null);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setAccessToken('');
        setCurrentUser(null);
      })
      .finally(() => {
        if (!cancelled) setAuthReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchNotifications]);

  const addNotification = (title, message) => {
    const entry = {
      id: `notif-${Date.now()}`,
      title,
      message,
      time: 'Just now',
      read: false,
    };
    setNotifications((prev) => [entry, ...prev].slice(0, 20));
  };

  const markAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (getAccessToken()) {
      apiRequest('/notifications/read-all', { method: 'PUT' }).catch(() => {});
    }
  };

  const markNotificationRead = async (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    if (getAccessToken()) {
      apiRequest(`/notifications/${id}/read`, { method: 'PUT' }).catch(() => {});
    }
  };

  const register = async (payload) => {
    try {
      const res = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: payload.fullName,
          mobile: normalizeMobile(payload.mobile),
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
        setAccessToken(res.session.access_token);
      }

      const mapped = mapBackendUser(res.user, res.roleDetails);
      setCurrentUser(mapped);
      if (mapped?.language && UI_TEXT[mapped.language]) {
        setSettings((prev) => ({ ...prev, language: mapped.language }));
      }
      fetchNotifications();
      return { ok: true, user: mapped };
    } catch (err) {
      return {
        ok: false,
        errorCode: err.code || null,
        error: err.message || 'Registration failed.',
      };
    }
  };

  const login = async (identifierInput, password) => {
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: String(identifierInput || '').trim(),
          password,
        }),
      });

      if (res?.session?.access_token) {
        setAccessToken(res.session.access_token);
      }

      const mapped = mapBackendUser(res.user, res.roleDetails);
      setCurrentUser(mapped);
      fetchNotifications();
      return { ok: true, user: mapped };
    } catch (err) {
      return {
        ok: false,
        errorCode: err.code || null,
        error: err.message || 'Login failed.',
      };
    }
  };

  const logout = () => {
    const token = getAccessToken();
    if (token) {
      apiRequest('/auth/logout', { method: 'POST' }).catch(() => {});
      setAccessToken('');
    }
    setCurrentUser(null);
    setUsers([]);
    setNotifications([]);
  };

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
        errorCode: err.code || null,
        error: err.message || 'Password reset failed.',
      };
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
  };

  const resetDemoData = () => {
    setSettings(DEFAULT_SETTINGS);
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
      authReady,
      settings,
      t,
      notifications,
      inquiries,
      unreadCount: notifications.filter((n) => !n.read).length,
      register,
      login,
      logout,
      resetPasswordByMobile,
      updateProfile,
      changePassword,
      updateVerificationStatus,
      refreshAdminUsers,
      updateSettings,
      resetDemoData,
      markAllNotificationsRead,
      markNotificationRead,
      fetchNotifications,
      submitInquiry,
      clearInquiries,
    }),
    [users, currentUser, authReady, settings, t, notifications, inquiries, refreshAdminUsers, fetchNotifications]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
