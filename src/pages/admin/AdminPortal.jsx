import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  CheckCircle2,
  Clock,
  Eye,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Truck,
  User,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { LANGUAGES, useApp } from '../../store';
import { useLanguage } from '../../context/LanguageContext';
import { Alert, Button, Modal, UdyoraLogo } from '../../components/UI';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'mentors', label: 'Mentor Management', icon: UserCheck },
  { id: 'founders', label: 'Founder Management', icon: Briefcase },
  { id: 'distributors', label: 'Distributor Management', icon: Truck },
  { id: 'users', label: 'All Users', icon: Users },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Admin Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(iso).slice(0, 10);
  }
}

function StatusPill({ status }) {
  const s = String(status || 'pending').toLowerCase();
  if (s === 'approved' || s === 'verified' || s === 'confirmed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
        <CheckCircle2 className="h-3 w-3" />
        {s === 'confirmed' ? 'Confirmed' : 'Approved'}
      </span>
    );
  }
  if (s === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-800">
        <XCircle className="h-3 w-3" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
      <Clock className="h-3 w-3" />
      {s === 'not_confirmed' ? 'Not confirmed' : 'Pending'}
    </span>
  );
}

export default function AdminPortal() {
  const { currentUser, logout, settings, updateSettings } = useApp();
  const { language, setLanguage } = useLanguage();
  const navigate = useNavigate();

  const [section, setSection] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [overview, setOverview] = useState(null);
  const [mentors, setMentors] = useState([]);
  const [founders, setFounders] = useState([]);
  const [distributors, setDistributors] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [notifData, setNotifData] = useState({ notifications: [], auditLogs: [], auditSchemaReady: true });

  const [loading, setLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [toast, setToast] = useState(null);

  // Filters
  const [mentorSearch, setMentorSearch] = useState('');
  const [mentorStatus, setMentorStatus] = useState('all');
  const [founderSearch, setFounderSearch] = useState('');
  const [founderStatus, setFounderStatus] = useState('all');
  const [founderFrom, setFounderFrom] = useState('');
  const [founderTo, setFounderTo] = useState('');
  const [distSearch, setDistSearch] = useState('');
  const [distStatus, setDistStatus] = useState('all');
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');

  // Modals
  const [detailModal, setDetailModal] = useState(null);
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const showToast = (tone, message) => {
    setToast({ tone, message });
  };

  const loadSectionData = useCallback(async (target = section) => {
    setLoading(true);
    try {
      if (target === 'dashboard') {
        const res = await apiRequest('/admin/overview');
        setOverview(res);
      } else if (target === 'mentors') {
        const qs = new URLSearchParams({ status: mentorStatus, search: mentorSearch });
        const res = await apiRequest(`/admin/mentors?${qs.toString()}`);
        setMentors(res.mentors || []);
      } else if (target === 'founders') {
        const qs = new URLSearchParams({
          status: founderStatus,
          search: founderSearch,
          ...(founderFrom ? { from: founderFrom } : {}),
          ...(founderTo ? { to: founderTo } : {}),
        });
        const res = await apiRequest(`/admin/founders?${qs.toString()}`);
        setFounders(res.founders || []);
      } else if (target === 'distributors') {
        const qs = new URLSearchParams({ status: distStatus, search: distSearch });
        const res = await apiRequest(`/admin/distributors?${qs.toString()}`);
        setDistributors(res.distributors || []);
      } else if (target === 'users') {
        const qs = new URLSearchParams({
          role: userRoleFilter,
          status: userStatusFilter,
          search: userSearch,
        });
        const res = await apiRequest(`/admin/users?${qs.toString()}`);
        setAllUsers(res.users || []);
      } else if (target === 'notifications') {
        const res = await apiRequest('/admin/notifications');
        setNotifData(res);
      }
    } catch (err) {
      showToast('error', err?.message || 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [section, mentorStatus, mentorSearch, founderStatus, founderSearch, founderFrom, founderTo, distStatus, distSearch, userRoleFilter, userStatusFilter, userSearch]);

  useEffect(() => {
    loadSectionData(section);
  }, [section, loadSectionData]);

  async function handleApprove(kind, item) {
    setActionBusy(true);
    try {
      const endpoint =
        kind === 'mentor'
          ? `/admin/mentors/${item.userId}/approve`
          : `/admin/distributors/${item.userId}/approve`;
      await apiRequest(endpoint, { method: 'POST' });
      showToast('success', `${item.fullName} approved and notified successfully.`);
      setDetailModal(null);
      await loadSectionData(section);
      if (section !== 'dashboard') {
        apiRequest('/admin/overview').then(setOverview).catch(() => {});
      }
    } catch (err) {
      showToast('error', err?.message || 'Approval failed.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleRejectSubmit(e) {
    e.preventDefault();
    if (!rejectModal) return;
    if (rejectReason.trim().length < 5) {
      showToast('error', 'Please enter a rejection reason (at least 5 characters).');
      return;
    }
    setActionBusy(true);
    try {
      const endpoint =
        rejectModal.kind === 'mentor'
          ? `/admin/mentors/${rejectModal.item.userId}/reject`
          : `/admin/distributors/${rejectModal.item.userId}/reject`;
      await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify({ reason: rejectReason.trim() }),
      });
      showToast('success', `${rejectModal.item.fullName} rejected and notified with your reason.`);
      setRejectModal(null);
      setRejectReason('');
      setDetailModal(null);
      await loadSectionData(section);
    } catch (err) {
      showToast('error', err?.message || 'Rejection failed.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/admin/login', { replace: true });
  }

  const stats = overview?.stats || {};

  const sidebarContent = (
    <div className="udyora-sidebar flex h-full flex-col border-r border-[#EBC1CC] bg-white">
      <div className="flex h-16 items-center justify-between border-b border-[#F3D5D9] px-5">
        <UdyoraLogo />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-[#5B6B62] lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-[#F3D5D9] bg-[#FFF8F3] px-5 py-3">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#315C49]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Admin Portal
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Admin navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#315C49] text-white'
                  : 'text-[#24332B] hover:bg-[#F8DDE5]/60'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
              {item.id === 'mentors' && stats.pendingMentors > 0 && (
                <span
                  className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    active ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {stats.pendingMentors}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-[#F3D5D9] p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="admin-portal-bg flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close overlay"
            className="flex-1 bg-black/30"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="udyora-header sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#EBC1CC] bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-[#EBC1CC] p-2 text-[#24332B] lg:hidden"
              aria-label="Open admin menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-[#24332B]">
                {NAV_ITEMS.find((i) => i.id === section)?.label || 'Admin Dashboard'}
              </h1>
              <p className="text-xs text-[#5B6B62]">
                Signed in as {currentUser?.fullName || 'Admin'} ({currentUser?.email})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label={settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-lg border border-[#EBC1CC] bg-[#FFF8F3] p-1.5 text-[#315C49] hover:bg-[#F8DDE5]/60 cursor-pointer"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => loadSectionData(section)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#EBC1CC] bg-[#FFF8F3] px-3 py-1.5 text-xs font-medium text-[#315C49] hover:bg-[#F8DDE5]/60 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 p-4 sm:p-6">
          {toast && (
            <Alert tone={toast.tone === 'error' ? 'error' : 'success'} onClose={() => setToast(null)}>
              {toast.message}
            </Alert>
          )}

          {section === 'dashboard' && overview && overview.auditSchemaReady === false && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#D9A4B2] bg-white/95 px-4 py-3 text-xs text-[#24332B]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Run <code className="rounded bg-[#FFF8F3] px-1 py-0.5">supabase/admin_portal_migration.sql</code> in Supabase SQL Editor to enable rejection reason history, distributor approval columns, and persistent admin audit logs.
              </span>
            </div>
          )}

          {/* 1. DASHBOARD OVERVIEW */}
          {section === 'dashboard' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {[
                  { label: 'Total Registered Users', val: stats.totalUsers ?? 0, tone: 'text-[#24332B]' },
                  { label: 'Total Founders', val: stats.totalFounders ?? 0, tone: 'text-[#315C49]' },
                  { label: 'Total Mentors', val: stats.totalMentors ?? 0, tone: 'text-[#315C49]' },
                  { label: 'Total Distributors', val: stats.totalDistributors ?? 0, tone: 'text-[#315C49]' },
                  { label: 'Pending Mentor Requests', val: stats.pendingMentors ?? 0, tone: 'text-amber-700' },
                  { label: 'Approved Mentors', val: stats.approvedMentors ?? 0, tone: 'text-emerald-700' },
                  { label: 'Rejected Mentor Applications', val: stats.rejectedMentors ?? 0, tone: 'text-rose-700' },
                  { label: 'Confirmed Businesses', val: stats.confirmedBusinesses ?? 0, tone: 'text-[#315C49]' },
                ].map((c) => (
                  <div key={c.label} className="rounded-xl border border-[#EBC1CC] bg-white p-4 shadow-xs">
                    <p className="text-xs font-medium text-[#5B6B62]">{c.label}</p>
                    <p className={`mt-1.5 text-2xl font-bold ${c.tone}`}>{c.val}</p>
                  </div>
                ))}
              </div>

              <div className="overflow-hidden rounded-xl border border-[#EBC1CC] bg-white">
                <div className="flex items-center justify-between border-b border-[#F3D5D9] px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-[#24332B]">Recent Registrations</h2>
                  <button
                    type="button"
                    onClick={() => setSection('mentors')}
                    className="text-xs font-medium text-[#315C49] hover:underline cursor-pointer"
                  >
                    Review Mentor Requests →
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="border-b border-[#F3D5D9] bg-[#FFF8F3] text-xs uppercase text-[#5B6B62]">
                      <tr>
                        <th className="px-4 py-2.5">Name</th>
                        <th className="px-4 py-2.5">Email</th>
                        <th className="px-4 py-2.5">Role</th>
                        <th className="px-4 py-2.5">Location</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Registered</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F8DDE5]/60">
                      {(overview?.recentRegistrations || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-sm text-[#5B6B62]">
                            No registered users found yet.
                          </td>
                        </tr>
                      ) : (
                        overview.recentRegistrations.map((u) => (
                          <tr key={u.id}>
                            <td className="px-4 py-3 font-medium text-[#24332B]">{u.fullName}</td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">{u.email}</td>
                            <td className="px-4 py-3 capitalize text-xs font-medium text-[#315C49]">{u.role}</td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">{u.location || '—'}</td>
                            <td className="px-4 py-3"><StatusPill status={u.status} /></td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">{formatDate(u.createdAt)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 2. MENTOR MANAGEMENT */}
          {section === 'mentors' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EBC1CC] bg-white p-4">
                <div className="flex flex-wrap gap-1.5">
                  {['all', 'pending', 'approved', 'rejected'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setMentorStatus(st)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize cursor-pointer ${
                        mentorStatus === st
                          ? 'bg-[#315C49] text-white'
                          : 'bg-[#FFF8F3] text-[#24332B] hover:bg-[#F8DDE5]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#789783]" />
                  <input
                    value={mentorSearch}
                    onChange={(e) => setMentorSearch(e.target.value)}
                    placeholder="Search mentor, email, expertise..."
                    className="w-full rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] py-1.5 pl-9 pr-3 text-xs focus:border-[#315C49] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#EBC1CC] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[980px] text-left text-sm">
                    <thead className="border-b border-[#F3D5D9] bg-[#FFF8F3] text-xs uppercase text-[#5B6B62]">
                      <tr>
                        <th className="px-4 py-3">Mentor Name</th>
                        <th className="px-4 py-3">Contact</th>
                        <th className="px-4 py-3">Location</th>
                        <th className="px-4 py-3">Expertise & Exp.</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Registered</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F8DDE5]/60">
                      {mentors.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#5B6B62]">
                            No mentor applications match this filter.
                          </td>
                        </tr>
                      ) : (
                        mentors.map((m) => (
                          <tr key={m.userId}>
                            <td className="px-4 py-3 font-medium text-[#24332B]">{m.fullName}</td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">
                              <div>{m.email}</div>
                              <div>{m.phone || '—'}</div>
                            </td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">{m.location}</td>
                            <td className="px-4 py-3 text-xs text-[#24332B]">
                              <div className="font-medium">{m.expertise}</div>
                              <div className="text-[#5B6B62]">{m.experience} yrs</div>
                            </td>
                            <td className="px-4 py-3 text-xs capitalize text-[#5B6B62]">{m.businessCategory}</td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">{formatDate(m.registrationDate)}</td>
                            <td className="px-4 py-3"><StatusPill status={m.applicationStatus} /></td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setDetailModal({ kind: 'mentor', item: m })}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE4DD] px-2.5 py-1 text-xs font-medium text-[#24332B] hover:bg-[#FFF8F3] cursor-pointer"
                                >
                                  <Eye className="h-3.5 w-3.5" /> View
                                </button>
                                {m.applicationStatus !== 'approved' && (
                                  <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() => handleApprove('mentor', m)}
                                    className="rounded-lg bg-[#315C49] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#183D32] cursor-pointer disabled:opacity-60"
                                  >
                                    Approve
                                  </button>
                                )}
                                {m.applicationStatus !== 'rejected' && (
                                  <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() => {
                                      setRejectModal({ kind: 'mentor', item: m });
                                      setRejectReason('');
                                    }}
                                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer disabled:opacity-60"
                                  >
                                    Reject
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 3. FOUNDER MANAGEMENT */}
          {section === 'founders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#EBC1CC] bg-white p-4">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#789783]" />
                  <input
                    value={founderSearch}
                    onChange={(e) => setFounderSearch(e.target.value)}
                    placeholder="Search founder or business name..."
                    className="w-full rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] py-1.5 pl-9 pr-3 text-xs focus:border-[#315C49] focus:bg-white focus:outline-none"
                  />
                </div>
                <select
                  value={founderStatus}
                  onChange={(e) => setFounderStatus(e.target.value)}
                  className="rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] px-2.5 py-1.5 text-xs"
                >
                  <option value="all">All statuses</option>
                  <option value="approved">Active</option>
                  <option value="confirmed">Business Confirmed</option>
                  <option value="not_confirmed">Business Pending</option>
                </select>
                <input
                  type="date"
                  value={founderFrom}
                  onChange={(e) => setFounderFrom(e.target.value)}
                  className="rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="date"
                  value={founderTo}
                  onChange={(e) => setFounderTo(e.target.value)}
                  className="rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] px-2.5 py-1.5 text-xs"
                />
              </div>

              <div className="overflow-hidden rounded-xl border border-[#EBC1CC] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[860px] text-left text-sm">
                    <thead className="border-b border-[#F3D5D9] bg-[#FFF8F3] text-xs uppercase text-[#5B6B62]">
                      <tr>
                        <th className="px-4 py-3">Founder</th>
                        <th className="px-4 py-3">Contact</th>
                        <th className="px-4 py-3">Location</th>
                        <th className="px-4 py-3">Business</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Business Status</th>
                        <th className="px-4 py-3">Registered</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F8DDE5]/60">
                      {founders.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#5B6B62]">
                            No founders match your filters.
                          </td>
                        </tr>
                      ) : (
                        founders.map((f) => (
                          <tr key={f.userId}>
                            <td className="px-4 py-3 font-medium text-[#24332B]">{f.fullName}</td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">
                              <div>{f.email}</div>
                              <div>{f.phone || '—'}</div>
                            </td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">{f.location}</td>
                            <td className="px-4 py-3 text-xs font-medium text-[#24332B]">{f.businessName || '—'}</td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">{f.businessCategory || '—'}</td>
                            <td className="px-4 py-3"><StatusPill status={f.businessVerificationStatus} /></td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">{formatDate(f.registrationDate)}</td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setDetailModal({ kind: 'founder', item: f })}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#DCE4DD] px-2.5 py-1 text-xs font-medium text-[#24332B] hover:bg-[#FFF8F3] cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" /> View
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 4. DISTRIBUTOR MANAGEMENT */}
          {section === 'distributors' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EBC1CC] bg-white p-4">
                <div className="flex flex-wrap gap-1.5">
                  {['all', 'pending', 'approved', 'rejected'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setDistStatus(st)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize cursor-pointer ${
                        distStatus === st
                          ? 'bg-[#315C49] text-white'
                          : 'bg-[#FFF8F3] text-[#24332B] hover:bg-[#F8DDE5]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#789783]" />
                  <input
                    value={distSearch}
                    onChange={(e) => setDistSearch(e.target.value)}
                    placeholder="Search distributor, company, area..."
                    className="w-full rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] py-1.5 pl-9 pr-3 text-xs focus:border-[#315C49] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#EBC1CC] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[920px] text-left text-sm">
                    <thead className="border-b border-[#F3D5D9] bg-[#FFF8F3] text-xs uppercase text-[#5B6B62]">
                      <tr>
                        <th className="px-4 py-3">Distributor</th>
                        <th className="px-4 py-3">Company</th>
                        <th className="px-4 py-3">Contact</th>
                        <th className="px-4 py-3">Categories</th>
                        <th className="px-4 py-3">Service Areas</th>
                        <th className="px-4 py-3">Registered</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F8DDE5]/60">
                      {distributors.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#5B6B62]">
                            No distributor accounts match this filter.
                          </td>
                        </tr>
                      ) : (
                        distributors.map((d) => (
                          <tr key={d.userId}>
                            <td className="px-4 py-3 font-medium text-[#24332B]">{d.fullName}</td>
                            <td className="px-4 py-3 text-xs text-[#24332B]">{d.companyName || '—'}</td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">
                              <div>{d.email}</div>
                              <div>{d.phone || '—'}</div>
                            </td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">{d.productCategories || '—'}</td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">{d.serviceAreas || '—'}</td>
                            <td className="px-4 py-3 text-xs text-[#5B6B62]">{formatDate(d.registrationDate)}</td>
                            <td className="px-4 py-3"><StatusPill status={d.approvalStatus} /></td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setDetailModal({ kind: 'distributor', item: d })}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE4DD] px-2.5 py-1 text-xs font-medium text-[#24332B] hover:bg-[#FFF8F3] cursor-pointer"
                                >
                                  <Eye className="h-3.5 w-3.5" /> View
                                </button>
                                {d.approvalStatus !== 'approved' && (
                                  <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() => handleApprove('distributor', d)}
                                    className="rounded-lg bg-[#315C49] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#183D32] cursor-pointer"
                                  >
                                    Approve
                                  </button>
                                )}
                                {d.approvalStatus !== 'rejected' && (
                                  <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() => {
                                      setRejectModal({ kind: 'distributor', item: d });
                                      setRejectReason('');
                                    }}
                                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 5. ALL USERS */}
          {section === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#EBC1CC] bg-white p-4">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#789783]" />
                  <input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search user name, email, phone..."
                    className="w-full rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] py-1.5 pl-9 pr-3 text-xs focus:border-[#315C49] focus:bg-white focus:outline-none"
                  />
                </div>
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  className="rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] px-2.5 py-1.5 text-xs"
                >
                  <option value="all">All roles</option>
                  <option value="founder">Founder</option>
                  <option value="mentor">Mentor</option>
                  <option value="distributor">Distributor</option>
                  <option value="admin">Admin</option>
                </select>
                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value)}
                  className="rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] px-2.5 py-1.5 text-xs"
                >
                  <option value="all">All statuses</option>
                  <option value="approved">Approved</option>
                  <option value="pending">Pending</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#EBC1CC] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[740px] text-left text-sm">
                    <thead className="border-b border-[#F3D5D9] bg-[#FFF8F3] text-xs uppercase text-[#5B6B62]">
                      <tr>
                        <th className="px-4 py-3">User ID</th>
                        <th className="px-4 py-3">Name</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Phone</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Created</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F8DDE5]/60">
                      {allUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="px-4 py-3 font-mono text-[11px] text-[#5B6B62]">{u.id.slice(0, 8)}…</td>
                          <td className="px-4 py-3 font-medium text-[#24332B]">{u.fullName}</td>
                          <td className="px-4 py-3 text-xs text-[#5B6B62]">{u.email}</td>
                          <td className="px-4 py-3 text-xs text-[#5B6B62]">{u.phone || '—'}</td>
                          <td className="px-4 py-3 text-xs font-medium capitalize text-[#315C49]">{u.role}</td>
                          <td className="px-4 py-3"><StatusPill status={u.accountStatus} /></td>
                          <td className="px-4 py-3 text-xs text-[#5B6B62]">{formatDate(u.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 6. NOTIFICATIONS & AUDIT TRAIL */}
          {section === 'notifications' && (
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-xl border border-[#EBC1CC] bg-white p-5">
                <h2 className="mb-3 text-sm font-semibold text-[#24332B]">Admin Notifications</h2>
                {(notifData.notifications || []).length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#5B6B62]">No notifications yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {notifData.notifications.map((n) => (
                      <div key={n.id} className="rounded-lg border border-[#F3D5D9] bg-[#FFF8F3] p-3">
                        <p className="text-xs font-semibold text-[#24332B]">{n.title}</p>
                        <p className="mt-0.5 text-xs text-[#5B6B62]">{n.message}</p>
                        <p className="mt-1 text-[11px] text-[#8A9790]">{formatDate(n.created_at)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#EBC1CC] bg-white p-5">
                <h2 className="mb-3 text-sm font-semibold text-[#24332B]">Admin Audit Log</h2>
                {(notifData.auditLogs || []).length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#5B6B62]">
                    {notifData.auditSchemaReady
                      ? 'No admin review actions recorded yet.'
                      : 'Run supabase/admin_portal_migration.sql to enable persistent audit logs.'}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {notifData.auditLogs.map((a) => (
                      <div key={a.audit_id} className="rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] p-3">
                        <p className="text-xs font-semibold text-[#315C49]">{a.action}</p>
                        <p className="mt-0.5 text-xs text-[#24332B]">
                          Admin: <span className="font-mono">{String(a.admin_id || '').slice(0, 8)}</span> · Target:{' '}
                          <span className="font-mono">{String(a.target_user_id || '').slice(0, 8)}</span>
                        </p>
                        {a.reason && <p className="mt-0.5 text-xs text-rose-700">Reason: {a.reason}</p>}
                        <p className="mt-1 text-[11px] text-[#8A9790]">{new Date(a.created_at).toLocaleString('en-IN')}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 7. ADMIN PROFILE */}
          {section === 'profile' && (
            <div className="rounded-xl border border-[#EBC1CC] bg-white p-6">
              <h2 className="text-base font-semibold text-[#24332B]">Administrator Profile</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {[
                  { label: 'Full Name', value: currentUser?.fullName || '—' },
                  { label: 'Email Address', value: currentUser?.email || '—' },
                  { label: 'Role', value: 'Administrator (database-verified)' },
                  { label: 'User ID', value: currentUser?.id || '—' },
                ].map((f) => (
                  <div key={f.label} className="rounded-xl border border-[#F3D5D9] bg-[#FFF8F3] p-4">
                    <p className="text-xs font-medium text-[#5B6B62]">{f.label}</p>
                    <p className="mt-1 break-all text-sm font-semibold text-[#24332B]">{f.value}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. SETTINGS */}
          {section === 'settings' && (
            <div className="rounded-xl border border-[#EBC1CC] bg-white p-6 space-y-4">
              <h2 className="text-base font-semibold text-[#24332B]">Admin Preferences</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#F3D5D9] bg-[#FFF8F3] p-4">
                  <p className="text-xs font-medium text-[#5B6B62]">Interface Theme</p>
                  <div className="mt-2 flex gap-2">
                    {['light', 'dark'].map((th) => (
                      <button
                        key={th}
                        type="button"
                        onClick={() => updateSettings({ theme: th })}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-medium capitalize cursor-pointer ${
                          settings.theme === th
                            ? 'bg-[#315C49] text-white'
                            : 'border border-[#DCE4DD] bg-white text-[#24332B]'
                        }`}
                      >
                        {th}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-[#F3D5D9] bg-[#FFF8F3] p-4">
                  <p className="text-xs font-medium text-[#5B6B62]">Preferred Language</p>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-[#DCE4DD] bg-white px-3 py-1.5 text-xs"
                  >
                    {LANGUAGES.map((l) => {
                      const code = { English: 'en', Tamil: 'ta', Telugu: 'te', Kannada: 'kn', Hindi: 'hi' }[l] || 'en';
                      return <option key={code} value={code}>{l}</option>;
                    })}
                  </select>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* View Details Modal */}
      {detailModal && (
        <Modal
          open
          onClose={() => setDetailModal(null)}
          title={
            detailModal.kind === 'mentor'
              ? `Mentor Application — ${detailModal.item.fullName}`
              : detailModal.kind === 'founder'
                ? `Founder Profile — ${detailModal.item.fullName}`
                : `Distributor Profile — ${detailModal.item.fullName}`
          }
        >
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries(
                detailModal.kind === 'mentor'
                  ? {
                      Email: detailModal.item.email,
                      Phone: detailModal.item.phone || '—',
                      Location: detailModal.item.location,
                      Expertise: detailModal.item.expertise,
                      Experience: `${detailModal.item.experience} years`,
                      Category: detailModal.item.businessCategory,
                      Organization: detailModal.item.organization || '—',
                      Availability: detailModal.item.availability || '—',
                      Languages: (detailModal.item.languages || []).join(', ') || '—',
                      Status: detailModal.item.applicationStatus,
                    }
                  : detailModal.kind === 'founder'
                    ? {
                        Email: detailModal.item.email,
                        Phone: detailModal.item.phone || '—',
                        Location: detailModal.item.location,
                        'Business Name': detailModal.item.businessName || '—',
                        Category: detailModal.item.businessCategory || '—',
                        Stage: detailModal.item.businessStage || '—',
                        'Business Verification': detailModal.item.businessVerificationStatus,
                        'Account Status': detailModal.item.accountStatus,
                      }
                    : {
                        Company: detailModal.item.companyName || '—',
                        'Business Domain': detailModal.item.businessDomain || '—',
                        Email: detailModal.item.email,
                        Phone: detailModal.item.phone || '—',
                        Location: detailModal.item.location,
                        Categories: detailModal.item.productCategories || '—',
                        'Key Products': detailModal.item.productsDistributed || '—',
                        'Service Areas': detailModal.item.serviceAreas || '—',
                        'Network Size': detailModal.item.networkSize || '—',
                        Status: detailModal.item.approvalStatus,
                      }
              ).map(([k, v]) => (
                <div key={k} className="rounded-lg border border-[#F3D5D9] bg-[#FFF8F3] p-3">
                  <p className="text-[11px] font-medium text-[#5B6B62]">{k}</p>
                  <p className="mt-0.5 text-xs font-semibold text-[#24332B]">{v}</p>
                </div>
              ))}
            </div>

            {detailModal.kind === 'mentor' && detailModal.item.description && (
              <div className="rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] p-3">
                <p className="text-[11px] font-medium text-[#5B6B62]">Bio / Background</p>
                <p className="mt-1 text-xs text-[#24332B]">{detailModal.item.description}</p>
              </div>
            )}

            {detailModal.item.rejectionReason && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
                <p className="text-[11px] font-semibold text-rose-800">Rejection Reason</p>
                <p className="mt-1 text-xs text-rose-700">{detailModal.item.rejectionReason}</p>
              </div>
            )}

            {(detailModal.kind === 'mentor' || detailModal.kind === 'distributor') && (
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={() => setDetailModal(null)}>
                  Close
                </Button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => {
                    setRejectModal(detailModal);
                    setRejectReason('');
                  }}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  Reject
                </button>
                <Button
                  disabled={actionBusy}
                  onClick={() => handleApprove(detailModal.kind, detailModal.item)}
                >
                  Approve
                </Button>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Reject Reason Modal */}
      {rejectModal && (
        <Modal
          open
          onClose={() => {
            setRejectModal(null);
            setRejectReason('');
          }}
          title={`Reject ${rejectModal.kind === 'mentor' ? 'Mentor' : 'Distributor'} — ${rejectModal.item.fullName}`}
        >
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <p className="text-xs text-[#5B6B62]">
              Please provide a clear reason. It will be saved and sent to the applicant as an in-app notification.
            </p>
            <textarea
              required
              minLength={5}
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Example: Please add more details about your qualifications and years of mentoring experience."
              className="w-full rounded-xl border border-[#DCE4DD] bg-[#FAF8F2] p-3 text-sm text-[#24332B] focus:border-[#315C49] focus:bg-white focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setRejectModal(null);
                  setRejectReason('');
                }}
              >
                Cancel
              </Button>
              <button
                type="submit"
                disabled={actionBusy}
                className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-medium text-white hover:bg-rose-800 cursor-pointer disabled:opacity-60"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
