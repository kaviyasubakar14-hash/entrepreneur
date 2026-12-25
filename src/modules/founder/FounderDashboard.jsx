import React, { useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import {
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  Globe,
  LayoutDashboard,
  Menu,
  Package,
  Receipt,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Users,
  X
} from 'lucide-react';
import { FounderProvider, useFounder } from './FounderContext.jsx';
import { LANGUAGES } from './founderI18n.js';
import { FounderOverview, BusinessProfile } from './FounderOverviewAndProfile.jsx';
import { InventoryManagement, StockMovement } from './InventoryAndStock.jsx';
import { SalesManagement, ExpenseManagement } from './SalesAndExpenses.jsx';
import { ProfitAnalytics, CustomerRecords } from './AnalyticsAndCustomers.jsx';
import udyoraIcon from './udyora-icon.png';

const NAV_ITEMS = [
  { path: 'dashboard', fullPath: '/founder/dashboard', labelKey: 'nav.overview', icon: LayoutDashboard },
  { path: 'business', fullPath: '/founder/business', labelKey: 'nav.business', icon: Building2 },
  { path: 'inventory', fullPath: '/founder/inventory', labelKey: 'nav.inventory', icon: Package },
  { path: 'stock', fullPath: '/founder/stock', labelKey: 'nav.stock', icon: ArrowLeftRight },
  { path: 'sales', fullPath: '/founder/sales', labelKey: 'nav.sales', icon: ShoppingBag },
  { path: 'expenses', fullPath: '/founder/expenses', labelKey: 'nav.expenses', icon: Receipt },
  { path: 'analytics', fullPath: '/founder/analytics', labelKey: 'nav.analytics', icon: TrendingUp },
  { path: 'customers', fullPath: '/founder/customers', labelKey: 'nav.customers', icon: Users }
];

function FounderShell() {
  const { business, notice, dismissNotice, summary, clearAllData, language, setLanguage, t } = useFounder();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleClearData = () => {
    if (window.confirm(t('shell.clearConfirm'))) {
      clearAllData();
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8F5] text-[#24332B] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-[#DCE4DD] px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="p-1.5 rounded-lg text-[#24332B] hover:bg-[#E8EFE9]"
            aria-label="Open founder menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <img
            src={udyoraIcon}
            alt="Udyora logo"
            className="w-6 h-6 object-contain shrink-0"
          />
          <span className="font-semibold text-base tracking-tight text-[#315C49]">Udyora</span>
          <span className="text-xs text-[#789783] truncate">• {business.name || t('shell.myBusiness')}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Globe className="w-3.5 h-3.5 text-[#315C49]" />
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label={t('shell.language')}
            className="text-xs font-medium bg-[#E8EFE9] border border-[#DCE4DD] rounded-md px-1.5 py-1 text-[#24332B] focus:outline-none focus:border-[#315C49]"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeLabel}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#24332B]/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 lg:z-20 h-screen w-64 bg-white border-r border-[#DCE4DD] flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-5 border-b border-[#E5ECE6] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#E8EFE9] border border-[#DCE4DD] flex items-center justify-center shrink-0 p-1">
                <img
                  src={udyoraIcon}
                  alt="Udyora logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="font-semibold text-lg tracking-tight text-[#24332B]">Udyora</span>
            </div>
            <p className="text-[11px] text-[#6B7A71] mt-0.5 truncate max-w-[170px]">
              {t('shell.founder')} • {business.name || t('shell.myBusiness')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#5B6B62] hover:bg-[#E8EFE9]"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Founder module navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const showLowBadge = item.path === 'inventory' && summary.lowStockProducts.length > 0;
            return (
              <NavLink
                key={item.path}
                to={item.fullPath}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#315C49] text-white'
                      : 'text-[#3A4B41] hover:bg-[#E8EFE9] hover:text-[#24332B]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-[#789783]'
                        }`}
                      />
                      <span className="truncate">{t(item.labelKey)}</span>
                    </span>
                    {showLowBadge && (
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {summary.lowStockProducts.length}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Language & Local Storage Footer */}
        <div className="p-4 border-t border-[#E5ECE6] space-y-2.5">
          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#5B6B62] mb-1">
              <Globe className="w-3.5 h-3.5 text-[#315C49]" />
              {t('shell.language')}
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label={t('shell.language')}
              className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border border-[#CBD6CE] rounded-lg text-[#24332B] focus:outline-none focus:border-[#315C49] focus:ring-2 focus:ring-[#315C49]/15"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeLabel} ({l.label})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleClearData}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#CBD6CE] text-[#5B6B62] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t('shell.clearData')}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
        {notice && (
          <div
            role="status"
            className="mb-5 px-4 py-2.5 rounded-lg bg-[#E8EFE9] border border-[#789783]/60 text-[#24332B] text-sm flex items-center justify-between gap-2"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#315C49] shrink-0" />
              {notice.message}
            </span>
            <button
              type="button"
              onClick={dismissNotice}
              className="p-1 rounded hover:bg-white/60 text-[#5B6B62] cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <Routes>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<FounderOverview />} />
          <Route path="business" element={<BusinessProfile />} />
          <Route path="inventory" element={<InventoryManagement />} />
          <Route path="stock" element={<StockMovement />} />
          <Route path="sales" element={<SalesManagement />} />
          <Route path="expenses" element={<ExpenseManagement />} />
          <Route path="analytics" element={<ProfitAnalytics />} />
          <Route path="customers" element={<CustomerRecords />} />
          <Route path="*" element={<Navigate to="dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}

/**
 * Single drop-in entry point for Udyora's Founder Business Management Module.
 * Mount at `/founder/*` inside the shared React Router configuration.
 */
export default function FounderDashboard() {
  return (
    <FounderProvider>
      <FounderShell />
    </FounderProvider>
  );
}

// Named exports in case the host app mounts individual screens directly.
export {
  FounderProvider,
  useFounder,
  FounderOverview,
  BusinessProfile,
  InventoryManagement,
  StockMovement,
  SalesManagement,
  ExpenseManagement,
  ProfitAnalytics,
  CustomerRecords
};
