import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useApp } from '../../store';
import { Alert, Button, UdyoraLogo } from '../../components/UI';
import loginEntrepreneursBg from '../../assets/login-entrepreneurs-bg.jpg';

export default function AdminLoginPage() {
  const { login, logout } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setError('Enter your administrator email address and password.');
      return;
    }
    if (!cleanEmail.includes('@')) {
      setError('Admin sign-in requires a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await login(cleanEmail, password);
      if (!result?.ok) {
        setError(result?.error || 'Invalid administrator credentials.');
        return;
      }

      if (result.user?.role !== 'admin') {
        await logout();
        setError(
          'Access denied. This account does not have administrator privileges.'
        );
        return;
      }

      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err?.message || 'Unable to sign in right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-10">
      {/* Entrepreneur-themed background image with protective scrim for crisp text */}
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
        <img
          src={loginEntrepreneursBg}
          alt=""
          className="h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(14, 30, 22, 0.72) 0%, rgba(18, 36, 27, 0.54) 52%, rgba(12, 26, 19, 0.66) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-3 py-1 text-sm font-medium text-white backdrop-blur-sm hover:bg-black/50"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Udyora
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/35 bg-white/90 px-3 py-1 text-xs font-medium text-[#315C49] shadow-xs">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Portal
          </span>
        </div>

        <div className="rounded-2xl border border-[#EBC1CC] bg-white p-7 shadow-[0_20px_50px_-20px_rgba(49,92,73,0.18)] sm:p-8">
          <div className="mb-6 flex flex-col items-center text-center">
            <UdyoraLogo />
            <h1 className="mt-4 text-xl font-semibold text-[#24332B]">
              Administrator Sign In
            </h1>
          </div>

          {error && (
            <div className="mb-5">
              <Alert tone="error" onClose={() => setError('')}>
                {error}
              </Alert>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="mb-1.5 block text-sm font-medium text-[#24332B]"
              >
                Admin Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#789783]" />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@company.com"
                  className="w-full rounded-xl border border-[#DCE4DD] bg-[#FAF8F2] py-2.5 pl-10 pr-3 text-sm text-[#24332B] placeholder:text-[#8A9790] focus:border-[#315C49] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-sm font-medium text-[#24332B]"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#789783]" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-[#DCE4DD] bg-[#FAF8F2] py-2.5 pl-10 pr-10 text-sm text-[#24332B] placeholder:text-[#8A9790] focus:border-[#315C49] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5B6B62] hover:text-[#24332B] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full justify-center bg-[#315C49] py-2.5 text-white hover:bg-[#183D32]"
            >
              {submitting ? 'Verifying admin access...' : 'Sign In to Admin Portal'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
