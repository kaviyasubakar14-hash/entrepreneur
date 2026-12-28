import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  Eye,
  Search,
  ShieldAlert,
  Sparkles,
  Truck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
} from '../components/UI';
import { ROLE_LABELS, useApp } from '../store';

function statusBadgeTone(status) {
  if (status === 'verified') return 'green';
  if (status === 'pending') return 'amber';
  return 'red';
}

export function AdminPage() {
  const { currentUser, users, updateVerificationStatus, logout } = useApp();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedUser, setSelectedUser] = useState(null);
  const [feedback, setFeedback] = useState('');

  const counts = useMemo(() => {
    const mentors = users.filter((u) => u.role === 'mentor');
    const distributors = users.filter((u) => u.role === 'distributor');
    return {
      total: users.length,
      founders: users.filter((u) => u.role === 'founder').length,
      mentorsPending: mentors.filter((u) => u.verificationStatus === 'pending').length,
      distributorsPending: distributors.filter((u) => u.verificationStatus === 'pending').length,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((user) => {
      if (tab === 'mentors' && user.role !== 'mentor') return false;
      if (tab === 'distributors' && user.role !== 'distributor') return false;
      if (statusFilter !== 'all' && user.verificationStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        user.fullName.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q) ||
        user.mobile.includes(q) ||
        user.city.toLowerCase().includes(q) ||
        user.state.toLowerCase().includes(q)
      );
    });
  }, [users, tab, statusFilter, search]);

  if (currentUser?.role !== 'admin') {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Governance"
          title="Admin Console"
          description="Restricted to Admin role accounts in this prototype."
        />
        <EmptyState
          icon={ShieldAlert}
          title="Admin access required"
          description="You are currently signed in with a non-admin role. Sign in with the seeded Admin account (9000000000 / admin123) to review users and verify mentors or distributors."
          action={
            <div className="flex flex-wrap justify-center gap-2.5">
              <Button
                onClick={() => {
                  logout();
                  navigate('/login', { state: { from: '/admin' } });
                }}
              >
                Switch to Admin Login
              </Button>
              <Link to="/profile">
                <Button variant="secondary">Go to Profile</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const handleStatusChange = async (user, nextStatus) => {
    const res = await updateVerificationStatus(user.id, nextStatus);
    if (res?.ok !== false) {
      setFeedback(`${user.fullName} marked as ${nextStatus}.`);
      if (selectedUser?.id === user.id) {
        setSelectedUser({ ...user, verificationStatus: nextStatus });
      }
    } else if (res?.error) {
      setFeedback(res.error);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('admin.eyebrow')}
        title={t('admin.title')}
        description={t('admin.description')}
      />

      {feedback && (
        <Alert tone="success" onClose={() => setFeedback('')}>
          {feedback}
        </Alert>
      )}

      {/* Summary Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total users', value: counts.total, note: 'Stored in localStorage' },
          { label: 'Founders', value: counts.founders, note: 'Active on signup' },
          {
            label: 'Mentors pending',
            value: counts.mentorsPending,
            note: 'Awaiting verification',
          },
          {
            label: 'Distributors pending',
            value: counts.distributorsPending,
            note: 'Awaiting verification',
          },
        ].map((stat) => (
          <div key={stat.label} className="surface-card rounded-xl p-5">
            <p className="text-xs font-medium" style={{ color: 'var(--text-subtle)' }}>
              {stat.label}
            </p>
            <p
              className="mt-1.5 font-display text-2xl font-semibold"
              style={{ color: 'var(--text)' }}
            >
              {stat.value}
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              {stat.note}
            </p>
          </div>
        ))}
      </div>

      {/* Filters & Tabs */}
      <div className="surface-card rounded-xl overflow-hidden">
        <div className="flex flex-col gap-4 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'All Users' },
              { id: 'mentors', label: 'Mentors' },
              { id: 'distributors', label: 'Distributors' },
            ].map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className="rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--soft-green)' : 'transparent',
                    color: active ? 'var(--primary)' : 'var(--text-muted)',
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-60">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--text-subtle)' }}
              />
              <Input
                placeholder="Search name, mobile, city..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 py-2"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="py-2 sm:w-36"
              aria-label="Filter by verification status"
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </Select>
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Search}
              title="No matching users"
              description="Try adjusting your search query, role tab, or verification status filter."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('all');
                    setTab('all');
                  }}
                >
                  Clear Filters
                </Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b" style={{ backgroundColor: 'var(--surface-subtle)' }}>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-subtle)' }}>
                    User
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-subtle)' }}>
                    Role
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-subtle)' }}>
                    Location
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-subtle)' }}>
                    Key detail
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-subtle)' }}>
                    Verification
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-subtle)' }}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredUsers.map((user) => {
                  const keyDetail =
                    user.role === 'founder'
                      ? user.details?.businessName || user.details?.industry
                      : user.role === 'mentor'
                      ? user.details?.expertise
                      : user.role === 'distributor'
                      ? user.details?.companyName
                      : user.details?.department;

                  const canVerify = user.role === 'mentor' || user.role === 'distributor';

                  return (
                    <tr key={user.id}>
                      <td className="px-5 py-3.5">
                        <p className="font-medium" style={{ color: 'var(--text)' }}>
                          {user.fullName}
                        </p>
                        <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
                          +91 {user.mobile} · {user.language}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone="neutral">{ROLE_LABELS[user.role]}</Badge>
                      </td>
                      <td className="px-5 py-3.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        {user.city}, {user.state}
                      </td>
                      <td className="px-5 py-3.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        {keyDetail || '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone={statusBadgeTone(user.verificationStatus)}>
                          {user.verificationStatus === 'verified' && (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          {user.verificationStatus === 'pending' && (
                            <Clock className="h-3 w-3" />
                          )}
                          {user.verificationStatus === 'rejected' && (
                            <XCircle className="h-3 w-3" />
                          )}
                          {user.verificationStatus}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {canVerify && user.verificationStatus !== 'verified' && (
                            <Button
                              size="sm"
                              variant="soft"
                              onClick={() => handleStatusChange(user, 'verified')}
                            >
                              Verify
                            </Button>
                          )}
                          {canVerify && user.verificationStatus !== 'rejected' && (
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => handleStatusChange(user, 'rejected')}
                            >
                              Reject
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSelectedUser(user)}
                            aria-label={`View details for ${user.fullName}`}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* User Details Modal */}
      <Modal
        open={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title={selectedUser?.fullName || 'User details'}
        description={
          selectedUser
            ? `${ROLE_LABELS[selectedUser.role]} · ${selectedUser.city}, ${selectedUser.state}`
            : ''
        }
      >
        {selectedUser && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral">{ROLE_LABELS[selectedUser.role]}</Badge>
              <Badge tone={statusBadgeTone(selectedUser.verificationStatus)}>
                {selectedUser.verificationStatus}
              </Badge>
              <Badge tone="info">{selectedUser.language}</Badge>
            </div>

            <div
              className="grid gap-3 rounded-lg border p-4 text-sm sm:grid-cols-2"
              style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
            >
              <div>
                <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
                  Mobile
                </p>
                <p className="font-medium" style={{ color: 'var(--text)' }}>
                  +91 {selectedUser.mobile}
                </p>
              </div>
              <div>
                <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
                  Email
                </p>
                <p className="font-medium break-all" style={{ color: 'var(--text)' }}>
                  {selectedUser.email}
                </p>
              </div>
              <div>
                <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
                  District
                </p>
                <p className="font-medium" style={{ color: 'var(--text)' }}>
                  {selectedUser.district}
                </p>
              </div>
              <div>
                <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
                  Joined
                </p>
                <p className="font-medium" style={{ color: 'var(--text)' }}>
                  {new Date(selectedUser.createdAt).toLocaleDateString('en-IN')}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-subtle)' }}>
                Role-specific details
              </p>
              <div className="divide-y rounded-lg border px-4">
                {Object.entries(selectedUser.details || {}).map(([key, value]) => (
                  <div key={key} className="flex justify-between gap-4 py-2.5 text-sm">
                    <span className="capitalize" style={{ color: 'var(--text-muted)' }}>
                      {key.replace(/([A-Z])/g, ' $1')}
                    </span>
                    <span className="text-right font-medium" style={{ color: 'var(--text)' }}>
                      {String(value || '—')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {(selectedUser.role === 'mentor' || selectedUser.role === 'distributor') && (
              <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleStatusChange(selectedUser, 'pending')}
                >
                  Mark Pending
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => handleStatusChange(selectedUser, 'rejected')}
                >
                  Reject
                </Button>
                <Button
                  size="sm"
                  onClick={() => handleStatusChange(selectedUser, 'verified')}
                >
                  Approve & Verify
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

const MODULE_META = {
  founder: {
    eyebrow: 'Reserved Module · /founder/*',
    title: 'Founder Workspace',
    description:
      'Your central dashboard for managing business profile details, funding readiness, and connecting with AI guidance, mentors, and distributors.',
    icon: Briefcase,
    ownerNote:
      'This route is reserved for the Founder module team. Swap in your Founder routes under `/founder/*` inside `src/App.jsx` while keeping the shared AppShell and authentication context intact.',
    nextLinks: [
      { to: '/ai', label: 'Open AI Guidance' },
      { to: '/mentor', label: 'View Mentor Hub' },
      { to: '/distributor', label: 'View Distributor Hub' },
    ],
  },
  ai: {
    eyebrow: 'Reserved Module · /ai/*',
    title: 'AI Guidance',
    description:
      'Dedicated workspace for AI-assisted business planning, pricing checks, compliance checklists, and regional language guidance.',
    icon: Sparkles,
    ownerNote:
      'This route is reserved for the AI Guidance module team. Plug in your chat/assistant components under `/ai/*` using the existing `useApp()` hook to read user role, city, and preferred language.',
    nextLinks: [
      { to: '/founder', label: 'Back to Founder Hub' },
      { to: '/profile', label: 'Update Business Details' },
      { to: '/settings', label: 'Language Preferences' },
    ],
  },
  mentor: {
    eyebrow: 'Reserved Module · /mentor/*',
    title: 'Mentor Workspace',
    description:
      'Advisors manage expertise, availability, verification status, and founder guidance requests from this module.',
    icon: Users,
    ownerNote:
      'This route is reserved for the Mentor module team. Mount mentor directory, session scheduling, and request views under `/mentor/*`.',
    nextLinks: [
      { to: '/profile', label: 'Manage Mentor Profile' },
      { to: '/settings', label: 'Notification Preferences' },
      { to: '/founder', label: 'View Founder Hub' },
    ],
  },
  distributor: {
    eyebrow: 'Reserved Module · /distributor/*',
    title: 'Distributor Workspace',
    description:
      'Regional distribution partners manage territories, retail network reach, product categories, and onboarding verification here.',
    icon: Truck,
    ownerNote:
      'This route is reserved for the Distributor module team. Add catalog listings, territory filters, and inquiry flows under `/distributor/*`.',
    nextLinks: [
      { to: '/profile', label: 'Edit Agency Details' },
      { to: '/settings', label: 'Workspace Settings' },
      { to: '/founder', label: 'View Founder Hub' },
    ],
  },
};

export function ModulePlaceholderPage({ moduleKey }) {
  const { currentUser } = useApp();
  const meta = MODULE_META[moduleKey] || MODULE_META.founder;
  const Icon = meta.icon;

  const isOwnModule = currentUser?.role === moduleKey;
  const detailEntries = Object.entries(currentUser?.details || {});

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={meta.eyebrow}
        title={meta.title}
        description={meta.description}
        actions={
          <Link to="/profile">
            <Button variant="secondary" size="sm">
              View Profile
            </Button>
          </Link>
        }
      />

      {/* Quick account snapshot when user enters their role workspace */}
      {isOwnModule && currentUser && (
        <div className="surface-card rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-lg"
                style={{ backgroundColor: 'var(--soft-green)', color: 'var(--primary)' }}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                  Welcome back, {currentUser.fullName}
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {currentUser.city}, {currentUser.state} · Preferred language:{' '}
                  {currentUser.language}
                </p>
              </div>
            </div>
            {(currentUser.role === 'mentor' || currentUser.role === 'distributor') && (
              <Badge tone={statusBadgeTone(currentUser.verificationStatus)}>
                Verification: {currentUser.verificationStatus}
              </Badge>
            )}
          </div>

          {currentUser.role !== 'founder' && currentUser.verificationStatus === 'pending' && (
            <Alert tone="warning" title="Verification pending">
              Your {ROLE_LABELS[currentUser.role]} profile is awaiting review. An Admin user
              can verify your status in the Admin Console.
            </Alert>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 border-t pt-4">
            {detailEntries.map(([key, val]) => (
              <div
                key={key}
                className="rounded-lg p-3"
                style={{ backgroundColor: 'var(--surface-subtle)' }}
              >
                <p className="text-[11px] capitalize" style={{ color: 'var(--text-subtle)' }}>
                  {key.replace(/([A-Z])/g, ' $1')}
                </p>
                <p className="mt-0.5 text-sm font-medium" style={{ color: 'var(--text)' }}>
                  {String(val || '—')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Integration Notice for Team Members */}
      <div className="surface-card rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: 'var(--soft-green)', color: 'var(--primary)' }}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
              Module integration point ready
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {meta.ownerNote}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 border-t pt-4">
          {meta.nextLinks.map((item) => (
            <Link key={item.to} to={item.to}>
              <Button variant="secondary" size="sm">
                {item.label}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center space-y-4">
      <p className="text-sm font-semibold" style={{ color: 'var(--primary)' }}>
        404
      </p>
      <h1 className="text-2xl font-semibold sm:text-3xl" style={{ color: 'var(--text)' }}>
        Page not found
      </h1>
      <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        The route you visited does not exist in the Udyora platform foundation.
      </p>
      <div className="pt-2 flex justify-center gap-3">
        <Link to="/">
          <Button>Return Home</Button>
        </Link>
        <Link to="/contact">
          <Button variant="secondary">Contact Support</Button>
        </Link>
      </div>
    </div>
  );
}
