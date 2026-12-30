import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Briefcase, CheckSquare, KeyRound, ShieldCheck, Truck, Users } from 'lucide-react';
import registerBgFounder from '../assets/registerbg.jpg';
import registerBgMentor from '../assets/registerbgm.jpg';
import registerBgDistributor from '../assets/registerbgd.jpg';
import loginEntrepreneursBg from '../assets/login-entrepreneurs-bg.jpg';
import {
  Alert,
  Button,
  Field,
  Input,
  Modal,
  Select,
  UdyoraLogo,
} from '../components/UI';
import {
  INDIAN_STATES,
  ROLE_HOME_ROUTE,
  isRouteAllowedForRole,
  normalizeMobile,
  useApp,
} from '../store';
import { useLanguage } from '../context/LanguageContext';
import {
  BUSINESS_ACTIVITY_OPTIONS,
  BUSINESS_DOMAINS,
  LEGAL_STRUCTURES,
  getDomainMeta,
} from '../../shared/complianceEngine';

const REMEMBERED_ID_KEY = 'udyora_remembered_identifier';

function isStrictTenDigitMobile(value) {
  const raw = String(value || '').trim();
  if (!raw || /[^\d\s+\-()]/.test(raw)) return false;
  return raw.replace(/\D/g, '').length === 10;
}

const TERMS_CHECKLIST_KEYS = [
  'accuracy',
  'financialRisks',
  'dataSecurity',
  'thirdParty',
  'acceptance',
];

const ROLE_OPTIONS = [
  {
    id: 'founder',
    icon: Briefcase,
    bgImage: registerBgFounder,
    bgPosition: 'object-center',
    bgFilter: 'brightness(1.38) contrast(1.06) saturate(1.12)',
    scrim:
      'linear-gradient(180deg, rgba(14, 24, 19, 0.52) 0%, rgba(18, 32, 25, 0.22) 32%, rgba(18, 32, 25, 0.20) 75%, rgba(14, 24, 19, 0.36) 100%)',
    blur: '',
  },
  {
    id: 'mentor',
    icon: Users,
    bgImage: registerBgMentor,
    bgPosition: 'object-[50%_20%]',
    bgFilter: 'brightness(1.0) contrast(1.02) saturate(1.02)',
    scrim:
      'linear-gradient(135deg, rgba(16, 28, 22, 0.72) 0%, rgba(28, 50, 39, 0.58) 50%, rgba(14, 24, 19, 0.76) 100%)',
    blur: 'backdrop-blur-[1.5px]',
  },
  {
    id: 'distributor',
    icon: Truck,
    bgImage: registerBgDistributor,
    bgPosition: 'object-center',
    bgFilter: 'brightness(1.02) contrast(1.02) saturate(1.04)',
    scrim:
      'linear-gradient(135deg, rgba(16, 28, 22, 0.76) 0%, rgba(28, 50, 39, 0.62) 50%, rgba(14, 24, 19, 0.80) 100%)',
    blur: 'backdrop-blur-[2px]',
  },
];

