import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  ChevronDown,
  Download,
  HelpCircle,
  LogOut,
  Moon,
  Palette,
  RotateCcw,
  Shield,
  Sun,
  Trash2,
  UserCog,
} from 'lucide-react';
import {
  Alert,
  Button,
  Field,
  Modal,
  PageHeader,
  Select,
  Toggle,
} from '../components/UI';
import { LANGUAGES, ROLE_LABELS, useApp } from '../store';
import { useLanguage } from '../context/LanguageContext';

const TABS = [
  { id: 'appearance', labelKey: 'settings.tabAppearance', icon: Palette },
  { id: 'notifications', labelKey: 'settings.tabNotifications', icon: Bell },
  { id: 'privacy', labelKey: 'settings.tabPrivacy', icon: Shield },
  { id: 'help', labelKey: 'settings.tabHelp', icon: HelpCircle },
  { id: 'account', labelKey: 'settings.tabAccount', icon: UserCog },
];

const FAQS = [
  {
    q: 'Where is my profile and settings data stored?',
    a: 'This prototype stores accounts, sessions, notifications, contact inquiries, and preferences locally in your browser using localStorage. Data stays across refreshes on this device.',
  },
  {
    q: 'How does mentor or distributor verification work?',
    a: 'New Mentor and Distributor accounts begin with a pending status. An Admin user can review their registration details and mark them as Verified or Rejected in the Admin console.',
  },
  {
    q: 'How do other team members add their modules?',
    a: 'Routes /founder/*, /ai/*, /mentor/*, and /distributor/* are reserved inside App.jsx and wrapped in the shared AppShell and ProtectedRoute components so modules can be integrated independently.',
  },
  {
    q: 'Why does switching languages only translate navigation labels?',
    a: 'The prototype includes localized strings for core navigation and shell controls in English, Tamil, Telugu, and Kannada so you can verify live language persistence. Full page copy can be expanded in the same dictionary.',
  },
];

