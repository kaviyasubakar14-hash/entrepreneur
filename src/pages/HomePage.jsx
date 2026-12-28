import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  CheckCircle2,
  Landmark,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';
import bgVideo1 from '../assets/bgvideo1.mp4';
import heroPoster from '../assets/hero-organic-bg.jpg';
import { Button } from '../components/UI';

export default function HomePage() {
  const { t } = useTranslation();
  const [videoFailed, setVideoFailed] = useState(false);

  const features = [
    {
      icon: Sparkles,
      title: t('home.features.ai.title'),
      description: t('home.features.ai.description'),
    },
    {
      icon: Landmark,
      title: t('home.features.funding.title'),
      description: t('home.features.funding.description'),
    },
    {
      icon: Users,
      title: t('home.features.mentors.title'),
      description: t('home.features.mentors.description'),
    },
    {
      icon: Truck,
      title: t('home.features.distributors.title'),
      description: t('home.features.distributors.description'),
    },
  ];

  const steps = [
    {
      step: '01',
      title: t('home.steps.s1.title'),
      description: t('home.steps.s1.description'),
    },
    {
      step: '02',
      title: t('home.steps.s2.title'),
      description: t('home.steps.s2.description'),
    },
    {
      step: '03',
      title: t('home.steps.s3.title'),
      description: t('home.steps.s3.description'),
    },
    {
      step: '04',
      title: t('home.steps.s4.title'),
      description: t('home.steps.s4.description'),
    },
  ];

  const roleOverview = [
    {
      key: 'founders',
      role: t('home.roles.founders.title'),
      detail: t('home.roles.founders.detail'),
    },
    {
      key: 'mentors',
      role: t('home.roles.mentors.title'),
      detail: t('home.roles.mentors.detail'),
    },
    {
      key: 'distributors',
      role: t('home.roles.distributors.title'),
      detail: t('home.roles.distributors.detail'),
    },
    {
      key: 'ai',
      role: t('home.roles.ai.title'),
      detail: t('home.roles.ai.detail'),
    },
  ];

  return (
    <div className="relative">
      {/* Full-homepage background video (public homepage only) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        style={{
          background:
            'linear-gradient(135deg, #102C24 0%, #183D32 52%, #24332B 100%)',
        }}
      >
        {!videoFailed ? (
          <video
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            poster={heroPoster}
            onError={() => setVideoFailed(true)}
            className="h-full w-full object-cover object-center"
          >
            <source src={bgVideo1} type="video/mp4" />
          </video>
        ) : (
          <img
            src={heroPoster}
            alt=""
            className="h-full w-full object-cover object-center opacity-70"
          />
        )}

        {/* Balanced dark gradient overlay keeps video visible while protecting all text */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(125deg, rgba(16, 36, 28, 0.72) 0%, rgba(20, 42, 33, 0.56) 50%, rgba(16, 32, 25, 0.62) 100%)',
          }}
        />
      </div>

      {/* Hero Section */}
      <section
        className="relative z-10 border-b"
        style={{ borderColor: 'rgba(233, 220, 194, 0.22)' }}
      >
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-28">
          <div className="space-y-6 lg:col-span-7">
            <span
              className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-medium text-[#FAF8F2]"
              style={{
                backgroundColor: 'rgba(24, 61, 50, 0.62)',
                borderColor: 'rgba(233, 220, 194, 0.42)',
                backdropFilter: 'blur(8px)',
              }}
            >
              {t('home.badge')}
            </span>

            <h1
              className="text-3xl font-semibold leading-[1.15] tracking-tight text-white sm:text-4xl lg:text-[2.75rem]"
              style={{ textShadow: '0 2px 16px rgba(0, 0, 0, 0.50)' }}
            >
              {t('home.heroTitle')}
            </h1>

            <p
              className="max-w-xl text-base font-normal leading-relaxed sm:text-[1.05rem]"
              style={{
                color: 'rgba(247, 241, 229, 0.96)',
                textShadow: '0 1px 10px rgba(0, 0, 0, 0.46)',
              }}
            >
              {t('home.heroSubtitle')}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/register">
                <Button
                  size="lg"
                  style={{
                    backgroundColor: '#315C49',
                    color: '#FFFFFF',
                    borderColor: 'rgba(233, 220, 194, 0.40)',
                    boxShadow: '0 8px 24px -6px rgba(0, 0, 0, 0.42)',
                  }}
                >
                  {t('home.getStarted')}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/login">
                <Button
                  variant="secondary"
                  size="lg"
                  style={{
                    backgroundColor: '#FAF8F2',
                    color: '#183D32',
                    borderColor: '#E9DCC2',
                    boxShadow: '0 8px 24px -6px rgba(0, 0, 0, 0.34)',
                  }}
                >
                  {t('home.login')}
                </Button>
              </Link>
            </div>

            <div
              className="flex flex-wrap gap-x-6 gap-y-2 pt-3 text-xs font-medium"
              style={{
                color: 'rgba(247, 241, 229, 0.95)',
                textShadow: '0 1px 8px rgba(0, 0, 0, 0.45)',
              }}
            >
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: '#A7D0B9' }} />
                {t('home.pillRoleDashboards')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: '#A7D0B9' }} />
                {t('home.pillLanguages')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: '#A7D0B9' }} />
                {t('home.pillVerified')}
              </span>
            </div>
          </div>

          {/* Crisp elevated workspace overview panel */}
          <div className="lg:col-span-5">
            <div className="register-form-surface rounded-2xl p-6 backdrop-blur-md space-y-5">
              <div className="flex items-center justify-between border-b pb-4">
                <div>
                  <p className="text-xs font-medium" style={{ color: 'var(--text-subtle)' }}>
                    {t('home.overviewEyebrow')}
                  </p>
                  <p className="mt-0.5 text-base font-semibold" style={{ color: 'var(--text)' }}>
                    {t('home.overviewTitle')}
                  </p>
                </div>
                <ShieldCheck className="h-5 w-5" style={{ color: 'var(--primary)' }} />
              </div>

              <div className="divide-y">
                {roleOverview.map((item) => (
                  <div key={item.key} className="py-3.5">
                    <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                      {item.role}
                    </p>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Overview */}
      <section
        className="relative z-10 backdrop-blur-md"
        style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 90%, transparent)' }}
      >
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <p
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--primary)' }}
            >
              {t('home.featuresEyebrow')}
            </p>
            <h2 className="text-2xl font-semibold sm:text-3xl" style={{ color: 'var(--text)' }}>
              {t('home.featuresTitle')}
            </h2>
          </div>
          <Link
            to="/features"
            className="inline-flex items-center gap-1 text-sm font-medium hover:underline"
            style={{ color: 'var(--primary)' }}
          >
            {t('home.exploreFeatures')}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div
          className="mt-10 grid divide-y rounded-xl border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {features.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <div
                key={idx}
                className={`p-6 space-y-3 ${
                  idx > 0 ? 'lg:border-l' : ''
                } ${idx % 2 === 1 ? 'sm:border-l' : ''} ${
                  idx >= 2 ? 'sm:border-t lg:border-t-0' : ''
                }`}
                style={{ borderColor: 'var(--border)' }}
              >
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-lg"
                  style={{ backgroundColor: 'var(--soft-green)', color: 'var(--primary)' }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                  {feature.title}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
        </div>
      </section>

      {/* How Udyora Works */}
      <section
        className="relative z-10 border-y backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 92%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
          <div className="max-w-2xl space-y-1.5">
            <p
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--primary)' }}
            >
              {t('home.howEyebrow')}
            </p>
            <h2 className="text-2xl font-semibold sm:text-3xl" style={{ color: 'var(--text)' }}>
              {t('home.howTitle')}
            </h2>
          </div>

          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((item) => (
              <div key={item.step} className="space-y-2.5 border-t pt-5">
                <span
                  className="font-display text-sm font-semibold"
                  style={{ color: 'var(--primary)' }}
                >
                  {item.step}
                </span>
                <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About Section + Calm CTA */}
      <section
        className="relative z-10 backdrop-blur-md"
        style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 90%, transparent)' }}
      >
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <p
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--primary)' }}
            >
              {t('home.aboutEyebrow')}
            </p>
            <h2 className="text-2xl font-semibold sm:text-3xl" style={{ color: 'var(--text)' }}>
              {t('home.aboutTitle')}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed sm:text-base" style={{ color: 'var(--text-muted)' }}>
              {t('home.aboutBody')}
            </p>
            <div className="pt-1">
              <Link
                to="/about"
                className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
                style={{ color: 'var(--primary)' }}
              >
                {t('home.aboutLink')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div
            className="rounded-xl border p-6 sm:p-8 lg:col-span-5"
            style={{ backgroundColor: 'var(--soft-green)', borderColor: 'transparent' }}
          >
            <h3 className="text-xl font-semibold" style={{ color: 'var(--text)' }}>
              {t('home.ctaTitle')}
            </h3>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {t('home.ctaBody')}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link to="/register">
                <Button>{t('home.getStarted')}</Button>
              </Link>
              <Link to="/contact">
                <Button variant="secondary">{t('home.ctaContact')}</Button>
              </Link>
            </div>
          </div>
        </div>
        </div>
      </section>
    </div>
  );
}