export function RegisterPage() {
  const { register, updateSettings } = useApp();
  const { t } = useTranslation();
  const { languageName, languages, setLanguage } = useLanguage();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    mobile: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'founder',
    state: 'Karnataka',
    district: '',
    city: '',
    language: languageName || 'English',
    // Role-specific details
    businessName: '',
    businessStage: 'Idea',
    industry: 'Food & Beverages',
    businessDomain: 'food_beverages',
    businessSubdomain: 'Packaged Foods & Snacks',
    customDomain: '',
    secondaryDomains: [],
    legalStructure: 'Sole Proprietorship',
    businessActivities: [],
    fundingRange: 'Under ₹5L',
    expertise: '',
    experienceYears: '',
    organization: '',
    availability: 'Weekends (2–4 hrs/week)',
    sessionPrice: '1200',
    companyName: '',
    region: '',
    categories: '',
    products: '',
    networkSize: '',
  });

  // Store error keys (not hardcoded English strings) so messages re-translate live when language changes
  const [errorKeys, setErrorKeys] = useState({});
  const [formErrorKey, setFormErrorKey] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState({
    accuracy: false,
    financialRisks: false,
    dataSecurity: false,
    thirdParty: false,
    acceptance: false,
  });
  const [termsModalOpen, setTermsModalOpen] = useState(false);

  const acceptedTermsCount = TERMS_CHECKLIST_KEYS.filter((k) => Boolean(termsAccepted[k])).length;
  const allTermsAccepted = acceptedTermsCount === TERMS_CHECKLIST_KEYS.length;

  const toggleTerm = (termKey) => {
    setTermsAccepted((prev) => {
      const next = { ...prev, [termKey]: !prev[termKey] };
      if (TERMS_CHECKLIST_KEYS.every((k) => Boolean(next[k])) && errorKeys.termsChecklist) {
        setErrorKeys((errPrev) => ({ ...errPrev, termsChecklist: '' }));
      }
      return next;
    });
  };

  const toggleAllTerms = () => {
    const target = !allTermsAccepted;
    const next = {};
    TERMS_CHECKLIST_KEYS.forEach((k) => {
      next[k] = target;
    });
    setTermsAccepted(next);
    if (target && errorKeys.termsChecklist) {
      setErrorKeys((prev) => ({ ...prev, termsChecklist: '' }));
    }
  };

  // Keep form language synced if user changes top-navbar LanguageSelector
  useEffect(() => {
    setForm((prev) =>
      prev.language === languageName ? prev : { ...prev, language: languageName }
    );
  }, [languageName]);

  const update = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key === 'role' && value !== form.role) {
      const reset = {};
      TERMS_CHECKLIST_KEYS.forEach((k) => {
        reset[k] = false;
      });
      setTermsAccepted(reset);
      setErrorKeys((prev) => ({ ...prev, termsChecklist: '', customDomain: '' }));
    }
    if (key === 'mobile') {
      const digits = String(value || '').replace(/\D/g, '');
      const hasBadChars = /[^\d\s+\-()]/.test(String(value || ''));
      if (digits.length > 10 || hasBadChars) {
        setErrorKeys((prev) => ({ ...prev, mobile: 'register.errors.mobileInvalid' }));
      } else if (errorKeys.mobile) {
        setErrorKeys((prev) => ({ ...prev, mobile: '' }));
      }
    } else if (errorKeys[key]) {
      setErrorKeys((prev) => ({ ...prev, [key]: '' }));
    }
    if (key === 'language') {
      setLanguage(value);
      updateSettings({ language: value });
    }
  };

  const validate = () => {
    const next = {};
    if (!form.fullName.trim()) next.fullName = 'register.errors.fullNameRequired';
    if (!isStrictTenDigitMobile(form.mobile)) {
      next.mobile = 'register.errors.mobileInvalid';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'register.errors.emailInvalid';
    }
    if (form.password.length < 6) {
      next.password = 'register.errors.passwordShort';
    }
    if (form.confirmPassword !== form.password) {
      next.confirmPassword = 'register.errors.passwordMismatch';
    }
    if (!form.state) next.state = 'register.errors.stateRequired';
    if (!form.district.trim()) next.district = 'register.errors.districtRequired';
    if (!form.city.trim()) next.city = 'register.errors.cityRequired';

    if (form.role === 'founder') {
      if (!form.businessDomain && !form.industry.trim()) {
        next.industry = 'register.errors.industryRequired';
      }
      if (getDomainMeta(form.businessDomain).id === 'other' && !form.customDomain.trim()) {
        next.customDomain = 'register.errors.customDomainRequired';
      }
    } else if (form.role === 'mentor') {
      if (getDomainMeta(form.businessDomain).id === 'other' && !form.customDomain.trim()) {
        next.customDomain = 'register.errors.customDomainRequired';
      }
      if (!form.expertise.trim()) next.expertise = 'register.errors.expertiseRequired';
      if (!form.experienceYears || Number(form.experienceYears) < 1) {
        next.experienceYears = 'register.errors.experienceRequired';
      }
    } else if (form.role === 'distributor') {
      if (getDomainMeta(form.businessDomain).id === 'other' && !form.customDomain.trim()) {
        next.customDomain = 'register.errors.customDomainRequired';
      }
      if (!form.companyName.trim()) next.companyName = 'register.errors.companyRequired';
      if (!form.region.trim()) next.region = 'register.errors.regionRequired';
    }

    if (!TERMS_CHECKLIST_KEYS.every((k) => Boolean(termsAccepted[k]))) {
      next.termsChecklist = 'register.errors.termsRequired';
    }

    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setFormErrorKey('');
    const nextErrors = validate();
    setErrorKeys(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstErr = Object.values(nextErrors)[0];
      if (firstErr) setFormErrorKey(firstErr);
      return;
    }

    const selectedDomainMeta = getDomainMeta(form.businessDomain || form.industry);
    const customDomainClean = selectedDomainMeta.id === 'other' ? form.customDomain.trim() : '';
    const details =
      form.role === 'founder'
        ? {
            businessName: form.businessName.trim() || 'Not specified yet',
            businessStage: form.businessStage,
            industry: customDomainClean || selectedDomainMeta.label,
            businessDomain: selectedDomainMeta.id,
            customDomain: customDomainClean,
            businessSubdomain:
              customDomainClean && (!form.businessSubdomain || selectedDomainMeta.subdomains.includes(form.businessSubdomain))
                ? customDomainClean
                : form.businessSubdomain || selectedDomainMeta.subdomains[0] || '',
            secondaryDomains: Array.isArray(form.secondaryDomains) ? form.secondaryDomains : [],
            legalStructure: form.legalStructure || 'Sole Proprietorship',
            businessActivities: Array.isArray(form.businessActivities) ? form.businessActivities : [],
            hasPhysicalPremises: (form.businessActivities || []).includes('physical_premises'),
            sellsOnline: (form.businessActivities || []).includes('sells_online'),
            interstateSales: (form.businessActivities || []).includes('interstate_sales'),
            exportsGoodsOrServices: (form.businessActivities || []).includes('exports'),
            fundingRange: form.fundingRange,
          }
        : form.role === 'mentor'
        ? {
            businessDomain: selectedDomainMeta.id,
            customDomain: customDomainClean,
            secondaryDomains: Array.isArray(form.secondaryDomains)
              ? form.secondaryDomains.filter((d) => d !== selectedDomainMeta.id)
              : [],
            expertise: form.expertise.trim(),
            experienceYears: String(form.experienceYears).trim(),
            organization: form.organization.trim(),
            availability: form.availability,
            sessionPrice: Number(form.sessionPrice) || 1200,
          }
        : {
            businessDomain: selectedDomainMeta.id,
            customDomain: customDomainClean,
            companyName: form.companyName.trim(),
            region: form.region.trim(),
            categories:
              form.categories.trim() || customDomainClean || selectedDomainMeta.label || 'General Trade',
            products: form.products.trim(),
            networkSize: form.networkSize.trim() || 'Growing network',
          };

    setSubmitting(true);
    const result = await register({
      fullName: form.fullName,
      mobile: form.mobile,
      email: form.email,
      password: form.password,
      role: form.role,
      state: form.state,
      district: form.district,
      city: form.city,
      language: form.language,
      details,
    });
    setSubmitting(false);

    if (!result.ok) {
      setFormErrorKey(
        result.errorCode ? `register.errors.${result.errorCode}` : result.error
      );
      return;
    }

    const roleHome = ROLE_HOME_ROUTE[result.user.role] || '/founder-hub';
    navigate(roleHome, { replace: true });
  };

  const activeRole =
    ROLE_OPTIONS.find((option) => option.id === form.role) || ROLE_OPTIONS[0];
  const activeRoleLabel = t(`roles.${form.role}.label`);
  const roleTermsKey = form.role === 'mentor' || form.role === 'distributor' ? form.role : 'founder';
  const roleTermsSections = t(`register.terms.byRole.${roleTermsKey}.sections`, {
    returnObjects: true,
    defaultValue: [],
  });

  return (
    <div className="relative min-h-[calc(100vh-4rem)] w-full overflow-hidden">
      {/* Crossfading role-specific background photos */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {ROLE_OPTIONS.map((option) => (
          <img
            key={option.id}
            src={option.bgImage}
            alt=""
            style={{ filter: option.bgFilter }}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ease-in-out ${option.bgPosition} ${
              form.role === option.id ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
        {/* Role-tuned protective scrim keeps each photo vibrant while maintaining contrast */}
        <div
          className={`absolute inset-0 transition-all duration-500 ${activeRole.blur}`}
          style={{ background: activeRole.scrim }}
        />
      </div>

      {/* Foreground content */}
      <div className="relative z-10 mx-auto max-w-3xl px-4 py-10 sm:px-6 md:py-14">
        <div className="mb-7 space-y-2.5">
          <span
            className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white"
            style={{
              backgroundColor: 'rgba(18, 32, 25, 0.55)',
              borderColor: 'rgba(255, 255, 255, 0.35)',
              backdropFilter: 'blur(8px)',
            }}
          >
            {t(`roles.${form.role}.registerTagline`)}
          </span>
          <h1
            className="text-2xl font-semibold text-white sm:text-3xl"
            style={{ textShadow: '0 2px 10px rgba(0, 0, 0, 0.55)' }}
          >
            {t('register.heading')}
          </h1>
          <p
            className="max-w-2xl text-sm leading-relaxed sm:text-[0.95rem]"
            style={{
              color: '#F4F8F5',
              textShadow: '0 1px 6px rgba(0, 0, 0, 0.55)',
            }}
          >
            {t('register.subtitle')}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="register-form-surface rounded-2xl p-5 backdrop-blur-md sm:p-8 space-y-7"
          noValidate
        >
          <div className="flex justify-center pb-1">
            <UdyoraLogo compact size="xl" />
          </div>

          {formErrorKey && (
            <Alert tone="error" onClose={() => setFormErrorKey('')}>
              {t(formErrorKey)}
            </Alert>
          )}

          {/* Role Selector */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
              {t('register.stepRole')}
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {ROLE_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = form.role === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => update('role', option.id)}
                    className="flex flex-col items-start rounded-xl border p-4 text-left transition-colors cursor-pointer"
                    style={{
                      backgroundColor: selected ? 'var(--soft-green)' : 'var(--surface)',
                      borderColor: selected ? 'var(--primary)' : 'var(--border)',
                    }}
                  >
                    <Icon
                      className="h-5 w-5"
                      style={{ color: selected ? 'var(--primary)' : 'var(--text-muted)' }}
                    />
                    <span
                      className="mt-2.5 text-sm font-semibold"
                      style={{ color: 'var(--text)' }}
                    >
                      {t(`roles.${option.id}.label`)}
                    </span>
                    <span className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {t(`roles.${option.id}.desc`)}
                    </span>
                  </button>
                );
              })}
            </div>
            {form.role !== 'founder' && (
              <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
                {t('register.pendingNotePrefix', { role: activeRoleLabel })}{' '}
                <strong>{t('register.pendingBadge')}</strong>{' '}
                {t('register.pendingNoteSuffix')}
              </p>
            )}
          </section>

          {/* Personal & Account Details */}
          <section className="space-y-4 border-t pt-6">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
              {t('register.stepPersonal')}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={t('register.fullName')}
                htmlFor="reg-name"
                required
                error={errorKeys.fullName ? t(errorKeys.fullName) : ''}
              >
                <Input
                  id="reg-name"
                  placeholder={t('register.fullNamePlaceholder')}
                  value={form.fullName}
                  error={errorKeys.fullName}
                  onChange={(e) => update('fullName', e.target.value)}
                />
              </Field>
              <Field
                label={t('register.mobile')}
                htmlFor="reg-mobile"
                required
                error={errorKeys.mobile ? t(errorKeys.mobile) : ''}
              >
                <Input
                  id="reg-mobile"
                  inputMode="numeric"
                  placeholder={t('register.mobilePlaceholder')}
                  value={form.mobile}
                  error={errorKeys.mobile}
                  onChange={(e) => update('mobile', e.target.value)}
                  onBlur={() => {
                    if (form.mobile.trim() && !isStrictTenDigitMobile(form.mobile)) {
                      setErrorKeys((prev) => ({
                        ...prev,
                        mobile: 'register.errors.mobileInvalid',
                      }));
                    }
                  }}
                />
              </Field>
            </div>

            <Field
              label={t('register.email')}
              htmlFor="reg-email"
              required
              error={errorKeys.email ? t(errorKeys.email) : ''}
            >
              <Input
                id="reg-email"
                type="email"
                placeholder={t('register.emailPlaceholder')}
                value={form.email}
                error={errorKeys.email}
                onChange={(e) => update('email', e.target.value)}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={t('register.password')}
                htmlFor="reg-password"
                required
                error={errorKeys.password ? t(errorKeys.password) : ''}
                hint={t('register.passwordHint')}
              >
                <Input
                  id="reg-password"
                  type="password"
                  placeholder={t('register.passwordPlaceholder')}
                  value={form.password}
                  error={errorKeys.password}
                  onChange={(e) => update('password', e.target.value)}
                />
              </Field>
              <Field
                label={t('register.confirmPassword')}
                htmlFor="reg-confirm"
                required
                error={errorKeys.confirmPassword ? t(errorKeys.confirmPassword) : ''}
              >
                <Input
                  id="reg-confirm"
                  type="password"
                  placeholder={t('register.confirmPasswordPlaceholder')}
                  value={form.confirmPassword}
                  error={errorKeys.confirmPassword}
                  onChange={(e) => update('confirmPassword', e.target.value)}
                />
              </Field>
            </div>
          </section>

          {/* Location & Language */}
          <section className="space-y-4 border-t pt-6">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
              {t('register.stepLocation')}
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field
                label={t('register.state')}
                htmlFor="reg-state"
                required
                error={errorKeys.state ? t(errorKeys.state) : ''}
              >
                <Select
                  id="reg-state"
                  value={form.state}
                  error={errorKeys.state}
                  onChange={(e) => update('state', e.target.value)}
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label={t('register.district')}
                htmlFor="reg-district"
                required
                error={errorKeys.district ? t(errorKeys.district) : ''}
              >
                <Input
                  id="reg-district"
                  placeholder={t('register.districtPlaceholder')}
                  value={form.district}
                  error={errorKeys.district}
                  onChange={(e) => update('district', e.target.value)}
                />
              </Field>
              <Field
                label={t('register.city')}
                htmlFor="reg-city"
                required
                error={errorKeys.city ? t(errorKeys.city) : ''}
              >
                <Input
                  id="reg-city"
                  placeholder={t('register.cityPlaceholder')}
                  value={form.city}
                  error={errorKeys.city}
                  onChange={(e) => update('city', e.target.value)}
                />
              </Field>
            </div>

            <Field label={t('register.preferredLanguage')} htmlFor="reg-language" required>
              <Select
                id="reg-language"
                value={form.language}
                onChange={(e) => update('language', e.target.value)}
              >
                {languages.map((lang) => (
                  <option key={lang.code} value={lang.name}>
                    {lang.code === 'en' ? lang.nativeName : `${lang.nativeName} (${lang.name})`}
                  </option>
                ))}
              </Select>
            </Field>
          </section>

          {/* Role-specific details */}
          <section className="space-y-4 border-t pt-6">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
              {t('register.stepRoleDetails', { role: activeRoleLabel })}
            </h2>

            {form.role === 'founder' && (() => {
              const currentDomainMeta = getDomainMeta(form.businessDomain || form.industry);
              const toggleSecondary = (domId) => {
                setForm((prev) => {
                  const existing = Array.isArray(prev.secondaryDomains) ? prev.secondaryDomains : [];
                  const next = existing.includes(domId)
                    ? existing.filter((d) => d !== domId)
                    : [...existing, domId];
                  return { ...prev, secondaryDomains: next };
                });
              };
              const toggleActivity = (actId) => {
                setForm((prev) => {
                  const existing = Array.isArray(prev.businessActivities) ? prev.businessActivities : [];
                  const next = existing.includes(actId)
                    ? existing.filter((a) => a !== actId)
                    : [...existing, actId];
                  return { ...prev, businessActivities: next };
                });
              };

              return (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={t('register.founder.businessName')} htmlFor="f-bname">
                      <Input
                        id="f-bname"
                        placeholder={t('register.founder.businessNamePlaceholder')}
                        value={form.businessName}
                        onChange={(e) => update('businessName', e.target.value)}
                      />
                    </Field>
                    <Field label={t('register.founder.businessStage')} htmlFor="f-stage">
                      <Select
                        id="f-stage"
                        value={form.businessStage}
                        onChange={(e) => update('businessStage', e.target.value)}
                      >
                        <option value="Idea">{t('register.founder.stages.idea')}</option>
                        <option value="Early Stage">{t('register.founder.stages.early')}</option>
                        <option value="Operating">{t('register.founder.stages.operating')}</option>
                        <option value="Scaling">{t('register.founder.stages.scaling')}</option>
                      </Select>
                    </Field>
                    <Field
                      label={t('register.founder.industry')}
                      htmlFor="f-industry"
                      required
                      error={errorKeys.industry ? t(errorKeys.industry) : ''}
                    >
                      <Select
                        id="f-industry"
                        value={currentDomainMeta.id}
                        error={errorKeys.industry}
                        onChange={(e) => {
                          const nextMeta = getDomainMeta(e.target.value);
                          setForm((prev) => ({
                            ...prev,
                            businessDomain: nextMeta.id,
                            industry: nextMeta.label,
                            businessSubdomain: nextMeta.subdomains[0] || '',
                            secondaryDomains: (prev.secondaryDomains || []).filter(
                              (d) => d !== nextMeta.id
                            ),
                          }));
                          if (errorKeys.industry) {
                            setErrorKeys((prev) => ({ ...prev, industry: '' }));
                          }
                        }}
                      >
                        {BUSINESS_DOMAINS.map((dom) => (
                          <option key={dom.id} value={dom.id}>
                            {dom.id === 'other' ? 'Other (Type your own domain)' : dom.label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    {currentDomainMeta.id === 'other' && (
                      <Field
                        label="Type your Primary Business Domain"
                        htmlFor="f-custom-domain"
                        required
                        error={errorKeys.customDomain ? t(errorKeys.customDomain) : ''}
                      >
                        <Input
                          id="f-custom-domain"
                          placeholder="e.g., Renewable Energy, Jewellery, Pet Care, EdTech"
                          value={form.customDomain}
                          error={errorKeys.customDomain}
                          onChange={(e) => update('customDomain', e.target.value)}
                        />
                      </Field>
                    )}
                    <Field label="Business subdomain" htmlFor="f-subdomain" required>
                      {currentDomainMeta.id === 'other' ? (
                        <Input
                          id="f-subdomain"
                          placeholder="e.g., Solar Rooftop Installations, Custom Silverware"
                          value={form.businessSubdomain === 'Local Micro Enterprise' ? '' : form.businessSubdomain}
                          onChange={(e) => update('businessSubdomain', e.target.value)}
                        />
                      ) : (
                        <Select
                          id="f-subdomain"
                          value={form.businessSubdomain || currentDomainMeta.subdomains[0] || ''}
                          onChange={(e) => update('businessSubdomain', e.target.value)}
                        >
                          {currentDomainMeta.subdomains.map((sub) => (
                            <option key={sub} value={sub}>
                              {sub}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                    <Field label="Legal structure" htmlFor="f-legal">
                      <Select
                        id="f-legal"
                        value={form.legalStructure}
                        onChange={(e) => update('legalStructure', e.target.value)}
                      >
                        {LEGAL_STRUCTURES.map((ls) => (
                          <option key={ls} value={ls}>
                            {ls}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label={t('register.founder.fundingRange')} htmlFor="f-funding">
                      <Select
                        id="f-funding"
                        value={form.fundingRange}
                        onChange={(e) => update('fundingRange', e.target.value)}
                      >
                        <option value="Under ₹5L">{t('register.founder.ranges.under5')}</option>
                        <option value="₹5L – ₹25L">{t('register.founder.ranges.5to25')}</option>
                        <option value="₹25L – ₹1Cr">{t('register.founder.ranges.25to100')}</option>
                        <option value="Above ₹1Cr">{t('register.founder.ranges.above100')}</option>
                        <option value="Bootstrapped for now">
                          {t('register.founder.ranges.bootstrapped')}
                        </option>
                      </Select>
                    </Field>
                  </div>

                  {/* Multi-domain & Activity Selection */}
                  <div className="space-y-2 rounded-xl border p-3.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}>
                    <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                      Additional domains (optional — if your business operates in multiple sectors)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {BUSINESS_DOMAINS.filter((d) => d.id !== currentDomainMeta.id && d.id !== 'other').map((dom) => {
                        const checked = (form.secondaryDomains || []).includes(dom.id);
                        return (
                          <button
                            key={dom.id}
                            type="button"
                            onClick={() => toggleSecondary(dom.id)}
                            className="rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer"
                            style={{
                              backgroundColor: checked ? 'var(--soft-green)' : 'var(--surface)',
                              borderColor: checked ? 'var(--primary)' : 'var(--border)',
                              color: checked ? 'var(--primary)' : 'var(--text-muted)',
                            }}
                          >
                            {checked ? '✓ ' : '+ '}
                            {dom.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2 rounded-xl border p-3.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}>
                    <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                      Business activities (helps tailor compliance checklists)
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {BUSINESS_ACTIVITY_OPTIONS.slice(0, 4).map((act) => {
                        const checked = (form.businessActivities || []).includes(act.id);
                        return (
                          <label key={act.id} className="flex items-start gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-muted)' }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleActivity(act.id)}
                              className="mt-0.5 accent-[#315C49]"
                            />
                            <span>{act.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {form.role === 'mentor' && (() => {
              const primaryDomId = getDomainMeta(form.businessDomain).id;
              const toggleMentorSecondary = (domId) => {
                const curr = Array.isArray(form.secondaryDomains) ? form.secondaryDomains : [];
                update(
                  'secondaryDomains',
                  curr.includes(domId) ? curr.filter((x) => x !== domId) : [...curr, domId]
                );
              };
              return (
              <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Primary Business Domain" htmlFor="m-domain" required>
                  <Select
                    id="m-domain"
                    value={primaryDomId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      update('businessDomain', nextId);
                      if (Array.isArray(form.secondaryDomains)) {
                        update(
                          'secondaryDomains',
                          form.secondaryDomains.filter((d) => d !== nextId)
                        );
                      }
                    }}
                  >
                    {BUSINESS_DOMAINS.map((dom) => (
                      <option key={dom.id} value={dom.id}>
                        {dom.id === 'other' ? 'Other (Type your own domain)' : dom.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                {primaryDomId === 'other' && (
                  <Field
                    label="Type your Primary Business Domain"
                    htmlFor="m-custom-domain"
                    required
                    error={errorKeys.customDomain ? t(errorKeys.customDomain) : ''}
                  >
                    <Input
                      id="m-custom-domain"
                      placeholder="e.g., Renewable Energy, EdTech, Agritech, Jewellery"
                      value={form.customDomain}
                      error={errorKeys.customDomain}
                      onChange={(e) => update('customDomain', e.target.value)}
                    />
                  </Field>
                )}
                <Field
                  label={t('register.mentor.expertise')}
                  htmlFor="m-expertise"
                  required
                  error={errorKeys.expertise ? t(errorKeys.expertise) : ''}
                >
                  <Input
                    id="m-expertise"
                    placeholder={t('register.mentor.expertisePlaceholder')}
                    value={form.expertise}
                    error={errorKeys.expertise}
                    onChange={(e) => update('expertise', e.target.value)}
                  />
                </Field>
                <Field
                  label={t('register.mentor.experienceYears')}
                  htmlFor="m-exp"
                  required
                  error={errorKeys.experienceYears ? t(errorKeys.experienceYears) : ''}
                >
                  <Input
                    id="m-exp"
                    type="number"
                    min="1"
                    max="60"
                    placeholder={t('register.mentor.experiencePlaceholder')}
                    value={form.experienceYears}
                    error={errorKeys.experienceYears}
                    onChange={(e) => update('experienceYears', e.target.value)}
                  />
                </Field>
                <Field label={t('register.mentor.organization')} htmlFor="m-org">
                  <Input
                    id="m-org"
                    placeholder={t('register.mentor.organizationPlaceholder')}
                    value={form.organization}
                    onChange={(e) => update('organization', e.target.value)}
                  />
                </Field>
                <Field label={t('register.mentor.availability')} htmlFor="m-avail">
                  <Select
                    id="m-avail"
                    value={form.availability}
                    onChange={(e) => update('availability', e.target.value)}
                  >
                    <option value="Weekends (2–4 hrs/week)">
                      {t('register.mentor.availOptions.weekends')}
                    </option>
                    <option value="Weekday Evenings">
                      {t('register.mentor.availOptions.evenings')}
                    </option>
                    <option value="Flexible / By Appointment">
                      {t('register.mentor.availOptions.flexible')}
                    </option>
                  </Select>
                </Field>
                <Field label="Session Fee (INR)" htmlFor="m-price">
                  <Input
                    id="m-price"
                    type="number"
                    min="100"
                    step="50"
                    value={form.sessionPrice}
                    onChange={(e) => update('sessionPrice', e.target.value)}
                  />
                </Field>
              </div>
              <div className="space-y-2 rounded-xl border p-3.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}>
                <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                  Additional Business Domains (optional multi-domain mentoring)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {BUSINESS_DOMAINS.filter((d) => d.id !== primaryDomId && d.id !== 'other').map((dom) => {
                    const checked = (form.secondaryDomains || []).includes(dom.id);
                    return (
                      <button
                        key={dom.id}
                        type="button"
                        onClick={() => toggleMentorSecondary(dom.id)}
                        className="rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer"
                        style={{
                          backgroundColor: checked ? 'var(--soft-green)' : 'var(--surface)',
                          borderColor: checked ? 'var(--primary)' : 'var(--border)',
                          color: checked ? 'var(--primary)' : 'var(--text-muted)',
                        }}
                      >
                        {checked ? '✓ ' : '+ '}
                        {dom.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              </div>
              );
            })()}

            {form.role === 'distributor' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Business Domain" htmlFor="d-domain" required>
                  <Select
                    id="d-domain"
                    value={getDomainMeta(form.businessDomain).id}
                    onChange={(e) => update('businessDomain', e.target.value)}
                  >
                    {BUSINESS_DOMAINS.map((dom) => (
                      <option key={dom.id} value={dom.id}>
                        {dom.id === 'other' ? 'Other (Type your own domain)' : dom.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                {getDomainMeta(form.businessDomain).id === 'other' && (
                  <Field
                    label="Type your Primary Business Domain"
                    htmlFor="d-custom-domain"
                    required
                    error={errorKeys.customDomain ? t(errorKeys.customDomain) : ''}
                  >
                    <Input
                      id="d-custom-domain"
                      placeholder="e.g., Automotive Parts, Agro Inputs, Medical Supplies"
                      value={form.customDomain}
                      error={errorKeys.customDomain}
                      onChange={(e) => update('customDomain', e.target.value)}
                    />
                  </Field>
                )}
                <Field
                  label={t('register.distributor.companyName')}
                  htmlFor="d-company"
                  required
                  error={errorKeys.companyName ? t(errorKeys.companyName) : ''}
                >
                  <Input
                    id="d-company"
                    placeholder={t('register.distributor.companyPlaceholder')}
                    value={form.companyName}
                    error={errorKeys.companyName}
                    onChange={(e) => update('companyName', e.target.value)}
                  />
                </Field>
                <Field
                  label={t('register.distributor.region')}
                  htmlFor="d-region"
                  required
                  error={errorKeys.region ? t(errorKeys.region) : ''}
                >
                  <Input
                    id="d-region"
                    placeholder={t('register.distributor.regionPlaceholder')}
                    value={form.region}
                    error={errorKeys.region}
                    onChange={(e) => update('region', e.target.value)}
                  />
                </Field>
                <Field label={t('register.distributor.categories')} htmlFor="d-cat">
                  <Input
                    id="d-cat"
                    placeholder={t('register.distributor.categoriesPlaceholder')}
                    value={form.categories}
                    onChange={(e) => update('categories', e.target.value)}
                  />
                </Field>
                <Field label="Key Products Distributed (comma-separated)" htmlFor="d-products">
                  <Input
                    id="d-products"
                    placeholder="e.g. Millet Flakes, Organic Jaggery, Cold-Pressed Oil"
                    value={form.products}
                    onChange={(e) => update('products', e.target.value)}
                  />
                </Field>
                <Field label={t('register.distributor.networkSize')} htmlFor="d-net">
                  <Input
                    id="d-net"
                    placeholder={t('register.distributor.networkPlaceholder')}
                    value={form.networkSize}
                    onChange={(e) => update('networkSize', e.target.value)}
                  />
                </Field>
              </div>
            )}
          </section>

          {/* 4. Terms & Conditions Checklist */}
          <section
            aria-labelledby="register-terms-heading"
            className="space-y-3 rounded-xl border p-4"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              borderColor: errorKeys.termsChecklist ? 'var(--danger)' : 'var(--border)',
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--primary)' }} />
                <div>
                  <h2
                    id="register-terms-heading"
                    className="text-sm font-semibold"
                    style={{ color: 'var(--text)' }}
                  >
                    {t(`register.terms.byRole.${roleTermsKey}.title`, {
                      defaultValue: t('register.terms.title'),
                    })}{' '}
                    <span style={{ color: 'var(--danger)' }}>*</span>
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTermsModalOpen(true)}
                className="text-xs font-semibold underline underline-offset-2 hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--primary)' }}
              >
                {t('register.terms.viewFull')}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label
                htmlFor="terms-accept-all"
                className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer"
                style={{ color: 'var(--primary)' }}
              >
                <input
                  id="terms-accept-all"
                  type="checkbox"
                  checked={allTermsAccepted}
                  onChange={toggleAllTerms}
                  className="h-4 w-4 accent-[#315C49] cursor-pointer"
                />
                <CheckSquare className="h-3.5 w-3.5" />
                <span>
                  {t(`register.terms.byRole.${roleTermsKey}.acceptAll`, {
                    defaultValue: t('register.terms.acceptAll'),
                  })}
                </span>
              </label>
            </div>

            {errorKeys.termsChecklist && (
              <p role="alert" className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
                {t(errorKeys.termsChecklist)}
              </p>
            )}
          </section>

          <div className="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {t('register.haveAccount')}{' '}
              <Link
                to="/login"
                className="font-semibold underline underline-offset-2 hover:opacity-85"
                style={{ color: 'var(--primary)' }}
              >
                {t('register.loginLink')}
              </Link>
            </p>
            <Button type="submit" size="lg" className="w-full sm:w-auto">
              {t('register.submit')}
            </Button>
          </div>
        </form>

        <Modal
          open={termsModalOpen}
          onClose={() => setTermsModalOpen(false)}
          title={t(`register.terms.byRole.${roleTermsKey}.modalTitle`, {
            defaultValue: t('register.terms.modalTitle'),
          })}
        >
          <div className="space-y-3 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {(Array.isArray(roleTermsSections) && roleTermsSections.length > 0
              ? roleTermsSections
              : Array.isArray(t('register.terms.sections', { returnObjects: true }))
              ? t('register.terms.sections', { returnObjects: true })
              : []
            ).map((sec, idx) => (
              <div
                key={idx}
                className="rounded-lg border p-3"
                style={{
                  backgroundColor: 'var(--surface-subtle)',
                  borderColor: 'var(--border)',
                }}
              >
                <p className="font-semibold" style={{ color: 'var(--text)' }}>
                  {sec.heading}
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  {(sec.points || []).map((pt, pIdx) => (
                    <li key={pIdx}>{pt}</li>
                  ))}
                </ul>
              </div>
            ))}
            <p className="rounded-lg border p-2.5 font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--text)' }}>
              {t(`register.terms.byRole.${roleTermsKey}.modalFooter`, {
                defaultValue: t('register.terms.modalFooter'),
              })}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              {!allTermsAccepted && (
                <Button
                  type="button"
                  onClick={() => {
                    if (!allTermsAccepted) toggleAllTerms();
                    setTermsModalOpen(false);
                  }}
                >
                  {t('register.terms.agreeButton')}
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                onClick={() => setTermsModalOpen(false)}
              >
                {t('register.terms.closeModal')}
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login, resetPasswordByMobile } = useApp();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const [selectedRole, setSelectedRole] = useState('founder');
  const [identifier, setIdentifier] = useState(() => {
    try {
      return window.localStorage.getItem(REMEMBERED_ID_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBERED_ID_KEY));
    } catch {
      return false;
    }
  });
  const [password, setPassword] = useState('');
  const [errorKey, setErrorKey] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Forgot password modal state
  const [fpMobile, setFpMobile] = useState('');
  const [fpPassword, setFpPassword] = useState('');
  const [fpConfirm, setFpConfirm] = useState('');
  const [fpMessage, setFpMessage] = useState({ type: '', key: '' });

  const activeRole =
    ROLE_OPTIONS.find((option) => option.id === selectedRole) || ROLE_OPTIONS[0];

  const handleLogin = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorKey('');
    const trimmed = identifier.trim();
    const isEmail = trimmed.includes('@');
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    const isValidMobile = isStrictTenDigitMobile(trimmed);

    if (!trimmed || (isEmail ? !isValidEmail : !isValidMobile)) {
      setErrorKey('login.errors.identifierRequired');
      return;
    }
    if (!password) {
      setErrorKey('login.errors.passwordRequired');
      return;
    }

    setSubmitting(true);
    const result = await login(trimmed, password, selectedRole);
    setSubmitting(false);
    if (!result.ok) {
      if (result.errorCode === 'roleMismatch' && result.error) {
        setErrorKey(result.error);
      } else {
        setErrorKey(result.errorCode ? `login.errors.${result.errorCode}` : result.error);
      }
      return;
    }

    // Never store passwords — only remember non-sensitive email/mobile identifier when opted in
    try {
      if (rememberMe) {
        window.localStorage.setItem(REMEMBERED_ID_KEY, trimmed);
      } else {
        window.localStorage.removeItem(REMEMBERED_ID_KEY);
      }
    } catch {
      // Ignore storage errors
    }

    const intended = location.state?.from;
    const roleHome = ROLE_HOME_ROUTE[result.user.role] || '/founder-hub';
    const canResumeIntended =
      intended &&
      intended !== '/login' &&
      intended !== '/register' &&
      intended !== '/' &&
      isRouteAllowedForRole(intended, result.user.role);
    navigate(canResumeIntended ? intended : roleHome, { replace: true });
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setFpMessage({ type: '', key: '' });
    if (!isStrictTenDigitMobile(fpMobile)) {
      setFpMessage({ type: 'error', key: 'login.reset.invalidMobile' });
      return;
    }
    if (fpPassword.length < 6) {
      setFpMessage({ type: 'error', key: 'login.reset.shortPassword' });
      return;
    }
    if (fpPassword !== fpConfirm) {
      setFpMessage({ type: 'error', key: 'login.reset.mismatch' });
      return;
    }

    const result = await resetPasswordByMobile(fpMobile, fpPassword);
    if (!result.ok) {
      setFpMessage({
        type: 'error',
        key: result.errorCode ? `login.reset.${result.errorCode}` : result.error,
      });
      return;
    }

    setFpMessage({ type: 'success', key: 'login.reset.success' });
    setIdentifier(normalizeMobile(fpMobile));
    setPassword('');
    setFpPassword('');
    setFpConfirm('');
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] w-full overflow-hidden">
      {/* Entrepreneur-themed login background with protective contrast scrim */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <img
          src={loginEntrepreneursBg}
          alt=""
          className="h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(14, 30, 22, 0.72) 0%, rgba(18, 36, 27, 0.52) 50%, rgba(12, 26, 19, 0.64) 100%)',
          }}
        />
      </div>

      {/* Foreground content */}
      <div className="relative z-10 mx-auto max-w-3xl px-4 py-10 sm:px-6 md:py-14">
        <div className="mb-7 space-y-2.5">
          <span
            className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white"
            style={{
              backgroundColor: 'rgba(18, 32, 25, 0.55)',
              borderColor: 'rgba(255, 255, 255, 0.35)',
              backdropFilter: 'blur(8px)',
            }}
          >
            {t(`roles.${selectedRole}.loginTagline`)}
          </span>
          <h1
            className="text-2xl font-semibold text-white sm:text-3xl"
            style={{ textShadow: '0 2px 10px rgba(0, 0, 0, 0.55)' }}
          >
            {t('login.heading')}
          </h1>
          <p
            className="max-w-2xl text-sm leading-relaxed sm:text-[0.95rem]"
            style={{
              color: '#F4F8F5',
              textShadow: '0 1px 6px rgba(0, 0, 0, 0.55)',
            }}
          >
            {t('login.subtitle')}
          </p>
        </div>

        <form
          onSubmit={handleLogin}
          className="register-form-surface rounded-2xl p-5 backdrop-blur-md sm:p-8 space-y-7"
          noValidate
        >
          <div className="flex justify-center pb-1">
            <UdyoraLogo compact size="xl" />
          </div>

          {errorKey && (
            <Alert tone="error" onClose={() => setErrorKey('')}>
              {t(errorKey)}
            </Alert>
          )}

          {/* Role Selector — matches Register page style */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
              {t('login.stepRole')}
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {ROLE_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = selectedRole === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setSelectedRole(option.id)}
                    className="flex flex-col items-start rounded-xl border p-4 text-left transition-colors cursor-pointer"
                    style={{
                      backgroundColor: selected ? 'var(--soft-green)' : 'var(--surface)',
                      borderColor: selected ? 'var(--primary)' : 'var(--border)',
                    }}
                  >
                    <Icon
                      className="h-5 w-5"
                      style={{ color: selected ? 'var(--primary)' : 'var(--text-muted)' }}
                    />
                    <span
                      className="mt-2.5 text-sm font-semibold"
                      style={{ color: 'var(--text)' }}
                    >
                      {t(`roles.${option.id}.label`)}
                    </span>
                    <span className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {t(`roles.${option.id}.desc`)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Login Details */}
          <section className="space-y-4 border-t pt-6">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
              {t('login.stepDetails')}
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('login.identifierLabel')} htmlFor="login-identifier" required>
                <Input
                  id="login-identifier"
                  placeholder={t('login.identifierPlaceholder')}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="username"
                />
              </Field>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="login-password"
                    className="text-sm font-medium"
                    style={{ color: 'var(--text)' }}
                  >
                    {t('login.passwordLabel')}{' '}
                    <span style={{ color: 'var(--danger)' }}>*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setFpMobile(identifier.includes('@') ? '' : identifier);
                      setFpMessage({ type: '', key: '' });
                      setForgotOpen(true);
                    }}
                    className="text-xs font-semibold underline underline-offset-2 hover:opacity-80 cursor-pointer"
                    style={{ color: 'var(--primary)' }}
                  >
                    {t('login.forgotPassword')}
                  </button>
                </div>
                <Input
                  id="login-password"
                  type="password"
                  placeholder={t('login.passwordPlaceholder')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm cursor-pointer select-none" style={{ color: 'var(--text-muted)' }}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded accent-[#315C49] cursor-pointer"
              />
              <span>{t('login.rememberMe')}</span>
            </label>
          </section>

          <div className="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {t('login.noAccount')}{' '}
              <Link
                to="/register"
                className="font-semibold underline underline-offset-2 hover:opacity-85"
                style={{ color: 'var(--primary)' }}
              >
                {t('login.registerLink')}
              </Link>
            </p>
            <Button type="submit" size="lg" className="w-full sm:w-auto">
              {t('login.submit')}
            </Button>
          </div>

          <div className="text-center pt-1">
            <Link
              to="/admin/login"
              className="text-xs font-medium underline underline-offset-2 opacity-80 hover:opacity-100"
              style={{ color: 'var(--text-muted)' }}
            >
              Administrator Login →
            </Link>
          </div>
        </form>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title={t('login.reset.title')}
        description={t('login.reset.description')}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleForgotSubmit} className="space-y-4">
          {fpMessage.key && (
            <Alert tone={fpMessage.type === 'success' ? 'success' : 'error'}>
              {t(fpMessage.key)}
            </Alert>
          )}
          <Field label={t('login.reset.mobileLabel')} htmlFor="fp-mobile" required>
            <Input
              id="fp-mobile"
              inputMode="numeric"
              placeholder={t('login.reset.mobilePlaceholder')}
              value={fpMobile}
              onChange={(e) => setFpMobile(e.target.value)}
            />
          </Field>
          <Field
            label={t('login.reset.newPasswordLabel')}
            htmlFor="fp-pass"
            required
            hint={t('login.reset.newPasswordHint')}
          >
            <Input
              id="fp-pass"
              type="password"
              placeholder={t('login.reset.newPasswordPlaceholder')}
              value={fpPassword}
              onChange={(e) => setFpPassword(e.target.value)}
            />
          </Field>
          <Field
            label={t('login.reset.confirmPasswordLabel')}
            htmlFor="fp-confirm"
            required
          >
            <Input
              id="fp-confirm"
              type="password"
              placeholder={t('login.reset.confirmPasswordPlaceholder')}
              value={fpConfirm}
              onChange={(e) => setFpConfirm(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setForgotOpen(false)}>
              {t('login.reset.close')}
            </Button>
            <Button type="submit">
              <KeyRound className="h-4 w-4" />
              {t('login.reset.submit')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
