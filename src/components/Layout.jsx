import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Truck,
  User,
  Users,
  X,
} from 'lucide-react';
import { ROLE_HOME_ROUTE, ROLE_LABELS, useApp } from '../store';
import { useLanguage } from '../context/LanguageContext';
import LanguageSelector from './LanguageSelector';
import AuthenticatedBackground from './AuthenticatedBackground';
import { Badge, Button, UdyoraLogo } from './UI';

function getInitials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'U'
  );
}

export function AccessDeniedView({ allowedRoles = [] }) {
  const { currentUser } = useApp();
  const role = currentUser?.role || 'founder';
  const homeRoute = ROLE_HOME_ROUTE[role] || '/';
  const roleLabel = ROLE_LABELS[role] || role;

  return (
    <div className="mx-auto max-w-lg py-10">
      <div className="surface-card rounded-xl p-6 sm:p-8 text-center space-y-4">
        <div
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
          style={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger)' }}
        >
          <ShieldCheck className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--danger)' }}>
            Access Restricted · 403
          </p>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--text)' }}>
            This workspace is not available for {roleLabel} accounts
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            You are signed in as <strong>{roleLabel}</strong>. This section is restricted to{' '}
            {allowedRoles.map((r) => ROLE_LABELS[r] || r).join(' or ')} accounts.
          </p>
        </div>
        <div className="pt-2 flex justify-center">
          <Link to={homeRoute}>
            <Button>Go to {roleLabel} Hub</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ProtectedRoute({ children, allowedRoles }) {
  const { currentUser, authReady } = useApp();
  const location = useLocation();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8F5] text-sm text-[#24332B]/70">
        Restoring workspace...
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <AccessDeniedView allowedRoles={allowedRoles} />;
  }

  return children;
}

