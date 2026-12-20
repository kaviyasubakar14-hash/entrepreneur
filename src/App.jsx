import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { AppProvider } from './store';
import { AppShell, ProtectedRoute, PublicLayout } from './components/Layout';
import HomePage from './pages/HomePage';
import { AboutPage, ContactPage, FeaturesPage } from './pages/PublicPages';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import AiRoutes from './modules/ai/AiRoutes';
import {
  AdminPage,
  ModulePlaceholderPage,
  NotFoundPage,
} from './pages/AdminAndModules';

export default function App() {
  return (
    <LanguageProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Marketing & Auth Routes */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/features" element={<FeaturesPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/login" element={<LoginPage />} />
            </Route>

            {/* Shared Authenticated Application Shell */}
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

              {/* Reserved Team Module Routes — swap elements with module routers as teams deliver */}
              <Route
                path="/founder/*"
                element={<ModulePlaceholderPage moduleKey="founder" />}
              />
              <Route
                path="/ai/*"
                element={<AiRoutes />}
              />
              <Route
                path="/mentor/*"
                element={<ModulePlaceholderPage moduleKey="mentor" />}
              />
              <Route
                path="/distributor/*"
                element={<ModulePlaceholderPage moduleKey="distributor" />}
              />
            </Route>

            {/* 404 Fallback */}
            <Route
              path="*"
              element={
                <PublicLayout>
                  <NotFoundPage />
                </PublicLayout>
              }
            />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </LanguageProvider>
  );
}
