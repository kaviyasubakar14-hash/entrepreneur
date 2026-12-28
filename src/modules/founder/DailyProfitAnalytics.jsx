import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Building2,
  Calendar,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, getAccessToken } from '../../services/apiClient.js';

function formatINR(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

const PRESETS = [
  { id: 'today', labelKey: 'daily.today', fallback: 'Today' },
  { id: 'yesterday', labelKey: 'daily.yesterday', fallback: 'Yesterday' },
  { id: 'week', labelKey: 'daily.thisWeek', fallback: 'This Week' },
  { id: 'month', labelKey: 'daily.thisMonth', fallback: 'This Month' },
  { id: 'custom', labelKey: 'daily.customRange', fallback: 'Custom Range' },
];

export default function DailyProfitAnalytics({ activeBusiness, activeBusinessLoading }) {
  const { t } = useTranslation();
  const [preset, setPreset] = useState('today');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadProfit = useCallback(async () => {
    if (!getAccessToken() || !activeBusiness?.business_id) {
      setData(null);
      return;
    }
    if (preset === 'custom' && (!customFrom || !customTo)) return;
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ preset });
      if (preset === 'custom') {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      const res = await apiRequest(`/daily/profit?${qs.toString()}`);
      setData(res);
    } catch (err) {
      setError(err?.message || 'Unable to load profit analytics.');
    } finally {
      setLoading(false);
    }
  }, [activeBusiness?.business_id, preset, customFrom, customTo]);

  useEffect(() => {
    loadProfit();
  }, [loadProfit]);

  if (!activeBusinessLoading && !activeBusiness) {
    return (
      <div className="rounded-xl border border-dashed border-[#789783] bg-white p-8 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E8EFE9] text-[#315C49]">
          <Sparkles className="h-5 w-5" />
        </div>
        <h2 className="text-base font-semibold text-[#24332B]">
          No business confirmed yet.
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-[#5B6B62]">
          Confirm your business in AI Guidance to track daily profit, product costs, and allocated expenses.
        </p>
        <Link
          to="/ai-guidance/idea-analysis"
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#315C49] px-4 py-2 text-sm font-medium text-white hover:bg-[#183D32]"
        >
          <Sparkles className="h-4 w-4" /> Go to AI Guidance
        </Link>
      </div>
    );
  }

  const r = data?.report || {
    fromDate: '',
    toDate: '',
    openingStockTotal: 0,
    productionUnits: 0,
    directSales: 0,
    distributorSales: 0,
    otherSales: 0,
    totalSalesRevenue: 0,
    totalOrders: 0,
    rawMaterialConsumptionCost: 0,
    productCosts: 0,
    allocatedStaffCosts: 0,
    travelExpenses: 0,
    otherDailyExpenses: 0,
    allocatedPeriodicExpenses: 0,
    totalApplicableExpenses: 0,
    estimatedNetProfit: 0,
    profitMarginPercent: 0,
    purchaseCashOutflow: 0,
    rawMaterialInventoryValue: 0,
    actualCashOperatingExpenses: 0,
    totalCashOutflow: 0,
    netCashFlow: 0,
    isEstimated: true,
    hasEstimatedProductCosts: false,
    hasAllocatedPeriodicEstimates: false,
    costDataComplete: true,
    hasIncompleteCostData: false,
    missingCostSalesCount: 0,
    missingCostUnits: 0,
    missingCostProducts: [],
    allocatedBreakdown: [],
  };

  const cogsLabel = r.hasIncompleteCostData
    ? r.productCosts > 0
      ? `${formatINR(r.productCosts)} (Cost data incomplete)`
      : 'Cost data incomplete'
    : formatINR(r.productCosts);

  return (
    <div className="space-y-5">
      {/* Header + Date Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE4DD] bg-white px-5 py-4">
        <div>
          <h1 className="text-lg font-semibold text-[#24332B]">
            {t('daily.profitTitle', 'Daily & Period Profit Analytics')}
          </h1>
          <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-[#5B6B62]">
            <Building2 className="h-3.5 w-3.5 text-[#315C49]" />
            <span>{activeBusiness?.business_name}</span>
            {r.fromDate && (
              <span>
                • {r.fromDate === r.toDate ? r.fromDate : `${r.fromDate} → ${r.toDate}`}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] p-1">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  preset === p.id
                    ? 'bg-[#315C49] text-white'
                    : 'text-[#5B6B62] hover:text-[#24332B]'
                }`}
              >
                {t(p.labelKey, p.fallback)}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={loadProfit}
            className="rounded-lg border border-[#DCE4DD] bg-white p-1.5 text-[#315C49] hover:bg-[#E8EFE9] cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {preset === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#DCE4DD] bg-white px-4 py-3">
          <Calendar className="h-4 w-4 text-[#315C49]" />
          <input
            type="date"
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
            className="rounded-lg border border-[#DCE4DD] px-2.5 py-1.5 text-xs"
          />
          <span className="text-xs text-[#5B6B62]">to</span>
          <input
            type="date"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
            className="rounded-lg border border-[#DCE4DD] px-2.5 py-1.5 text-xs"
          />
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {data && data.schemaReady === false && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#B6A078]/60 bg-[#F7F1E5] px-4 py-3 text-xs text-[#24332B]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#8A7348]" />
          <span>
            Run <code className="rounded bg-white px-1 py-0.5">supabase/daily_tracking_migration.sql</code>{' '}
            in Supabase SQL Editor to enable historical production batches, morning stock snapshots, and daily profit caching.
            {Array.isArray(data.missingTables) && data.missingTables.length > 0 && (
              <span className="mt-1 block text-[11px] text-[#5B6B62]">
                Missing tables: {data.missingTables.join(', ')}
              </span>
            )}
          </span>
        </div>
      )}

      {/* Prominent Net Profit Hero Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="md:col-span-2 rounded-xl border border-[#315C49]/25 bg-[#183D32] p-5 text-white">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-[#E9DCC2]">
              {r.hasIncompleteCostData
                ? 'Estimated Net Profit — Cost Data Incomplete'
                : r.isEstimated
                  ? 'Estimated Net Profit'
                  : 'Net Profit'}{' '}
              ({preset.toUpperCase()})
            </p>
            <span className="shrink-0 whitespace-nowrap rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
              {r.hasIncompleteCostData ? 'Est. ' : ''}
              {r.profitMarginPercent}% margin
            </span>
          </div>
          <p className="mt-2 text-3xl font-bold tracking-tight">
            {formatINR(r.estimatedNetProfit)}
          </p>
          <p className="mt-2 text-xs text-[#E8EFE9]/85">
            {r.hasIncompleteCostData
              ? `Sales ${formatINR(r.totalSalesRevenue)} − Product Costs (${cogsLabel}) − Applicable Expenses ${formatINR(r.totalApplicableExpenses)}`
              : `Sales ${formatINR(r.totalSalesRevenue)} − Product Costs ${cogsLabel} − Applicable Expenses ${formatINR(r.totalApplicableExpenses)}`}
          </p>
          {(r.hasIncompleteCostData || r.hasEstimatedProductCosts || r.hasAllocatedPeriodicEstimates) && (
            <p className="mt-1.5 text-[11px] text-[#E9DCC2]">
              {r.hasIncompleteCostData
                ? `* Cost data incomplete for ${r.missingCostSalesCount} sale(s) (${r.missingCostUnits} unit(s))${
                    r.missingCostProducts?.length ? `: ${r.missingCostProducts.join(', ')}` : ''
                  }. Add a product recipe or production batch cost so COGS is not assumed to be zero.`
                : '* Marked estimated: periodic bills/salaries are pro-rated across their billing period.'}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-[#DCE4DD] bg-white p-5">
          <div className="flex items-center justify-between text-[#5B6B62]">
            <p className="text-xs font-medium">Total Sales Revenue</p>
            <IndianRupee className="h-4 w-4 text-[#315C49]" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-[#24332B]">
            {formatINR(r.totalSalesRevenue)}
          </p>
          <p className="mt-1 text-xs text-[#5B6B62]">
            Direct {formatINR(r.directSales)} · Dist. {formatINR(r.distributorSales)}
            {r.otherSales > 0 ? ` · Other ${formatINR(r.otherSales)}` : ''}
          </p>
        </div>

        <div className="rounded-xl border border-[#DCE4DD] bg-white p-5">
          <div className="flex items-center justify-between text-[#5B6B62]">
            <p className="text-xs font-medium">Total Applicable Expenses</p>
            <Wallet className="h-4 w-4 text-[#8A7348]" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-[#24332B]">
            {formatINR(r.totalApplicableExpenses)}
          </p>
          <p className={`mt-1 text-xs ${r.hasIncompleteCostData ? 'font-medium text-[#8A7348]' : 'text-[#5B6B62]'}`}>
            Product Costs (COGS): {cogsLabel}
          </p>
        </div>
      </div>

      {/* Detailed Daily Operations & Cost Breakdown */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Opening Stock', val: `${r.openingStockTotal} pcs`, icon: Package },
          { label: 'Produced', val: `${r.productionUnits} pcs`, icon: TrendingUp },
          { label: 'Orders', val: `${r.totalOrders}`, icon: ShoppingBag },
          { label: 'Staff Allocation', val: formatINR(r.allocatedStaffCosts), icon: Wallet },
          { label: 'Travel & Petrol', val: formatINR(r.travelExpenses), icon: Wallet },
          {
            label: 'Other & Periodic',
            val: formatINR(r.otherDailyExpenses + r.allocatedPeriodicExpenses),
            icon: Wallet,
          },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-[#DCE4DD] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#5B6B62]">{card.label}</p>
            <p className="mt-1 text-base font-semibold text-[#24332B]">{card.val}</p>
          </div>
        ))}
      </div>

      {/* Cash Flow vs Accounting Profit Separation */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#DCE4DD] bg-[#FAF8F2] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B6B62]">
            1. Purchase Cash Outflow
          </p>
          <p className="mt-1 text-xl font-semibold text-[#183D32]">
            {formatINR(r.purchaseCashOutflow)}
          </p>
          <p className="mt-0.5 text-xs text-[#5B6B62]">
            Actual raw material cash paid (not double-counted in profit).
          </p>
        </div>
        <div className="rounded-xl border border-[#DCE4DD] bg-[#FAF8F2] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B6B62]">
            2. Raw Material Inventory Value
          </p>
          <p className="mt-1 text-xl font-semibold text-[#315C49]">
            {formatINR(r.rawMaterialInventoryValue)}
          </p>
          <p className="mt-0.5 text-xs text-[#5B6B62]">
            Remaining raw materials currently in stock.
          </p>
        </div>
        <div className="rounded-xl border border-[#DCE4DD] bg-[#FAF8F2] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B6B62]">
            3. Raw Material Consumption Cost
          </p>
          <p className="mt-1 text-xl font-semibold text-[#8A7348]">
            {formatINR(r.rawMaterialConsumptionCost)}
          </p>
          <p className="mt-0.5 text-xs text-[#5B6B62]">
            Materials actually consumed in production batches.
          </p>
        </div>
      </div>

      {/* Trend Chart */}
      <div className="rounded-xl border border-[#DCE4DD] bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold text-[#24332B]">
          Sales vs Product Costs vs Allocated Expenses
        </h2>
        {(data?.dailySeries || []).length === 0 ? (
          <p className="py-10 text-center text-sm text-[#6B7A71]">
            No trend data available for this date range yet.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.dailySeries}>
                <CartesianGrid stroke="#E8EFE9" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5B6B62' }} />
                <YAxis tick={{ fontSize: 11, fill: '#5B6B62' }} />
                <Tooltip
                  formatter={(v) => formatINR(v)}
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="sales" name="Sales" fill="#183D32" radius={[4, 4, 0, 0]} />
                <Bar dataKey="productCosts" name="Product Costs" fill="#B6A078" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Allocated Expenses" fill="#789783" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Allocated Expense Transparency Table */}
      {r.allocatedBreakdown.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-[#DCE4DD] bg-white">
          <div className="border-b border-[#E5ECE6] px-5 py-3">
            <h2 className="text-sm font-semibold text-[#24332B]">
              Expense Allocation Breakdown (No Double Counting)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5ECE6] bg-[#FAF8F2] text-[11px] uppercase text-[#5B6B62]">
                <tr>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-4 py-2.5">Frequency</th>
                  <th className="px-4 py-2.5 text-right">Full Bill</th>
                  <th className="px-4 py-2.5 text-right">Overlap</th>
                  <th className="px-4 py-2.5 text-right">Allocated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE]">
                {r.allocatedBreakdown.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-2.5 text-xs font-medium text-[#183D32]">
                      {item.category}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[#24332B]">{item.description}</td>
                    <td className="px-4 py-2.5 text-xs text-[#5B6B62]">{item.frequency}</td>
                    <td className="px-4 py-2.5 text-right text-xs text-[#5B6B62]">
                      {formatINR(item.original_amount)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs text-[#5B6B62]">
                      {item.overlap_days}/{item.period_days}d
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-[#315C49]">
                      {formatINR(item.allocated_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