export function PublicLayout({ children }) {
  const { settings, updateSettings } = useApp();
  const { t } = useTranslation();
  const { translationError, clearTranslationError } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const navItems = [
    { to: '/', label: t('nav.home'), end: true },
    { to: '/features', label: t('nav.features') },
    { to: '/about', label: t('nav.about') },
    { to: '/contact', label: t('nav.contact') },
  ];

  return (
    <div className="flex min-h-screen flex-col" style={{ backgroundColor: 'var(--bg)' }}>
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-sm"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 92%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0" aria-label="Udyora home">
            <UdyoraLogo />
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className="rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap"
                style={({ isActive }) => ({
                  color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                  backgroundColor: isActive ? 'var(--soft-green)' : 'transparent',
                })}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Desktop right controls: LanguageSelector BEFORE Dark Mode toggle */}
          <div className="hidden items-center gap-2 md:flex">
            <LanguageSelector />

            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label={
                settings.theme === 'dark' ? t('nav.switchThemeLight') : t('nav.switchThemeDark')
              }
              className="rounded-lg border p-2 transition-opacity hover:opacity-80 cursor-pointer"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text-muted)',
              }}
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <Link to="/login">
              <Button variant="ghost" size="sm">
                {t('nav.login')}
              </Button>
            </Link>
            <Link to="/register">
              <Button size="sm">{t('nav.register')}</Button>
            </Link>
          </div>

          {/* Mobile right controls */}
          <div className="flex items-center gap-1.5 md:hidden">
            <LanguageSelector />
            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label={
                settings.theme === 'dark' ? t('nav.switchThemeLight') : t('nav.switchThemeDark')
              }
              className="rounded-lg border p-2 cursor-pointer"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text-muted)',
              }}
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              className="rounded-lg border p-2 cursor-pointer"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {translationError && (
          <div
            role="status"
            className="flex items-center justify-between border-t px-4 py-2 text-xs sm:px-6 lg:px-8"
            style={{
              backgroundColor: 'var(--warning-bg)',
              color: 'var(--warning)',
              borderColor: 'var(--border)',
            }}
          >
            <span>{translationError}</span>
            <button
              type="button"
              onClick={clearTranslationError}
              className="ml-3 font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {mobileMenuOpen && (
          <div
            className="border-t px-4 py-4 md:hidden"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className="rounded-lg px-3.5 py-2.5 text-sm font-medium"
                  style={({ isActive }) => ({
                    color: isActive ? 'var(--primary)' : 'var(--text)',
                    backgroundColor: isActive ? 'var(--soft-green)' : 'transparent',
                  })}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-4 flex flex-col gap-2 border-t pt-4">
              <Link to="/login">
                <Button variant="secondary" className="w-full">
                  {t('nav.login')}
                </Button>
              </Link>
              <Link to="/register">
                <Button className="w-full">{t('nav.register')}</Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 flex-1">{children || <Outlet />}</main>

      <footer
        className="relative z-20 border-t backdrop-blur-sm"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 95%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-4">
            <div className="space-y-3 md:col-span-2">
              <UdyoraLogo />
              <p className="max-w-sm text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {t('footer.description')}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
                {t('footer.prototypeNote')}
              </p>
            </div>

            <div className="space-y-3">
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text)' }}
              >
                {t('footer.platformHeading')}
              </h3>
              <ul className="space-y-2 text-sm" style={{ color: 'var(--text-muted)' }}>
                <li>
                  <Link to="/" className="hover:underline">
                    {t('nav.home')}
                  </Link>
                </li>
                <li>
                  <Link to="/features" className="hover:underline">
                    {t('nav.features')}
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:underline">
                    {t('nav.about')}
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:underline">
                    {t('nav.contact')}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text)' }}
              >
                {t('footer.accessHeading')}
              </h3>
              <ul className="space-y-2 text-sm" style={{ color: 'var(--text-muted)' }}>
                <li>
                  <Link to="/register" className="hover:underline">
                    {t('footer.createAccount')}
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:underline">
                    {t('footer.signIn')}
                  </Link>
                </li>
                <li>
                  <Link to="/admin/login" className="hover:underline">
                    Admin Portal
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div
            className="mt-10 flex flex-col gap-2 border-t pt-6 text-xs sm:flex-row sm:items-center sm:justify-between"
            style={{ borderColor: 'var(--border)', color: 'var(--text-subtle)' }}
          >
            <p>{t('footer.copyright', { year: new Date().getFullYear() })}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function AppShell({ children }) {
  const {
    currentUser,
    logout,
    settings,
    updateSettings,
    notifications,
    unreadCount,
    refreshNotifications,
    markAllNotificationsRead,
    markNotificationRead,
  } = useApp();
  const { t } = useTranslation();
  const { currentLanguage } = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    setSidebarOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const role = currentUser?.role || 'founder';
  const homeRoute = ROLE_HOME_ROUTE[role] || '/founder-hub';

  const moduleLinks = (() => {
    if (role === 'mentor') {
      return [
        { to: '/mentor-hub', label: t('nav.mentorHub'), icon: Users, exact: true },
        { to: '/mentor/profile', label: 'Profile & Availability', icon: User, exact: true },
        { to: '/mentor/bookings', label: 'Mentorship Requests', icon: Briefcase, exact: true },
        { to: '/mentor/sessions', label: 'Sessions & Feedback', icon: Sparkles, exact: true },
        { to: '/mentor/mentees', label: 'Startup Progress', icon: ShieldCheck, exact: true },
      ];
    }
    if (role === 'distributor') {
      return [
        { to: '/distributor-hub', label: t('nav.distributorHub'), icon: Truck, exact: true },
        { to: '/distributor/founders', label: 'Discover Founders', icon: Users, exact: true },
        { to: '/distributor/orders', label: 'My Orders & Tracking', icon: Bell, exact: true },
        { to: '/distributor/order-history', label: 'Order History & Payments', icon: ShieldCheck, exact: true },
        { to: '/distributor/profile', label: 'Company Profile', icon: Briefcase, exact: true },
      ];
    }
    if (role === 'admin') {
      return [
        { to: '/admin', label: t('nav.admin'), icon: ShieldCheck, matchPrefix: '/admin' },
        { to: '/founder-hub', label: t('nav.founderHub'), icon: Briefcase, matchPrefix: '/founder' },
        { to: '/mentor-hub', label: t('nav.mentorHub'), icon: Users, matchPrefix: '/mentor' },
        { to: '/distributor-hub', label: t('nav.distributorHub'), icon: Truck, matchPrefix: '/distributor' },
        { to: '/ai-guidance', label: t('nav.aiGuidance'), icon: Sparkles, matchPrefix: '/ai' },
      ];
    }
    // Founder navigation
    return [
      { to: '/founder-hub', label: t('nav.founderHub'), icon: Briefcase, matchPrefix: '/founder' },
      { to: '/ai-guidance', label: t('nav.aiGuidance'), icon: Sparkles, matchPrefix: '/ai' },
      { to: '/mentor/discover', label: t('nav.mentorHub'), icon: Users, matchPrefix: '/mentor' },
      { to: '/distributor/discover', label: t('nav.distributorHub'), icon: Truck, matchPrefix: '/distributor' },
    ];
  })();

  const accountLinks = [
    { to: '/profile', label: t('nav.profile'), icon: User },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
    ...(role === 'admin'
      ? [{ to: '/admin', label: t('nav.admin'), icon: ShieldCheck }]
      : []),
  ];

  const currentPageLabel = (() => {
    const p = location.pathname;
    if (p.startsWith('/founder')) return t('nav.founderHub');
    if (p.startsWith('/ai')) return t('nav.aiGuidance');
    if (p.startsWith('/mentor')) return t('nav.mentorHub');
    if (p.startsWith('/distributor')) return t('nav.distributorHub');
    if (p.startsWith('/admin')) return t('nav.admin');
    if (p.startsWith('/profile')) return t('nav.profile');
    if (p.startsWith('/settings')) return t('nav.settings');
    return t('nav.workspace');
  })();

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b px-5">
        <Link to={homeRoute} className="shrink-0">
          <UdyoraLogo />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="rounded-lg p-1.5 lg:hidden cursor-pointer"
          style={{ color: 'var(--text-muted)' }}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <div className="space-y-1">
          <p
            className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-subtle)' }}
          >
            {t('nav.modules')}
          </p>
          {moduleLinks.map((item) => {
            const Icon = item.icon;
            const isModuleActive = item.exact
              ? location.pathname === item.to ||
                (item.to === '/mentor-hub' && location.pathname === '/mentor/dashboard') ||
                (item.to === '/distributor-hub' && location.pathname === '/distributor/dashboard')
              : location.pathname.startsWith(item.matchPrefix);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
                style={{
                  backgroundColor: isModuleActive ? 'var(--soft-green)' : 'transparent',
                  color: isModuleActive ? 'var(--primary)' : 'var(--text-muted)',
                }}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>

        <div className="space-y-1">
          <p
            className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-subtle)' }}
          >
            {t('nav.account')}
          </p>
          {accountLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
                style={({ isActive }) => ({
                  backgroundColor: isActive ? 'var(--soft-green)' : 'transparent',
                  color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                })}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </div>

      {currentUser && (
        <div className="border-t p-3">
          <div
            className="flex items-center gap-3 rounded-lg p-2.5"
            style={{ backgroundColor: 'var(--surface-subtle)' }}
          >
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
              style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-text)' }}
            >
              {getInitials(currentUser.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium" style={{ color: 'var(--text)' }}>
                {currentUser.fullName}
              </p>
              <p className="truncate text-xs" style={{ color: 'var(--text-subtle)' }}>
                {ROLE_LABELS[currentUser.role]} · {currentUser.city}
              </p>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between px-1">
            <Link
              to="/"
              className="text-xs font-medium hover:underline"
              style={{ color: 'var(--text-muted)' }}
            >
              {t('nav.publicSite')}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium cursor-pointer hover:opacity-80"
              style={{ color: 'var(--danger)' }}
            >
              <LogOut className="h-3.5 w-3.5" />
              {t('nav.signOut')}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="relative flex min-h-screen" style={{ backgroundColor: 'var(--bg)' }}>
      {/* Desktop Sidebar */}
      <aside
        className="udyora-sidebar hidden w-64 shrink-0 border-r lg:fixed lg:inset-y-0 lg:z-30 lg:flex lg:flex-col"
        style={{ backgroundColor: 'var(--sidebar-bg)', borderColor: 'var(--border)' }}
      >
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside
            className="udyora-sidebar relative flex h-full w-72 max-w-[82vw] flex-col border-r popover-shadow"
            style={{ backgroundColor: 'var(--sidebar-bg)', borderColor: 'var(--border)' }}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Single reusable background strictly behind authenticated content */}
      <AuthenticatedBackground />

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col lg:pl-64">
        <header
          className="udyora-header sticky top-0 z-20 flex h-16 items-center justify-between border-b px-4 sm:px-6 lg:px-8"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--header-bg) 96%, transparent)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label={t('nav.openMenu')}
              className="rounded-lg border p-2 lg:hidden cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p
                className="truncate text-sm font-semibold sm:text-base"
                style={{ color: 'var(--text)' }}
              >
                {currentPageLabel}
              </p>
              <p className="hidden text-xs sm:block" style={{ color: 'var(--text-subtle)' }}>
                Udyora · {currentLanguage.nativeName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Language selector BEFORE dark mode toggle */}
            <LanguageSelector />

            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label={
                settings.theme === 'dark' ? t('nav.switchThemeLight') : t('nav.switchThemeDark')
              }
              className="rounded-lg border p-2 transition-opacity hover:opacity-80 cursor-pointer"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text-muted)',
              }}
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {/* Notifications popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const nextOpen = !notifOpen;
                  setNotifOpen(nextOpen);
                  setProfileOpen(false);
                  if (nextOpen) refreshNotifications?.();
                }}
                aria-label={t('nav.notifications')}
                className="relative rounded-lg border p-2 transition-opacity hover:opacity-80 cursor-pointer"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-muted)',
                }}
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span
                    className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none text-white shadow-xs"
                    style={{ backgroundColor: '#315C49' }}
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 mt-2 w-[22rem] max-w-[calc(100vw-1.5rem)] rounded-xl border popover-shadow z-30 overflow-hidden"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <div
                    className="flex items-center justify-between border-b px-4 py-3"
                    style={{ backgroundColor: 'var(--surface-soft)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                        {t('nav.notifications')}
                      </p>
                      {unreadCount > 0 && <Badge tone="green">{unreadCount}</Badge>}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          markAllNotificationsRead();
                        }}
                        className="text-xs font-medium hover:underline cursor-pointer"
                        style={{ color: 'var(--primary)' }}
                      >
                        {t('nav.markAllRead')}
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y" style={{ borderColor: 'var(--border)' }}>
                    {notifications.length === 0 ? (
                      <p
                        className="px-4 py-8 text-center text-sm"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {t('nav.noNotifications')}
                      </p>
                    ) : (
                      notifications.map((n) => {
                        const isUnread = !n.is_read && !n.read;
                        const isLowStock = n.notification_type === 'low_stock';
                        const timestamp = n.created_at
                          ? new Date(n.created_at).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : n.time || '';

                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              markNotificationRead(n.id);
                              if (isLowStock) {
                                setNotifOpen(false);
                                navigate('/founder-hub/inventory');
                              }
                            }}
                            className="w-full px-4 py-3 text-left transition-colors hover:opacity-90 cursor-pointer"
                            style={{
                              backgroundColor: isUnread
                                ? isLowStock
                                  ? 'var(--warning-bg)'
                                  : 'var(--soft-green)'
                                : 'transparent',
                            }}
                          >
                            <div className="flex items-start gap-2.5">
                              {isLowStock && (
                                <span
                                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border"
                                  style={{
                                    backgroundColor: 'var(--warning-bg)',
                                    borderColor: 'var(--warning)',
                                    color: 'var(--warning)',
                                  }}
                                >
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                </span>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p
                                    className="text-xs font-semibold truncate"
                                    style={{ color: isLowStock ? 'var(--warning)' : 'var(--text)' }}
                                  >
                                    {isLowStock && n.product_name
                                      ? n.product_name
                                      : n.title}
                                  </p>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {isLowStock && n.current_stock !== null && n.current_stock !== undefined && (
                                      <span
                                        className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                                        style={{
                                          backgroundColor:
                                            Number(n.current_stock) === 0 ? 'var(--danger)' : 'var(--primary)',
                                          color: '#FFFFFF',
                                        }}
                                      >
                                        {n.current_stock} left
                                      </span>
                                    )}
                                    {isUnread && (
                                      <span
                                        className="h-2 w-2 rounded-full"
                                        style={{ backgroundColor: 'var(--primary)' }}
                                      />
                                    )}
                                  </div>
                                </div>
                                <p
                                  className="mt-1 text-xs leading-relaxed"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  {n.message}
                                </p>
                                <div className="mt-1.5 flex items-center justify-between gap-2">
                                  <span
                                    className="text-[11px]"
                                    style={{ color: 'var(--text-subtle)' }}
                                  >
                                    {timestamp}
                                  </span>
                                  {isLowStock && (
                                    <span
                                      className="text-[11px] font-medium"
                                      style={{ color: 'var(--primary)' }}
                                    >
                                      View Inventory →
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            {currentUser && (
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((prev) => !prev);
                    setNotifOpen(false);
                  }}
                  className="flex items-center gap-2 rounded-lg border px-2 py-1.5 transition-opacity hover:opacity-90 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--primary)',
                      color: 'var(--primary-text)',
                    }}
                  >
                    {getInitials(currentUser.fullName)}
                  </span>
                  <span
                    className="hidden max-w-[120px] truncate text-sm font-medium sm:block"
                    style={{ color: 'var(--text)' }}
                  >
                    {currentUser.fullName.split(' ')[0]}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5" style={{ color: 'var(--text-subtle)' }} />
                </button>

                {profileOpen && (
                  <div
                    className="absolute right-0 mt-2 w-56 rounded-xl border p-1.5 popover-shadow z-30"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <div className="border-b px-3 py-2.5">
                      <p className="truncate text-sm font-semibold" style={{ color: 'var(--text)' }}>
                        {currentUser.fullName}
                      </p>
                      <p className="truncate text-xs" style={{ color: 'var(--text-subtle)' }}>
                        {ROLE_LABELS[currentUser.role]} · +91 {currentUser.mobile}
                      </p>
                    </div>
                    <div className="py-1">
                      <Link
                        to="/profile"
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:opacity-80"
                        style={{ color: 'var(--text)' }}
                      >
                        <User className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
                        {t('nav.profile')}
                      </Link>
                      <Link
                        to="/settings"
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:opacity-80"
                        style={{ color: 'var(--text)' }}
                      >
                        <Settings className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
                        {t('nav.settings')}
                      </Link>
                      {currentUser.role === 'admin' && (
                        <Link
                          to="/admin"
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:opacity-80"
                          style={{ color: 'var(--text)' }}
                        >
                          <ShieldCheck className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
                          {t('nav.admin')}
                        </Link>
                      )}
                    </div>
                    <div className="border-t pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium cursor-pointer hover:opacity-80"
                        style={{ color: 'var(--danger)' }}
                      >
                        <LogOut className="h-4 w-4" />
                        {t('nav.signOut')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children || <Outlet />}
        </main>
      </div>
    </div>
  );
}
