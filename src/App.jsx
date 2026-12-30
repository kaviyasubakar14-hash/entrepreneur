import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { AppProvider, ROLE_HOME_ROUTE, useApp } from './store';
import { NetworkModule } from './modules/network';
import { AppShell, ProtectedRoute, PublicLayout } from './components/Layout';
import FloatingVoiceNavigator from './components/FloatingVoiceNavigator';
import HomePage from './pages/HomePage';
import { AboutPage, ContactPage, FeaturesPage } from './pages/PublicPages';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import AiRoutes from './modules/ai/AiRoutes';
import FounderDashboard from './modules/founder/FounderDashboard.jsx';
import AdminLoginPage from './pages/admin/AdminLoginPage.jsx';
import AdminPortal from './pages/admin/AdminPortal.jsx';
import { NotFoundPage } from './pages/AdminAndModules';

function NetworkRouteWrapper() {
  const { currentUser } = useApp();

  const networkUser = currentUser
    ? {
        id: currentUser.id,
        name: currentUser.fullName,
        email: currentUser.email,
        role: currentUser.role,
        city: currentUser.city || '',
        state: currentUser.state || '',
        bio: currentUser.bio || '',
        verificationStatus: currentUser.verificationStatus || 'verified',
        details: currentUser.details || {},
        business:
          currentUser.details?.businessName ||
          currentUser.details?.companyName ||
          '',
        mentorProfileId: currentUser.mentorProfileId || null,
        distributorProfileId: currentUser.distributorProfileId || null,
      }
    : null;

  return (
    <NetworkModule
      currentUser={networkUser}
      demoMode={false}
      withFallback={false}
      withShell={false}
    />
  );
}

function RoleHomeRedirect() {
  const { currentUser } = useApp();
  const target = ROLE_HOME_ROUTE[currentUser?.role] || '/founder-hub';
  return <Navigate to={target} replace />;
}
function AiRouteWrapper() {
  const { currentUser } = useApp();
  return <AiRoutes key={currentUser?.id || 'guest'} />;
}

function AdminProtectedRoute({ children }) {
  const { currentUser } = useApp();
  if (!currentUser || currentUser.role !== 'admin') {
    return <Navigate to="/admin/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <LanguageProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* Dedicated Secure Admin Portal Routes */}
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/admin/dashboard"
              element={
                <AdminProtectedRoute>
                  <AdminPortal />
                </AdminProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={<Navigate to="/admin/dashboard" replace />}
            />
            <Route
              path="/admin/*"
              element={
                <AdminProtectedRoute>
                  <AdminPortal />
                </AdminProtectedRoute>
              }
            />

            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/features" element={<FeaturesPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/login" element={<LoginPage />} />
            </Route>

            <Route
              element={
                <ProtectedRoute>
                  <AppShell />
                </ProtectedRoute>
              }
            >
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/dashboard" element={<RoleHomeRedirect />} />
              <Route
                path="/founder-hub/*"
                element={
                  <ProtectedRoute allowedRoles={['founder', 'admin']}>
                    <FounderDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/founder/*"
                element={
                  <ProtectedRoute allowedRoles={['founder', 'admin']}>
                    <FounderDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ai-guidance/*"
                element={
                  <ProtectedRoute allowedRoles={['founder', 'admin']}>
                    <AiRouteWrapper />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ai/*"
                element={
                  <ProtectedRoute allowedRoles={['founder', 'admin']}>
                    <AiRouteWrapper />
                  </ProtectedRoute>
                }
              />
              <Route path="/*" element={<NetworkRouteWrapper />} />
            </Route>

            <Route
              path="*"
              element={
                <PublicLayout>
                  <NotFoundPage />
                </PublicLayout>
              }
            />
          </Routes>
          <FloatingVoiceNavigator />
        </BrowserRouter>
      </AppProvider>
    </LanguageProvider>
  );
}
