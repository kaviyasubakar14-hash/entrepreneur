import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Edit3, Lock, MapPin, Phone, Mail, Globe2 } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Field,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '../components/UI';
import {
  INDIAN_STATES,
  LANGUAGES,
  ROLE_LABELS,
  normalizeMobile,
  useApp,
} from '../store';
import {
  BUSINESS_DOMAINS,
  LEGAL_STRUCTURES,
  getDomainMeta,
} from '../../shared/complianceEngine';

function getStatusTone(status) {
  if (status === 'verified') return 'green';
  if (status === 'pending') return 'amber';
  return 'red';
}

export default function ProfilePage() {
  const { currentUser, updateProfile, changePassword } = useApp();
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [pwd, setPwd] = useState({ current: '', next: '', confirm: '' });
  const [pwdFeedback, setPwdFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!currentUser) return;
    setForm({
      fullName: currentUser.fullName || '',
      mobile: currentUser.mobile || '',
      email: currentUser.email || '',
      state: currentUser.state || 'Karnataka',
      district: currentUser.district || '',
      city: currentUser.city || '',
      language: currentUser.language || 'English',
      bio: currentUser.bio || '',
      details: { ...(currentUser.details || {}) },
    });
  }, [currentUser]);

  if (!currentUser || !form) return null;

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const updateDetail = (key, value) => {
    setForm((prev) => ({
      ...prev,
      details: { ...prev.details, [key]: value },
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    const nextErrors = {};
    if (!form.fullName.trim()) nextErrors.fullName = 'Full name is required.';
    if (normalizeMobile(form.mobile).length !== 10) {
      nextErrors.mobile = 'Enter a valid 10-digit mobile number.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!form.district.trim()) nextErrors.district = 'District is required.';
    if (!form.city.trim()) nextErrors.city = 'City is required.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const result = await updateProfile(currentUser.id, {
      fullName: form.fullName.trim(),
      mobile: form.mobile,
      email: form.email,
      state: form.state,
      district: form.district.trim(),
      city: form.city.trim(),
      language: form.language,
      bio: form.bio.trim(),
      details: form.details,
    });

    if (!result.ok) {
      setFeedback({ type: 'error', text: result.error });
      return;
    }

    setEditing(false);
    setFeedback({
      type: 'success',
      text: 'Profile details saved to your account.',
    });
  };

  const handleCancel = () => {
    setEditing(false);
    setErrors({});
    setForm({
      fullName: currentUser.fullName || '',
      mobile: currentUser.mobile || '',
      email: currentUser.email || '',
      state: currentUser.state || 'Karnataka',
      district: currentUser.district || '',
      city: currentUser.city || '',
      language: currentUser.language || 'English',
      bio: currentUser.bio || '',
      details: { ...(currentUser.details || {}) },
    });
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwdFeedback({ type: '', text: '' });
    if (!pwd.current) {
      setPwdFeedback({ type: 'error', text: 'Enter your current password.' });
      return;
    }
    if (pwd.next.length < 6) {
      setPwdFeedback({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (pwd.next !== pwd.confirm) {
      setPwdFeedback({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    const res = await changePassword(currentUser.id, pwd.current, pwd.next);
    if (!res.ok) {
      setPwdFeedback({ type: 'error', text: res.error });
      return;
    }
    setPwd({ current: '', next: '', confirm: '' });
    setPwdFeedback({ type: 'success', text: 'Password updated successfully.' });
  };

  const initials = currentUser.fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const selectedFounderDomain = getDomainMeta(
    form?.details?.businessDomain || form?.details?.industry || ''
  );

  const roleDetailsEntries =
    currentUser.role === 'founder'
      ? [
          { key: 'businessName', label: 'Business name' },
          { key: 'businessStage', label: 'Business stage', type: 'select', options: ['Idea', 'Early Stage', 'Operating', 'Scaling'] },
          {
            key: 'businessDomain',
            label: 'Business domain',
            type: 'domain_select',
          },
          {
            key: 'businessSubdomain',
            label: 'Business subdomain',
            type: 'select',
            options: selectedFounderDomain.subdomains,
          },
          {
            key: 'legalStructure',
            label: 'Legal structure',
            type: 'select',
            options: LEGAL_STRUCTURES,
          },
          { key: 'fundingRange', label: 'Funding range', type: 'select', options: ['Under ₹5L', '₹5L – ₹25L', '₹25L – ₹1Cr', 'Above ₹1Cr', 'Bootstrapped for now'] },
        ]
      : currentUser.role === 'mentor'
      ? [
          { key: 'businessDomain', label: 'Business domain', type: 'domain_select' },
          { key: 'expertise', label: 'Area of expertise' },
          { key: 'experienceYears', label: 'Years of experience' },
          { key: 'organization', label: 'Organization / affiliation' },
          { key: 'availability', label: 'Availability' },
        ]
      : currentUser.role === 'distributor'
      ? [
          { key: 'businessDomain', label: 'Business domain', type: 'domain_select' },
          { key: 'companyName', label: 'Company / agency name' },
          { key: 'region', label: 'Distribution region' },
          { key: 'categories', label: 'Product categories' },
          { key: 'products', label: 'Key products distributed' },
          { key: 'networkSize', label: 'Retail network size' },
        ]
      : [
          { key: 'organization', label: 'Organization' },
          { key: 'department', label: 'Department' },
        ];

  const memberSince = new Date(currentUser.createdAt).toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('profile.eyebrow')}
        title={t('profile.title')}
        description={t('profile.description')}
        actions={
          !editing ? (
            <Button onClick={() => setEditing(true)}>
              <Edit3 className="h-4 w-4" />
              {t('profile.editBtn')}
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={handleCancel}>
                {t('profile.cancelBtn')}
              </Button>
              <Button onClick={handleSave}>
                <Check className="h-4 w-4" />
                {t('profile.saveBtn')}
              </Button>
            </>
          )
        }
      />

      {feedback.text && (
        <Alert
          tone={feedback.type === 'success' ? 'success' : 'error'}
          onClose={() => setFeedback({ type: '', text: '' })}
        >
          {feedback.text}
        </Alert>
      )}

      {/* Summary Banner */}
      <div className="surface-card rounded-xl p-6 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-xl font-semibold"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-text)' }}
          >
            {initials}
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold" style={{ color: 'var(--text)' }}>
                {currentUser.fullName}
              </h2>
              <Badge tone="neutral">{ROLE_LABELS[currentUser.role]}</Badge>
              {(currentUser.role === 'mentor' || currentUser.role === 'distributor') && (
                <Badge tone={getStatusTone(currentUser.verificationStatus)}>
                  {currentUser.verificationStatus}
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {currentUser.city}, {currentUser.state}
              </span>
              <span className="inline-flex items-center gap-1">
                <Globe2 className="h-3.5 w-3.5" />
                {currentUser.language}
              </span>
              <span>Member since {memberSince}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-1 text-xs sm:text-right" style={{ color: 'var(--text-subtle)' }}>
          <span className="inline-flex items-center gap-1.5 sm:justify-end">
            <Phone className="h-3.5 w-3.5" /> +91 {currentUser.mobile}
          </span>
          <span className="inline-flex items-center gap-1.5 sm:justify-end">
            <Mail className="h-3.5 w-3.5" /> {currentUser.email}
          </span>
        </div>
      </div>

      {/* Main Profile Form */}
      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-12">
        <div className="surface-card rounded-xl p-6 space-y-5 lg:col-span-7">
          <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
            {t('profile.personalInfo')}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="p-name" error={errors.fullName} required={editing}>
              {editing ? (
                <Input
                  id="p-name"
                  value={form.fullName}
                  error={errors.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                />
              ) : (
                <p className="text-sm py-1.5" style={{ color: 'var(--text)' }}>
                  {currentUser.fullName}
                </p>
              )}
            </Field>

            <Field label="Preferred language" htmlFor="p-lang">
              {editing ? (
                <Select
                  id="p-lang"
                  value={form.language}
                  onChange={(e) => updateField('language', e.target.value)}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </Select>
              ) : (
                <p className="text-sm py-1.5" style={{ color: 'var(--text)' }}>
                  {currentUser.language}
                </p>
              )}
            </Field>

            <Field label="Mobile number" htmlFor="p-mobile" error={errors.mobile} required={editing}>
              {editing ? (
                <Input
                  id="p-mobile"
                  inputMode="numeric"
                  value={form.mobile}
                  error={errors.mobile}
                  onChange={(e) => updateField('mobile', e.target.value)}
                />
              ) : (
                <p className="text-sm py-1.5" style={{ color: 'var(--text)' }}>
                  +91 {currentUser.mobile}
                </p>
              )}
            </Field>

            <Field label="Email address" htmlFor="p-email" error={errors.email} required={editing}>
              {editing ? (
                <Input
                  id="p-email"
                  type="email"
                  value={form.email}
                  error={errors.email}
                  onChange={(e) => updateField('email', e.target.value)}
                />
              ) : (
                <p className="text-sm py-1.5 break-all" style={{ color: 'var(--text)' }}>
                  {currentUser.email}
                </p>
              )}
            </Field>

            <Field label="State" htmlFor="p-state">
              {editing ? (
                <Select
                  id="p-state"
                  value={form.state}
                  onChange={(e) => updateField('state', e.target.value)}
                >
                  {INDIAN_STATES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </Select>
              ) : (
                <p className="text-sm py-1.5" style={{ color: 'var(--text)' }}>
                  {currentUser.state}
                </p>
              )}
            </Field>

            <Field label="District" htmlFor="p-district" error={errors.district} required={editing}>
              {editing ? (
                <Input
                  id="p-district"
                  value={form.district}
                  error={errors.district}
                  onChange={(e) => updateField('district', e.target.value)}
                />
              ) : (
                <p className="text-sm py-1.5" style={{ color: 'var(--text)' }}>
                  {currentUser.district}
                </p>
              )}
            </Field>

            <Field label="City" htmlFor="p-city" error={errors.city} required={editing}>
              {editing ? (
                <Input
                  id="p-city"
                  value={form.city}
                  error={errors.city}
                  onChange={(e) => updateField('city', e.target.value)}
                />
              ) : (
                <p className="text-sm py-1.5" style={{ color: 'var(--text)' }}>
                  {currentUser.city}
                </p>
              )}
            </Field>
          </div>

          <Field label="Short bio" htmlFor="p-bio">
            {editing ? (
              <Textarea
                id="p-bio"
                rows={3}
                placeholder="Share a brief overview of your background or goals..."
                value={form.bio}
                onChange={(e) => updateField('bio', e.target.value)}
              />
            ) : (
              <p className="text-sm leading-relaxed py-1" style={{ color: 'var(--text-muted)' }}>
                {currentUser.bio || 'No bio added yet. Click Edit Profile to add one.'}
              </p>
            )}
          </Field>
        </div>

        {/* Role-specific Details */}
        <div className="surface-card rounded-xl p-6 space-y-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
              {t('profile.roleDetails', { role: ROLE_LABELS[currentUser.role] })}
            </h3>
            <Badge tone="neutral">{ROLE_LABELS[currentUser.role]}</Badge>
          </div>

          <div className="space-y-4">
            {roleDetailsEntries.map((item) => (
              <Field key={item.key} label={item.label} htmlFor={`d-${item.key}`}>
                {editing ? (
                  item.type === 'domain_select' ? (
                    <Select
                      id={`d-${item.key}`}
                      value={
                        getDomainMeta(
                          form.details?.businessDomain || form.details?.industry || ''
                        ).id
                      }
                      onChange={(e) => {
                        const nextMeta = getDomainMeta(e.target.value);
                        setForm((prev) => ({
                          ...prev,
                          details: {
                            ...prev.details,
                            businessDomain: nextMeta.id,
                            ...(currentUser.role === 'founder'
                              ? {
                                  industry: nextMeta.label,
                                  businessSubdomain: nextMeta.subdomains[0] || '',
                                }
                              : {}),
                          },
                        }));
                      }}
                    >
                      {BUSINESS_DOMAINS.map((dom) => (
                        <option key={dom.id} value={dom.id}>
                          {dom.label}
                        </option>
                      ))}
                    </Select>
                  ) : item.type === 'select' ? (
                    <Select
                      id={`d-${item.key}`}
                      value={form.details?.[item.key] || item.options[0] || ''}
                      onChange={(e) => updateDetail(item.key, e.target.value)}
                    >
                      {item.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Input
                      id={`d-${item.key}`}
                      value={form.details?.[item.key] || ''}
                      onChange={(e) => updateDetail(item.key, e.target.value)}
                    />
                  )
                ) : (
                  <p className="text-sm py-1" style={{ color: 'var(--text)' }}>
                    {item.key === 'businessDomain'
                      ? getDomainMeta(
                          currentUser.details?.businessDomain || currentUser.details?.industry
                        ).label
                      : currentUser.details?.[item.key] || '—'}
                  </p>
                )}
              </Field>
            ))}
          </div>
        </div>
      </form>

      {/* Change Password */}
      <form onSubmit={handlePasswordChange} className="surface-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4" style={{ color: 'var(--primary)' }} />
          <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
            {t('profile.updatePassword')}
          </h3>
        </div>
        {pwdFeedback.text && (
          <Alert
            tone={pwdFeedback.type === 'success' ? 'success' : 'error'}
            onClose={() => setPwdFeedback({ type: '', text: '' })}
          >
            {pwdFeedback.text}
          </Alert>
        )}
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Current password" htmlFor="pwd-cur">
            <Input
              id="pwd-cur"
              type="password"
              value={pwd.current}
              onChange={(e) => setPwd({ ...pwd, current: e.target.value })}
            />
          </Field>
          <Field label="New password" htmlFor="pwd-new">
            <Input
              id="pwd-new"
              type="password"
              value={pwd.next}
              onChange={(e) => setPwd({ ...pwd, next: e.target.value })}
            />
          </Field>
          <Field label="Confirm new password" htmlFor="pwd-con">
            <Input
              id="pwd-con"
              type="password"
              value={pwd.confirm}
              onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })}
            />
          </Field>
        </div>
        <div className="flex justify-end">
          <Button type="submit" variant="secondary">
            {t('profile.changePasswordBtn')}
          </Button>
        </div>
      </form>
    </div>
  );
}
