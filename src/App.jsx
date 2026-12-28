import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { AppProvider, useApp } from './store';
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
import {
  AdminPage,
  NotFoundPage,
} from './pages/AdminAndModules';

function NetworkRouteWrapper() {
  const { currentUser } = useApp();

  const networkUser = currentUser
    ? {
        id: currentUser.id,
        name: currentUser.fullName,
        email: currentUser.email,
        role: currentUser.role,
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

function AiRouteWrapper() {
  const { currentUser } = useApp();
  return <AiRoutes key={currentUser?.id || 'guest'} />;
}

export default function App() {
  return (
    <LanguageProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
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
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/founder-hub/*" element={<FounderDashboard />} />
              <Route path="/founder/*" element={<FounderDashboard />} />
              <Route path="/ai-guidance/*" element={<AiRouteWrapper />} />
              <Route path="/ai/*" element={<AiRouteWrapper />} />
              <Route
                path="/mentor-hub"
                element={<Navigate to="/mentor/discover" replace />}
              />
              <Route
                path="/distributor-hub"
                element={<Navigate to="/distributor/discover" replace />}
              />
              <Route
                path="/*"
                element={<NetworkRouteWrapper />}
              />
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
