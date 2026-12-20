import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Globe2,
  Landmark,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import aboutBg from '../assets/aboutbg.jpg';
import featuresBg from '../assets/featuresbg.jpg';
import contactBg from '../assets/contactbg.jpg';
import {
  Alert,
  Badge,
  Button,
  Field,
  Input,
  Select,
  Textarea,
} from '../components/UI';
import { useApp } from '../store';

function PageBackdrop({ image, scrim, children }) {
  return (
    <div className="relative min-h-[calc(100vh-4rem)] w-full overflow-hidden">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <img
          src={image}
          alt=""
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0" style={{ background: scrim }} />
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}

export function AboutPage() {
  return (
    <PageBackdrop
      image={aboutBg}
      scrim="linear-gradient(180deg, rgba(14, 24, 19, 0.66) 0%, rgba(18, 32, 25, 0.44) 42%, rgba(14, 24, 19, 0.58) 100%)"
    >
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16 lg:px-8 space-y-10">
        <div className="max-w-3xl space-y-3.5">
          <span
            className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white"
            style={{
              backgroundColor: 'rgba(18, 32, 25, 0.52)',
              borderColor: 'rgba(255, 255, 255, 0.34)',
              backdropFilter: 'blur(8px)',
            }}
          >
            About Udyora
          </span>
          <h1
            className="text-3xl font-semibold text-white sm:text-4xl"
            style={{ textShadow: '0 2px 10px rgba(0, 0, 0, 0.45)' }}
          >
            Supporting first-time founders with clarity, trust, and regional access.
          </h1>
          <p
            className="text-base leading-relaxed"
            style={{
              color: '#F3F7F4',
              textShadow: '0 1px 6px rgba(0, 0, 0, 0.45)',
            }}
          >
            Udyora was conceived to reduce the operational friction faced by new entrepreneurs
            outside traditional startup hubs. By combining structured AI guidance, funding
            awareness, vetted mentors, and distribution partners, we give emerging businesses a
            steady foundation from day one.
          </p>
        </div>

        <div className="register-form-surface grid gap-8 rounded-2xl p-6 backdrop-blur-md sm:p-8 md:grid-cols-3">
          {[
            {
              title: 'Calm & practical',
              text: 'No noisy dashboards or vanity metrics — only clear workflows that help entrepreneurs make informed decisions.',
            },
            {
              title: 'Regional first',
              text: 'Built around state, district, and city context with language preferences in English, Tamil, Telugu, and Kannada.',
            },
            {
              title: 'Modular architecture',
              text: 'Shared routing, authentication, and design primitives allow teams to develop Founder, AI, Mentor, and Distributor modules independently.',
            },
          ].map((item) => (
            <div key={item.title} className="space-y-2">
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
                {item.title}
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {item.text}
              </p>
            </div>
          ))}
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              role: 'For Founders',
              icon: Building2,
              points: [
                'Organize business stage, industry, and funding needs',
                'Access AI-guided planning modules',
                'Connect with verified mentors and distributors',
              ],
            },
            {
              role: 'For Mentors',
              icon: Users,
              points: [
                'Highlight sector expertise and years of experience',
                'Earn a verified badge through admin review',
                'Support entrepreneurs in your preferred language',
              ],
            },
            {
              role: 'For Distributors',
              icon: Truck,
              points: [
                'List regional coverage and product categories',
                'Display retail outlet reach and agency details',
                'Discover emerging products ready for distribution',
              ],
            },
          ].map((group) => {
            const Icon = group.icon;
            return (
              <div
                key={group.role}
                className="register-form-surface rounded-2xl p-6 backdrop-blur-md space-y-4"
              >
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-lg"
                  style={{ backgroundColor: 'var(--soft-green)', color: 'var(--primary)' }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                  {group.role}
                </h3>
                <ul className="space-y-2.5 text-sm" style={{ color: 'var(--text-muted)' }}>
                  {group.points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0"
                        style={{ color: 'var(--primary)' }}
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="register-form-surface rounded-2xl p-5 backdrop-blur-md space-y-4 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:space-y-0">
          <Alert tone="info" title="About this prototype" className="flex-1">
            This version of Udyora is a working frontend foundation built with React, Vite,
            Tailwind CSS, and React Router. Registration, login, profile updates, settings, admin
            verification, and contact inquiries are persisted locally in your browser via
            localStorage — no live backend server is connected.
          </Alert>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/register">
              <Button>
                Create an account
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/features">
              <Button variant="secondary">View features</Button>
            </Link>
          </div>
        </div>
      </div>
    </PageBackdrop>
  );
}

export function FeaturesPage() {
  const capabilities = [
    {
      icon: Sparkles,
      title: 'AI Guidance Workspace',
      route: '/ai/*',
      status: 'Reserved route',
      description:
        'A dedicated module space for business idea evaluation, pricing calculators, compliance checklists, and bilingual Q&A.',
    },
    {
      icon: Landmark,
      title: 'Funding Information Hub',
      route: '/founder/*',
      status: 'Reserved route',
      description:
        'Structured catalog of MSME schemes, eligibility snapshots, document checklists, and funding range tracking inside the founder hub.',
    },
    {
      icon: Users,
      title: 'Mentor Directory & Matching',
      route: '/mentor/*',
      status: 'Reserved route',
      description:
        'Profiles detailing expertise, availability, and experience — backed by admin verification status before partner engagement.',
    },
    {
      icon: Truck,
      title: 'Distributor Network',
      route: '/distributor/*',
      status: 'Reserved route',
      description:
        'Regional agencies publish territories, categories, and outlet counts so founders can evaluate retail readiness.',
    },
    {
      icon: Globe2,
      title: 'Personalization & Languages',
      route: '/settings',
      status: 'Included',
      description:
        'Light/dark theme toggle, font-size scaling, notification preferences, privacy controls, and English/Tamil/Telugu/Kannada UI labels.',
    },
    {
      icon: ShieldCheck,
      title: 'Admin Verification Console',
      route: '/admin',
      status: 'Included',
      description:
        'Searchable user directory with filters and one-click verification status updates for Mentors and Distributors.',
    },
  ];

  return (
    <PageBackdrop
      image={featuresBg}
      scrim="linear-gradient(180deg, rgba(16, 28, 22, 0.62) 0%, rgba(20, 34, 27, 0.36) 40%, rgba(16, 28, 22, 0.50) 100%)"
    >
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16 lg:px-8 space-y-10">
        <div className="max-w-3xl space-y-3.5">
          <span
            className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white"
            style={{
              backgroundColor: 'rgba(18, 32, 25, 0.52)',
              borderColor: 'rgba(255, 255, 255, 0.34)',
              backdropFilter: 'blur(8px)',
            }}
          >
            Platform features
          </span>
          <h1
            className="text-3xl font-semibold text-white sm:text-4xl"
            style={{ textShadow: '0 2px 10px rgba(0, 0, 0, 0.45)' }}
          >
            Shared foundation built for independent team delivery.
          </h1>
          <p
            className="text-base leading-relaxed"
            style={{
              color: '#F3F7F4',
              textShadow: '0 1px 6px rgba(0, 0, 0, 0.45)',
            }}
          >
            Every core experience — authentication, navigation shell, preferences, profile
            management, and admin verification — is ready today, while domain modules plug
            cleanly into reserved routes.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((item) => {
            const Icon = item.icon;
            const isIncluded = item.status === 'Included';
            return (
              <div
                key={item.title}
                className="register-form-surface flex flex-col rounded-2xl p-6 backdrop-blur-md space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-lg"
                    style={{ backgroundColor: 'var(--soft-green)', color: 'var(--primary)' }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <Badge tone={isIncluded ? 'green' : 'neutral'}>{item.status}</Badge>
                </div>
                <h2 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                  {item.title}
                </h2>
                <p className="flex-1 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {item.description}
                </p>
                <div className="border-t pt-3 text-xs" style={{ color: 'var(--text-subtle)' }}>
                  Route:{' '}
                  <code
                    className="rounded px-1.5 py-0.5 font-medium"
                    style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--primary)' }}
                  >
                    {item.route}
                  </code>
                </div>
              </div>
            );
          })}
        </div>

        <div className="register-form-surface overflow-x-auto rounded-2xl backdrop-blur-md">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b" style={{ backgroundColor: 'var(--surface-subtle)' }}>
                <th className="px-5 py-3.5 font-semibold" style={{ color: 'var(--text)' }}>
                  Capability
                </th>
                <th className="px-5 py-3.5 font-semibold" style={{ color: 'var(--text)' }}>
                  Founder
                </th>
                <th className="px-5 py-3.5 font-semibold" style={{ color: 'var(--text)' }}>
                  Mentor
                </th>
                <th className="px-5 py-3.5 font-semibold" style={{ color: 'var(--text)' }}>
                  Distributor
                </th>
                <th className="px-5 py-3.5 font-semibold" style={{ color: 'var(--text)' }}>
                  Admin
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[
                ['Role-specific profile fields', 'Yes', 'Yes', 'Yes', 'Yes'],
                ['Admin verification workflow', 'Active on signup', 'Reviewed', 'Reviewed', 'Manages'],
                ['Theme, font size & language settings', 'Yes', 'Yes', 'Yes', 'Yes'],
                ['Dedicated workspace route', '/founder/*', '/mentor/*', '/distributor/*', '/admin'],
              ].map(([label, ...cols]) => (
                <tr key={label}>
                  <td className="px-5 py-3.5 font-medium" style={{ color: 'var(--text)' }}>
                    {label}
                  </td>
                  {cols.map((val, i) => (
                    <td key={i} className="px-5 py-3.5" style={{ color: 'var(--text-muted)' }}>
                      {val}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PageBackdrop>
  );
}

export function ContactPage() {
  const { inquiries, submitInquiry, clearInquiries } = useApp();
  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    topic: 'General Inquiry',
    subject: '',
    message: '',
  });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Please enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (form.mobile && !/^\d{10}$/.test(form.mobile.replace(/\D/g, ''))) {
      next.mobile = 'Enter a 10-digit mobile number or leave blank.';
    }
    if (!form.subject.trim()) next.subject = 'Please add a short subject.';
    if (form.message.trim().length < 15) {
      next.message = 'Please write at least 15 characters.';
    }
    return next;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    submitInquiry({
      name: form.name.trim(),
      email: form.email.trim(),
      mobile: form.mobile.replace(/\D/g, ''),
      topic: form.topic,
      subject: form.subject.trim(),
      message: form.message.trim(),
    });
    setForm({
      name: '',
      email: '',
      mobile: '',
      topic: 'General Inquiry',
      subject: '',
      message: '',
    });
    setSubmitted(true);
  };

  return (
    <PageBackdrop
      image={contactBg}
      scrim="linear-gradient(180deg, rgba(16, 28, 22, 0.62) 0%, rgba(20, 34, 27, 0.36) 44%, rgba(16, 28, 22, 0.52) 100%)"
    >
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <div className="space-y-3.5">
              <span
                className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white"
                style={{
                  backgroundColor: 'rgba(18, 32, 25, 0.52)',
                  borderColor: 'rgba(255, 255, 255, 0.34)',
                  backdropFilter: 'blur(8px)',
                }}
              >
                Contact us
              </span>
              <h1
                className="text-3xl font-semibold text-white"
                style={{ textShadow: '0 2px 10px rgba(0, 0, 0, 0.45)' }}
              >
                Get in touch with the Udyora team
              </h1>
              <p
                className="text-sm leading-relaxed sm:text-base"
                style={{
                  color: '#F3F7F4',
                  textShadow: '0 1px 6px rgba(0, 0, 0, 0.45)',
                }}
              >
                Questions about onboarding, mentor or distributor verification, or integrating a
                new module? Send us a message below.
              </p>
            </div>

            <div className="register-form-surface divide-y rounded-2xl backdrop-blur-md">
              {[
                { icon: Mail, label: 'Support email', value: 'support@udyora.example' },
                { icon: Phone, label: 'Helpline (prototype)', value: '+91 90000 00000' },
                { icon: MapPin, label: 'Regional office', value: 'Bengaluru & Chennai, India' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="flex items-start gap-3.5 p-4">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                      style={{ backgroundColor: 'var(--soft-green)', color: 'var(--primary)' }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
                        {item.label}
                      </p>
                      <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                        {item.value}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="register-form-surface rounded-2xl p-2 backdrop-blur-md">
              <Alert tone="info" title="Prototype storage notice">
                Submissions are saved locally in your browser via localStorage so you can verify
                the complete form flow without a backend server.
              </Alert>
            </div>
          </div>

          <div className="space-y-6 lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              className="register-form-surface rounded-2xl p-6 backdrop-blur-md sm:p-8 space-y-5"
              noValidate
            >
              {submitted && (
                <Alert
                  tone="success"
                  title="Message recorded locally"
                  onClose={() => setSubmitted(false)}
                >
                  Thank you for reaching out. Your inquiry has been saved to your local browser
                  history below (no external email was sent in this prototype).
                </Alert>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" htmlFor="c-name" required error={errors.name}>
                  <Input
                    id="c-name"
                    placeholder="Your full name"
                    value={form.name}
                    error={errors.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </Field>

                <Field label="Email address" htmlFor="c-email" required error={errors.email}>
                  <Input
                    id="c-email"
                    type="email"
                    placeholder="you@example.com"
                    value={form.email}
                    error={errors.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Mobile number (optional)" htmlFor="c-mobile" error={errors.mobile}>
                  <Input
                    id="c-mobile"
                    inputMode="numeric"
                    placeholder="10-digit number"
                    value={form.mobile}
                    error={errors.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  />
                </Field>

                <Field label="Topic" htmlFor="c-topic">
                  <Select
                    id="c-topic"
                    value={form.topic}
                    onChange={(e) => setForm({ ...form, topic: e.target.value })}
                  >
                    <option>General Inquiry</option>
                    <option>Founder Onboarding</option>
                    <option>Mentor Verification</option>
                    <option>Distributor Partnership</option>
                    <option>Technical Support</option>
                  </Select>
                </Field>
              </div>

              <Field label="Subject" htmlFor="c-subject" required error={errors.subject}>
                <Input
                  id="c-subject"
                  placeholder="Brief summary of your message"
                  value={form.subject}
                  error={errors.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                />
              </Field>

              <Field label="Message" htmlFor="c-message" required error={errors.message}>
                <Textarea
                  id="c-message"
                  placeholder="Tell us how we can help..."
                  value={form.message}
                  error={errors.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                />
              </Field>

              <div className="flex items-center justify-end">
                <Button type="submit" className="w-full sm:w-auto">
                  Send Message
                </Button>
              </div>
            </form>

            {inquiries.length > 0 && (
              <div className="register-form-surface rounded-2xl p-6 backdrop-blur-md space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                    Saved prototype inquiries ({inquiries.length})
                  </h2>
                  <button
                    type="button"
                    onClick={clearInquiries}
                    className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer hover:opacity-80"
                    style={{ color: 'var(--danger)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </button>
                </div>
                <div className="divide-y">
                  {inquiries.map((inq) => (
                    <div key={inq.id} className="py-3 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                          {inq.subject}
                        </p>
                        <Badge tone="neutral">{inq.topic}</Badge>
                      </div>
                      <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
                        {inq.name} · {inq.email}
                      </p>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        {inq.message}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageBackdrop>
  );
}
