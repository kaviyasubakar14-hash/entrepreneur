import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Building2,
  IndianRupee,
  MapPin,
  Package,
  Pencil,
  Receipt,
  Save,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import { useFounder } from './FounderContext.jsx';
import {
  BUSINESS_CATEGORIES,
  BUSINESS_STAGES,
  COLORS,
  formatCurrency,
  formatDate,
  toLocalISODate
} from './founderData.js';
import {
  EmptyState,
  FormField,
  PageHeader,
  StatCard,
  StatusBadge,
  inputClass,
  primaryBtnClass,
  secondaryBtnClass
} from './FounderUI.jsx';

export function FounderOverview() {
  const { business, summary, sales, expenses, t } = useFounder();

  // Build simple 14-day daily sales & expenses chart series
  const chartData = useMemo(() => {
    const bucket = new Map();
    const today = new Date();
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = toLocalISODate(d);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      bucket.set(iso, { date: iso, label, sales: 0, expenses: 0 });
    }
    sales.forEach((s) => {
      if (bucket.has(s.date)) {
        bucket.get(s.date).sales += Number(s.total) || 0;
      }
    });
    expenses.forEach((e) => {
      if (bucket.has(e.date)) {
        bucket.get(e.date).expenses += Number(e.amount) || 0;
      }
    });
    return Array.from(bucket.values());
  }, [sales, expenses]);

  // Combined recent transactions feed
  const recentTransactions = useMemo(() => {
    const saleItems = sales.map((s) => ({
      id: s.id,
      date: s.date,
      title: s.productName,
      subtitle: `${s.saleType === 'distributor' ? 'Distributor order' : 'Direct sale'} • ${s.quantity} unit(s)`,
      amount: Number(s.total) || 0,
      kind: 'sale'
    }));
    const expItems = expenses.map((e) => ({
      id: e.id,
      date: e.date,
      title: e.category,
      subtitle: e.description,
      amount: Number(e.amount) || 0,
      kind: 'expense'
    }));
    return [...saleItems, ...expItems]
      .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0))
      .slice(0, 7);
  }, [sales, expenses]);

  const quickLinks = [
    { label: t('overview.qSale'), to: '/founder/sales', icon: ShoppingBag, desc: t('overview.qSaleDesc') },
    { label: t('overview.qInv'), to: '/founder/inventory', icon: Package, desc: t('overview.qInvDesc') },
    { label: t('overview.qExp'), to: '/founder/expenses', icon: Receipt, desc: t('overview.qExpDesc') },
    { label: t('overview.qAna'), to: '/founder/analytics', icon: TrendingUp, desc: t('overview.qAnaDesc') },
    { label: t('overview.qCust'), to: '/founder/customers', icon: Users, desc: t('overview.qCustDesc') },
    { label: t('overview.qBiz'), to: '/founder/business', icon: Building2, desc: t('overview.qBizDesc') }
  ];

  return (
    <div>
      <PageHeader
        title={business.name ? `${t('overview.welcomeBack')}, ${business.name}` : t('overview.welcome')}
        subtitle={t('overview.subtitle')}
        action={
          <Link to="/founder/sales" className={primaryBtnClass}>
            <ShoppingBag className="w-4 h-4" />
            {t('common.recordSale')}
          </Link>
        }
      />

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard
          label={t('overview.totalSales')}
          value={formatCurrency(summary.totalSales)}
          helper={`${sales.length}`}
          icon={IndianRupee}
        />
        <StatCard
          label={t('overview.totalExpenses')}
          value={formatCurrency(summary.totalExpenses)}
          helper={`${expenses.length}`}
          icon={Wallet}
        />
        <StatCard
          label={t('overview.netProfit')}
          value={formatCurrency(summary.netProfit)}
          helper={t('overview.salesMinusExpenses')}
          icon={TrendingUp}
          tone={summary.netProfit < 0 ? 'negative' : 'default'}
        />
        <StatCard
          label={t('overview.stockValue')}
          value={formatCurrency(summary.stockValue)}
          helper={
            summary.lowStockProducts.length > 0
              ? `${summary.lowStockProducts.length} • ${t('inv.lowStock')}`
              : t('overview.allHealthy')
          }
          icon={Package}
          tone={summary.lowStockProducts.length > 0 ? 'alert' : 'default'}
        />
      </div>

      {/* Chart + Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        <div className="lg:col-span-2 bg-white border border-[#DCE4DD] rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#24332B]">{t('overview.chartTitle')}</h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-0.5">
                <p className="text-xs text-[#6B7A71]">{t('overview.chartSub')}</p>
                <div className="flex items-center gap-3 text-[11px] text-[#5B6B62]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#315C49]" />
                    {t('common.sales')}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#789783]" />
                    {t('common.expenses')}
                  </span>
                </div>
              </div>
            </div>
            <Link
              to="/founder/analytics"
              className="text-xs font-medium text-[#315C49] hover:underline inline-flex items-center gap-1"
            >
              {t('overview.fullAnalytics')} <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                <CartesianGrid stroke="#E8EFE9" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5B6B62' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#5B6B62' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
                <Tooltip
                  formatter={(value, name) => [formatCurrency(value), name === 'sales' ? 'Sales' : 'Expenses']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#DCE4DD',
                    borderRadius: '10px',
                    fontSize: '12px'
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke={COLORS.primary}
                  strokeWidth={2}
                  fill={COLORS.softGreen}
                  fillOpacity={0.9}
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  stroke={COLORS.secondary}
                  strokeWidth={2}
                  fill="#F7F8F5"
                  fillOpacity={0.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Low-Stock Alerts */}
        <div className="bg-white border border-[#DCE4DD] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h2 className="text-base font-semibold text-[#24332B]">{t('overview.lowStockAlerts')}</h2>
            </div>
            <StatusBadge variant={summary.lowStockProducts.length > 0 ? 'warning' : 'primary'}>
              {summary.lowStockProducts.length}
            </StatusBadge>
          </div>

          {summary.lowStockProducts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <p className="text-sm font-medium text-[#24332B]">{t('overview.stockLooksGood')}</p>
              <p className="text-xs text-[#6B7A71] mt-1">{t('overview.noBelowMin')}</p>
            </div>
          ) : (
            <div className="space-y-2.5 flex-1">
              {summary.lowStockProducts.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-lg bg-[#F7F8F5] border border-[#E5ECE6] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#24332B] truncate">{item.name}</p>
                    <p className="text-xs text-[#6B7A71]">
                      Min level: {item.minStockLevel} units
                    </p>
                  </div>
                  <StatusBadge variant="warning">{item.quantity} left</StatusBadge>
                </div>
              ))}
            </div>
          )}

          <Link
            to="/founder/inventory"
            className="mt-4 pt-3 border-t border-[#E5ECE6] text-xs font-medium text-[#315C49] hover:underline inline-flex items-center justify-between"
          >
            <span>{t('overview.manageInventory')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Recent Transactions + Quick Access */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-[#DCE4DD] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5ECE6] flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#24332B]">{t('overview.recentTx')}</h2>
            <span className="text-xs text-[#6B7A71]">{t('overview.latestEntries')}</span>
          </div>
          {recentTransactions.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Receipt}
                title={t('overview.noTx')}
                description={t('overview.noTxDesc')}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F7F8F5] text-[11px] uppercase tracking-wider text-[#5B6B62] border-b border-[#E5ECE6]">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">{t('overview.entry')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('common.type')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('common.date')}</th>
                    <th className="px-5 py-2.5 font-medium text-right">{t('common.amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1EE]">
                  {recentTransactions.map((tx) => (
                    <tr key={`${tx.kind}_${tx.id}`} className="hover:bg-[#F7F8F5]/70">
                      <td className="px-5 py-3">
                        <p className="font-medium text-[#24332B]">{tx.title}</p>
                        <p className="text-xs text-[#6B7A71] truncate max-w-xs">{tx.subtitle}</p>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge variant={tx.kind === 'sale' ? 'primary' : 'neutral'}>
                          {tx.kind === 'sale' ? t('common.sale') : t('common.expense')}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#5B6B62] whitespace-nowrap">{formatDate(tx.date)}</td>
                      <td
                        className={`px-5 py-3 text-right font-semibold whitespace-nowrap ${
                          tx.kind === 'sale' ? 'text-[#315C49]' : 'text-[#24332B]'
                        }`}
                      >
                        {tx.kind === 'sale' ? '+' : '−'}
                        {formatCurrency(tx.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Quick Access */}
        <div className="bg-white border border-[#DCE4DD] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#24332B] mb-4">{t('overview.quickAccess')}</h2>
          <div className="space-y-2">
            {quickLinks.map((q) => {
              const Icon = q.icon;
              return (
                <Link
                  key={q.to}
                  to={q.to}
                  className="flex items-center justify-between p-3 rounded-lg border border-[#E5ECE6] hover:border-[#789783] hover:bg-[#E8EFE9]/50 transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#E8EFE9] text-[#315C49] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#24332B] truncate">{q.label}</p>
                      <p className="text-[11px] text-[#6B7A71] truncate">{q.desc}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#789783] group-hover:text-[#315C49] shrink-0" />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function BusinessProfile() {
  const { business, updateBusiness, t } = useFounder();
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState(business);
  const [errors, setErrors] = useState({});

  const startEdit = () => {
    setForm(business);
    setErrors({});
    setIsEditing(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Business name is required.';
    if (!form.category.trim()) nextErrors.category = 'Select a business category.';
    if (!form.stage.trim()) nextErrors.stage = 'Select your current stage.';
    if (!form.location.trim()) nextErrors.location = 'Location is required.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    updateBusiness({
      name: form.name.trim(),
      category: form.category.trim(),
      description: form.description.trim(),
      stage: form.stage.trim(),
      productsAndServices: form.productsAndServices.trim(),
      location: form.location.trim()
    });
    setIsEditing(false);
  };

  return (
    <div>
      <PageHeader
        title={t('biz.title')}
        subtitle={t('biz.subtitle')}
        action={
          !isEditing && (
            <button type="button" onClick={startEdit} className={primaryBtnClass}>
              <Pencil className="w-4 h-4" />
              {business.name ? t('common.editProfile') : t('common.setupProfile')}
            </button>
          )
        }
      />

      <div className="bg-white border border-[#DCE4DD] rounded-xl p-6 max-w-4xl">
        {!isEditing ? (
          !business.name ? (
            <EmptyState
              icon={Building2}
              title={t('biz.emptyTitle')}
              description={t('biz.emptyDesc')}
              action={
                <button type="button" onClick={startEdit} className={primaryBtnClass}>
                  <Pencil className="w-4 h-4" />
                  {t('biz.setupBtn')}
                </button>
              }
            />
          ) : (
            <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#E5ECE6]">
              <div>
                <h2 className="text-xl font-semibold text-[#24332B]">{business.name}</h2>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <StatusBadge variant="primary">{business.category}</StatusBadge>
                  <StatusBadge variant="secondary">{business.stage}</StatusBadge>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 text-sm text-[#5B6B62]">
                <MapPin className="w-4 h-4 text-[#315C49]" />
                <span>{business.location}</span>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-medium uppercase tracking-wider text-[#5B6B62] mb-1.5">
                {t('biz.desc')}
              </h3>
              <p className="text-sm text-[#24332B] leading-relaxed">
                {business.description || 'No description added yet.'}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-medium uppercase tracking-wider text-[#5B6B62] mb-1.5">
                {t('biz.offerings')}
              </h3>
              <p className="text-sm text-[#24332B] leading-relaxed">
                {business.productsAndServices || 'No products or services listed yet.'}
              </p>
            </div>
            </div>
          )
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label={t('biz.name')} required error={errors.name}>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={inputClass}
                  placeholder="e.g. Your business or brand name"
                />
              </FormField>

              <FormField label={t('biz.location')} required error={errors.location}>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className={inputClass}
                  placeholder="City, State"
                />
              </FormField>

              <FormField label={t('biz.category')} required error={errors.category}>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className={inputClass}
                >
                  {BUSINESS_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label={t('biz.stage')} required error={errors.stage}>
                <select
                  value={form.stage}
                  onChange={(e) => setForm({ ...form, stage: e.target.value })}
                  className={inputClass}
                >
                  {BUSINESS_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {stage}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <FormField label={t('biz.desc')}>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className={inputClass}
                placeholder="Briefly describe what your business sells, builds, or offers."
              />
            </FormField>

            <FormField label={t('biz.offerings')}>
              <textarea
                rows={3}
                value={form.productsAndServices}
                onChange={(e) => setForm({ ...form, productsAndServices: e.target.value })}
                className={inputClass}
                placeholder="List your primary products, services, or distribution channels."
              />
            </FormField>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E5ECE6]">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className={secondaryBtnClass}
              >
                {t('common.cancel')}
              </button>
              <button type="submit" className={primaryBtnClass}>
                <Save className="w-4 h-4" />
                {t('common.saveChanges')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
