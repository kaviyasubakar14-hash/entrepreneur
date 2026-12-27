import React from 'react';
import authChampagneBg from '../assets/auth-champagne-bg.jpg';

/**
 * Reusable organic 3D Champagne & Forest Green background
 * rendered exclusively inside the authenticated AppShell layout.
 * Never mounted on public pages and never duplicated on nested routes.
 */
export default function AuthenticatedBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden lg:left-64"
    >
      <img
        src={authChampagneBg}
        alt=""
        className="h-full w-full object-cover object-center select-none"
        loading="eager"
        decoding="async"
      />
      <div className="auth-bg-scrim absolute inset-0 transition-colors duration-200" />
    </div>
  );
}
