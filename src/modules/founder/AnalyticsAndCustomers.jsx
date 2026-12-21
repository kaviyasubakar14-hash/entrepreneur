import React, { useState, useMemo } from 'react';
import {
  IndianRupee,
  Pencil,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Users,
  Wallet
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { useFounder } from './FounderContext.jsx';
import { COLORS, formatCurrency, formatDate, toLocalISODate } from './founderData.js';
import {
  EmptyState,
  FormField,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
  inputClass,
  primaryBtnClass,
  secondaryBtnClass
} from './FounderUI.jsx';

function getWeekBucket(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return { key: dateStr, label: dateStr };
  const start = new Date(d);
  const day = d.getDay();
  start.setDate(d.getDate() - day);
  const key = toLocalISODate(start);
  const label = `Wk ${start.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`;
  return { key, label };
}

function getMonthBucket(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return { key: dateStr, label: dateStr };
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
  return { key, label };
}

export function ProfitAnalytics() {
  const { sales, expenses, summary, t } = useFounder();
  const [granularity, setGranularity] = useState('weekly');

  const seriesData = useMemo(() => {
    const map = new Map();

    const getBucket = (dateStr) => {
      if (granularity === 'daily') {
        const d = new Date(`${dateStr}T00:00:00`);
        return {
          key: dateStr,
          label: Number.isNaN(d.getTime())
            ? dateStr
            : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
        };
      }
      if (granularity === 'monthly') return getMonthBucket(dateStr);
      return getWeekBucket(dateStr);
    };

    const ensure = (dateStr) => {
      const { key, label } = getBucket(dateStr);
      if (!map.has(key)) {
        map.set(key, { key, label, sales: 0, expenses: 0, profit: 0 });
      }
      return map.get(key);
    };

    sales.forEach((s) => {
      const b = ensure(s.date);
      b.sales += Number(s.total) || 0;
      b.profit = b.sales - b.expenses;
    });

    expenses.forEach((e) => {
      const b = ensure(e.date);
      b.expenses += Number(e.amount) || 0;
      b.profit = b.sales - b.expenses;
    });

    return Array.from(map.values()).sort((a, b) => (a.key > b.key ? 1 : -1));
  }, [sales, expenses, granularity]);

  const channelData = useMemo(
    () => [
      { name: 'Direct Sales', value: summary.directSalesTotal, color: COLORS.primary },
      { name: 'Distributor Orders', value: summary.distributorSalesTotal, color: COLORS.secondary }
    ],
    [summary.directSalesTotal, summary.distributorSalesTotal]
  );

  const expenseByCategory = useMemo(() => {
    const map = new Map();
    expenses.forEach((e) => {
      map.set(e.category, (map.get(e.category) || 0) + (Number(e.amount) || 0));
    });
    return Array.from(map.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [expenses]);

  const margin =
    summary.totalSales > 0 ? ((summary.netProfit / summary.totalSales) * 100).toFixed(1) : '0.0';

  return (
    <div>
      <PageHeader
        title={t('ana.title')}
        subtitle={t('ana.subtitle')}
        action={
          <div className="inline-flex bg-white border border-[#DCE4DD] rounded-lg p-1">
            {[
              { id: 'daily', label: t('ana.daily') },
              { id: 'weekly', label: t('ana.weekly') },
              { id: 'monthly', label: t('ana.monthly') }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGranularity(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  granularity === tab.id
                    ? 'bg-[#315C49] text-white'
                    : 'text-[#5B6B62] hover:text-[#24332B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        }
      />

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label={t('overview.totalSales')} value={formatCurrency(summary.totalSales)} icon={IndianRupee} />
        <StatCard label={t('overview.totalExpenses')} value={formatCurrency(summary.totalExpenses)} icon={Wallet} />
        <StatCard
          label={t('overview.netProfit')}
          value={formatCurrency(summary.netProfit)}
          helper={`${t('ana.profitMargin')}: ${margin}%`}
          icon={TrendingUp}
          tone={summary.netProfit < 0 ? 'negative' : 'default'}
        />
        <StatCard
          label={t('ana.distributorShare')}
          value={
            summary.totalSales > 0
              ? `${((summary.distributorSalesTotal / summary.totalSales) * 100).toFixed(0)}%`
              : '0%'
          }
          helper={`${t('common.direct')}: ${formatCurrency(summary.directSalesTotal)}`}
          icon={ShoppingBag}
        />
      </div>

      {/* Main Bar Chart: Sales vs Expenses */}
      <div className="bg-white border border-[#DCE4DD] rounded-xl p-5 mb-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-[#24332B]">
            {t('ana.salesVsExp')}
          </h2>
          <p className="text-xs text-[#6B7A71]">{t('ana.salesVsExpSub')}</p>
        </div>
        {seriesData.length === 0 ? (
          <EmptyState
            icon={TrendingUp}
            title={t('ana.noDataYet')}
            description={t('ana.noDataDesc')}
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={seriesData} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
                <CartesianGrid stroke="#E8EFE9" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5B6B62' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#5B6B62' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(value)}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#DCE4DD',
                    borderRadius: '10px',
                    fontSize: '12px'
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="sales" name="Sales" fill={COLORS.primary} radius={[5, 5, 0, 0]} maxBarSize={42} />
                <Bar dataKey="expenses" name="Expenses" fill={COLORS.secondary} radius={[5, 5, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Direct vs Distributor + Expense Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        <div className="bg-white border border-[#DCE4DD] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#24332B] mb-1">
            {t('ana.channelTitle')}
          </h2>
          <p className="text-xs text-[#6B7A71] mb-4">{t('ana.channelSub')}</p>
          {summary.totalSales === 0 ? (
            <p className="text-sm text-[#6B7A71] py-12 text-center">{t('ana.noSalesYet')}</p>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="h-52 w-52 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={channelData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {channelData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 w-full space-y-3">
                {channelData.map((c) => {
                  const pct =
                    summary.totalSales > 0 ? ((c.value / summary.totalSales) * 100).toFixed(1) : '0.0';
                  return (
                    <div
                      key={c.name}
                      className="p-3 rounded-lg bg-[#F7F8F5] border border-[#E5ECE6] flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: c.color }} />
                        <div>
                          <p className="text-sm font-medium text-[#24332B]">{c.name}</p>
                          <p className="text-xs text-[#6B7A71]">{pct}% of total sales</p>
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-[#24332B]">
                        {formatCurrency(c.value)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Expense Breakdown */}
        <div className="bg-white border border-[#DCE4DD] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#24332B] mb-1">{t('ana.expByCat')}</h2>
          <p className="text-xs text-[#6B7A71] mb-4">{t('ana.expByCatSub')}</p>
          {expenseByCategory.length === 0 ? (
            <p className="text-sm text-[#6B7A71] py-12 text-center">{t('ana.noExpYet')}</p>
          ) : (
            <div className="space-y-3">
              {expenseByCategory.map((cat) => {
                const pct =
                  summary.totalExpenses > 0
                    ? Math.round((cat.amount / summary.totalExpenses) * 100)
                    : 0;
                return (
                  <div key={cat.name}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="font-medium text-[#24332B]">{cat.name}</span>
                      <span className="text-xs text-[#5B6B62]">
                        {formatCurrency(cat.amount)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#E8EFE9] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#315C49]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Period Summary Table */}
      <div className="bg-white border border-[#DCE4DD] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5ECE6]">
          <h2 className="text-base font-semibold text-[#24332B]">
            {t('ana.profitSummary')}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F7F8F5] text-[11px] uppercase tracking-wider text-[#5B6B62] border-b border-[#E5ECE6]">
              <tr>
                <th className="px-5 py-3 font-medium">{t('ana.period')}</th>
                <th className="px-4 py-3 font-medium text-right">{t('common.sales')}</th>
                <th className="px-4 py-3 font-medium text-right">{t('common.expenses')}</th>
                <th className="px-5 py-3 font-medium text-right">{t('overview.netProfit')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1EE]">
              {seriesData.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-sm text-[#6B7A71]">
                    No sales or expense entries to summarize yet.
                  </td>
                </tr>
              ) : (
                seriesData.map((row) => (
                  <tr key={row.key} className="hover:bg-[#F7F8F5]/70">
                    <td className="px-5 py-3 font-medium text-[#24332B]">{row.label}</td>
                    <td className="px-4 py-3 text-right text-[#24332B]">{formatCurrency(row.sales)}</td>
                    <td className="px-4 py-3 text-right text-[#5B6B62]">{formatCurrency(row.expenses)}</td>
                    <td
                      className={`px-5 py-3 text-right font-semibold ${
                        row.profit < 0 ? 'text-rose-700' : 'text-[#315C49]'
                      }`}
                    >
                      {formatCurrency(row.profit)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function CustomerRecords() {
  const { customers, sales, addCustomer, updateCustomer, deleteCustomer, t } = useFounder();
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ name: '', mobile: '' });
  const [errors, setErrors] = useState({});

  const enrichedCustomers = useMemo(() => {
    return customers.map((c) => {
      const history = sales
        .filter(
          (s) =>
            s.customerId === c.id ||
            (c.mobile && c.mobile !== '—' && s.customerMobile === c.mobile)
        )
        .sort((a, b) => (b.date > a.date ? 1 : -1));
      const totalAmount = history.reduce((sum, s) => sum + (Number(s.total) || 0), 0);
      return { ...c, history, totalAmount, orderCount: history.length };
    });
  }, [customers, sales]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedCustomers.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || (c.mobile || '').includes(q)
    );
  }, [enrichedCustomers, search]);

  const activeCustomer = selectedCustomer
    ? enrichedCustomers.find((c) => c.id === selectedCustomer.id) || null
    : null;

  const openAdd = () => {
    setEditingId(null);
    setForm({ name: '', mobile: '' });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditingId(c.id);
    setForm({ name: c.name, mobile: c.mobile === '—' ? '' : c.mobile });
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Customer name is required.';
    const digits = form.mobile.replace(/\D/g, '');
    if (!/^\d{10}$/.test(digits)) nextErrors.mobile = 'Enter a valid 10-digit mobile number.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    if (editingId) {
      updateCustomer(editingId, { name: form.name, mobile: digits });
    } else {
      addCustomer({ name: form.name, mobile: digits });
    }
    setModalOpen(false);
  };

  return (
    <div>
      <PageHeader
        title={t('cust.title')}
        subtitle={t('cust.subtitle')}
        badge={`${customers.length}`}
        action={
          <button type="button" onClick={openAdd} className={primaryBtnClass}>
            <Plus className="w-4 h-4" />
            {t('common.addCustomer')}
          </button>
        }
      />

      {/* Search */}
      <div className="bg-white border border-[#DCE4DD] rounded-xl p-4 mb-5">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#789783] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('cust.searchPlaceholder')}
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t('cust.emptyTitle')}
          description={t('cust.emptyDesc')}
          action={
            <button type="button" onClick={openAdd} className={primaryBtnClass}>
              <Plus className="w-4 h-4" />
              {t('common.addCustomer')}
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-[#DCE4DD] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F8F5] text-[11px] uppercase tracking-wider text-[#5B6B62] border-b border-[#E5ECE6]">
                <tr>
                  <th className="px-5 py-3 font-medium">{t('sales.customer')}</th>
                  <th className="px-4 py-3 font-medium">{t('cust.mobile')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('cust.orders')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('cust.totalPurchases')}</th>
                  <th className="px-5 py-3 font-medium text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE]">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F7F8F5]/70">
                    <td className="px-5 py-3.5 font-medium text-[#24332B]">{c.name}</td>
                    <td className="px-4 py-3.5 text-xs text-[#5B6B62]">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-[#789783]" />
                        {c.mobile}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right text-[#24332B]">{c.orderCount}</td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#315C49] whitespace-nowrap">
                      {formatCurrency(c.totalAmount)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer(c)}
                        className="px-2.5 py-1 mr-1.5 text-xs font-medium rounded-md bg-[#E8EFE9] text-[#315C49] hover:bg-[#DCE7DE] transition-colors cursor-pointer"
                      >
                        {t('common.history')}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="p-1.5 rounded-lg text-[#5B6B62] hover:bg-[#E8EFE9] hover:text-[#315C49] transition-colors mr-1 cursor-pointer"
                        title="Edit customer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete customer "${c.name}"?`)) {
                            deleteCustomer(c.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-[#5B6B62] hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                        title="Delete customer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Purchase History Modal */}
      <Modal
        open={Boolean(activeCustomer)}
        title={activeCustomer ? activeCustomer.name : ''}
        subtitle={
          activeCustomer
            ? `${activeCustomer.mobile} • ${activeCustomer.orderCount} order(s) • Lifetime total ${formatCurrency(activeCustomer.totalAmount)}`
            : ''
        }
        onClose={() => setSelectedCustomer(null)}
        maxWidth="max-w-2xl"
      >
        {activeCustomer && activeCustomer.history.length === 0 ? (
          <p className="text-sm text-[#5B6B62] py-6 text-center">
            No recorded purchases for this customer yet.
          </p>
        ) : (
          activeCustomer && (
            <div className="overflow-x-auto border border-[#DCE4DD] rounded-xl">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F7F8F5] text-[11px] uppercase tracking-wider text-[#5B6B62] border-b border-[#E5ECE6]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Date</th>
                    <th className="px-4 py-2.5 font-medium">Product</th>
                    <th className="px-4 py-2.5 font-medium">Type</th>
                    <th className="px-4 py-2.5 font-medium text-right">Qty</th>
                    <th className="px-4 py-2.5 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1EE]">
                  {activeCustomer.history.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 text-xs text-[#5B6B62] whitespace-nowrap">
                        {formatDate(s.date)}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#24332B]">{s.productName}</td>
                      <td className="px-4 py-2.5">
                        <StatusBadge variant={s.saleType === 'distributor' ? 'secondary' : 'primary'}>
                          {s.saleType === 'distributor' ? 'Distributor' : 'Direct'}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-2.5 text-right">{s.quantity}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-[#315C49]">
                        {formatCurrency(s.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </Modal>

      {/* Add / Edit Customer Modal */}
      <Modal
        open={modalOpen}
        title={editingId ? t('cust.editTitle') : t('common.addCustomer')}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Customer Name" required error={errors.name}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClass}
              placeholder="e.g. Karthik Rajendran"
            />
          </FormField>

          <FormField label="Mobile Number" required error={errors.mobile}>
            <input
              type="tel"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              className={inputClass}
              placeholder="10-digit mobile number"
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5ECE6]">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClass}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClass}>
              {editingId ? 'Save Changes' : 'Add Customer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