export default function SettingsPage() {
  const {
    currentUser,
    settings,
    updateSettings,
    updateProfile,
    logout,
    deleteAccount,
    resetDemoData,
  } = useApp();
  const { languageName, setLanguage } = useLanguage();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('appearance');
  const [savedNotice, setSavedNotice] = useState('');
  const [openFaq, setOpenFaq] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  if (!currentUser) return null;

  const notifySaved = (msg = 'Preferences updated and saved locally.') => {
    setSavedNotice(msg);
  };

  const handleLanguageChange = (language) => {
    setLanguage(language);
    updateSettings({ language });
    updateProfile(currentUser.id, { language });
    notifySaved(`Preferred language switched to ${language}.`);
  };

  const handleExportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      note: 'Udyora localStorage prototype export',
      profile: { ...currentUser, password: '[redacted]' },
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `udyora-profile-${currentUser.role}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notifySaved('Exported your profile and settings as JSON.');
  };

  const handleDeleteAccount = () => {
    deleteAccount(currentUser.id);
    setDeleteOpen(false);
    navigate('/');
  };

  const handleResetDemo = () => {
    resetDemoData();
    setResetOpen(false);
    navigate('/login');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('settings.eyebrow')}
        title={t('settings.title')}
        description={t('settings.description')}
      />

      {savedNotice && (
        <Alert tone="success" onClose={() => setSavedNotice('')}>
          {savedNotice}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Tabs Navigation */}
        <aside className="lg:col-span-3">
          <nav
            className="flex gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
            aria-label="Settings sections"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="flex shrink-0 items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer text-left"
                  style={{
                    backgroundColor: active ? 'var(--soft-green)' : 'transparent',
                    color: active ? 'var(--primary)' : 'var(--text-muted)',
                  }}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">{t(tab.labelKey)}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Tab Content */}
        <div className="lg:col-span-9">
          {activeTab === 'appearance' && (
            <div className="surface-card rounded-xl p-6 sm:p-7 space-y-6">
              <div className="space-y-1 border-b pb-4">
                <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
                  {t('settings.appearanceTitle')}
                </h2>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  {t('settings.appearanceDesc')}
                </p>
              </div>

              {/* Theme */}
              <div className="space-y-2.5">
                <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                  {t('settings.theme')}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      id: 'light',
                      label: t('settings.lightMode'),
                      desc: t('settings.lightDesc'),
                      icon: Sun,
                    },
                    {
                      id: 'dark',
                      label: t('settings.darkMode'),
                      desc: t('settings.darkDesc'),
                      icon: Moon,
                    },
                  ].map((option) => {
                    const Icon = option.icon;
                    const selected = settings.theme === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          updateSettings({ theme: option.id });
                          notifySaved(`Switched to ${option.label.toLowerCase()}.`);
                        }}
                        className="flex items-start gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer"
                        style={{
                          backgroundColor: selected ? 'var(--soft-green)' : 'var(--surface)',
                          borderColor: selected ? 'var(--primary)' : 'var(--border)',
                        }}
                      >
                        <Icon
                          className="mt-0.5 h-5 w-5 shrink-0"
                          style={{ color: selected ? 'var(--primary)' : 'var(--text-muted)' }}
                        />
                        <div>
                          <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                            {option.label}
                          </p>
                          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                            {option.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Font Size */}
              <div className="space-y-2.5">
                <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                  Font size
                </p>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'sm', label: 'Small', sample: 'Aa' },
                    { id: 'md', label: 'Default', sample: 'Aa' },
                    { id: 'lg', label: 'Large', sample: 'Aa' },
                  ].map((size) => {
                    const selected = settings.fontSize === size.id;
                    return (
                      <button
                        key={size.id}
                        type="button"
                        onClick={() => {
                          updateSettings({ fontSize: size.id });
                          notifySaved(`Font size set to ${size.label}.`);
                        }}
                        className="flex flex-col items-center justify-center rounded-xl border py-3.5 px-2 cursor-pointer"
                        style={{
                          backgroundColor: selected ? 'var(--soft-green)' : 'var(--surface)',
                          borderColor: selected ? 'var(--primary)' : 'var(--border)',
                          color: 'var(--text)',
                        }}
                      >
                        <span
                          className={
                            size.id === 'sm'
                              ? 'text-sm font-semibold'
                              : size.id === 'lg'
                              ? 'text-xl font-semibold'
                              : 'text-base font-semibold'
                          }
                        >
                          {size.sample}
                        </span>
                        <span className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                          {size.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Language */}
              <Field
                label="Preferred language"
                htmlFor="set-lang"
                hint="Updates shell navigation labels immediately across English, Tamil, Telugu, and Kannada."
              >
                <div className="max-w-xs">
                  <Select
                    id="set-lang"
                    value={languageName}
                    onChange={(e) => handleLanguageChange(e.target.value)}
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </Select>
                </div>
              </Field>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="surface-card rounded-xl p-6 sm:p-7 space-y-2">
              <div className="space-y-1 border-b pb-4">
                <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
                  Notification preferences
                </h2>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  Choose which updates Udyora should highlight in your workspace.
                </p>
              </div>
              <div className="divide-y">
                <Toggle
                  label="Email updates"
                  description="Receive weekly summaries and key account notices."
                  checked={settings.notifications.emailUpdates}
                  onChange={(v) => {
                    updateSettings({ notifications: { emailUpdates: v } });
                    notifySaved();
                  }}
                />
                <Toggle
                  label="Mobile / SMS alerts"
                  description="Get alerts for verification status updates and urgent requests."
                  checked={settings.notifications.mobileAlerts}
                  onChange={(v) => {
                    updateSettings({ notifications: { mobileAlerts: v } });
                    notifySaved();
                  }}
                />
                <Toggle
                  label="Mentor messages"
                  description="Notify when a mentor responds or requests session details."
                  checked={settings.notifications.mentorMessages}
                  onChange={(v) => {
                    updateSettings({ notifications: { mentorMessages: v } });
                    notifySaved();
                  }}
                />
                <Toggle
                  label="Funding & scheme alerts"
                  description="Updates on new MSME grants, eligibility checklists, and deadlines."
                  checked={settings.notifications.fundingAlerts}
                  onChange={(v) => {
                    updateSettings({ notifications: { fundingAlerts: v } });
                    notifySaved();
                  }}
                />
                <Toggle
                  label="Distributor inquiries"
                  description="Alerts when regional distributors review your business profile."
                  checked={settings.notifications.distributorInquiries}
                  onChange={(v) => {
                    updateSettings({ notifications: { distributorInquiries: v } });
                    notifySaved();
                  }}
                />
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="surface-card rounded-xl p-6 sm:p-7 space-y-5">
              <div className="space-y-1 border-b pb-4">
                <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
                  Privacy & Security
                </h2>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  Control visibility preferences and export your local prototype data.
                </p>
              </div>

              <div className="divide-y">
                <Toggle
                  label="Profile visibility"
                  description="Allow signed-in members within Udyora to discover your role summary."
                  checked={settings.privacy.profileVisible}
                  onChange={(v) => {
                    updateSettings({ privacy: { profileVisible: v } });
                    notifySaved();
                  }}
                />
                <Toggle
                  label="Share contact with verified partners"
                  description="Display your email and mobile number only to admin-verified mentors and distributors."
                  checked={settings.privacy.shareContactWithVerified}
                  onChange={(v) => {
                    updateSettings({ privacy: { shareContactWithVerified: v } });
                    notifySaved();
                  }}
                />
                <Toggle
                  label="Local usage preferences"
                  description="Remember your last selected workspace language and display density."
                  checked={settings.privacy.analyticsConsent}
                  onChange={(v) => {
                    updateSettings({ privacy: { analyticsConsent: v } });
                    notifySaved();
                  }}
                />
              </div>

              <div
                className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
                style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
              >
                <div>
                  <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                    Export my local data
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Download a JSON copy of your profile details and saved preferences.
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={handleExportData}>
                  <Download className="h-4 w-4" />
                  Export JSON
                </Button>
              </div>

              <Alert tone="info" title="Prototype security notice">
                Because there is no backend server in this foundation prototype, passwords are
                stored client-side in localStorage for demonstration only. Do not enter real
                production passwords.
              </Alert>
            </div>
          )}

          {activeTab === 'help' && (
            <div className="surface-card rounded-xl p-6 sm:p-7 space-y-6">
              <div className="space-y-1 border-b pb-4">
                <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
                  Help & Support
                </h2>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  Common questions about Udyora’s shared foundation and local prototype state.
                </p>
              </div>

              <div className="divide-y rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                {FAQS.map((faq, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={faq.q}>
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                        className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left text-sm font-medium cursor-pointer"
                        style={{ color: 'var(--text)' }}
                      >
                        <span>{faq.q}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                          style={{ color: 'var(--text-subtle)' }}
                        />
                      </button>
                      {isOpen && (
                        <p
                          className="px-4 pb-4 text-sm leading-relaxed"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {faq.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div
                className="flex flex-col gap-3 rounded-lg p-4 sm:flex-row sm:items-center sm:justify-between"
                style={{ backgroundColor: 'var(--soft-green)' }}
              >
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                    Need to send feedback or a support request?
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Use the prototype Contact page to record an inquiry.
                  </p>
                </div>
                <Link to="/contact">
                  <Button size="sm">Open Contact Page</Button>
                </Link>
              </div>
            </div>
          )}

          {activeTab === 'account' && (
            <div className="surface-card rounded-xl p-6 sm:p-7 space-y-6">
              <div className="space-y-1 border-b pb-4">
                <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
                  Account Management
                </h2>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  Signed in as <strong>{currentUser.fullName}</strong> (
                  {ROLE_LABELS[currentUser.role]}).
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                      Sign out of this session
                    </p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Your profile and saved preferences remain in localStorage.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      logout();
                      navigate('/login');
                    }}
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </Button>
                </div>

                <div className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                      Reset demo prototype data
                    </p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Restores seeded accounts, clears inquiries, and resets theme/preferences.
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => setResetOpen(true)}>
                    <RotateCcw className="h-4 w-4" />
                    Reset Demo Data
                  </Button>
                </div>

                <div
                  className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
                  style={{ borderColor: 'var(--danger-bg)', backgroundColor: 'var(--danger-bg)' }}
                >
                  <div>
                    <p className="text-sm font-semibold" style={{ color: 'var(--danger)' }}>
                      Delete account
                    </p>
                    <p className="text-xs" style={{ color: 'var(--danger)' }}>
                      Permanently removes this profile from your browser’s localStorage.
                    </p>
                  </div>
                  <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
                    <Trash2 className="h-4 w-4" />
                    Delete Account
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset prototype data?"
        description="This will restore the default seeded accounts, clear saved inquiries, reset settings to defaults, and sign you out."
        maxWidth="max-w-md"
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => setResetOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleResetDemo}>Confirm Reset</Button>
        </div>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete your account?"
        description={`This removes ${currentUser.fullName}'s profile from localStorage and signs you out immediately.`}
        maxWidth="max-w-md"
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDeleteAccount}>
            Yes, Delete Account
          </Button>
        </div>
      </Modal>
    </div>
  );
}
