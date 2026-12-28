import React from 'react';
import authBlushChampagneBg from '../assets/auth-blush-champagne-bg.jpg';

/**
 * Reusable abstract Blush Pink & Champagne background
 * rendered exclusively inside the authenticated AppShell layout.
 * Never mounted on public pages (Home, Login, Register) and never duplicated on nested routes.
 */
export default function AuthenticatedBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden lg:left-64"
      style={{
        background:
          'linear-gradient(135deg, #FFF8F3 0%, #F8DDE5 48%, #F3D5D9 78%, #EBC1CC 100%)',
      }}
    >
      <img
        src={authBlushChampagneBg}
        alt=""
        className="h-full w-full object-cover object-center select-none"
        loading="eager"
        decoding="async"
      />
      <div className="auth-bg-scrim absolute inset-0 transition-colors duration-200" />
    </div>
  );
}
