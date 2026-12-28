import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  Car,
  CheckCircle2,
  Clock,
  Layers,
  Package,
  Pencil,
  Plus,
  Receipt,
  Search,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, getAccessToken } from '../../services/apiClient.js';

const UNITS = ['kg', 'grams', 'litres', 'ml', 'packets', 'pieces', 'box', 'other'];
const UTILITY_TYPES = [
  'Electricity bill',
  'Water bill',
  'Internet bill',
  'Gas bill',
  'Telephone bill',
  'Rent',
  'Other utilities',
];
const OTHER_PRESETS = [
  'Equipment maintenance',
  'Packaging',
  'Marketing',
  'Repairs',
  'Miscellaneous',
];

const FREQUENCIES = [
  { id: 'one_time', label: 'One-time' },
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'bi_monthly', label: 'Every two months' },
  { id: 'quarterly', label: 'Quarterly' },
  { id: 'yearly', label: 'Yearly' },
  { id: 'custom', label: 'Custom period' },
];

const PIE_COLORS = ['#183D32', '#315C49', '#789783', '#B6A078', '#A9B9A1'];

const CATEGORY_CARDS = [
  { slug: 'raw_materials', icon: Package, color: '#183D32', bg: '#E8EFE9' },
  { slug: 'staff_salary', icon: Users, color: '#315C49', bg: '#E8EFE9' },
  { slug: 'travel', icon: Car, color: '#5A7866', bg: '#F7F1E5' },
  { slug: 'utilities', icon: Zap, color: '#8A7348', bg: '#F7F1E5' },
  { slug: 'other', icon: Layers, color: '#4B5E53', bg: '#FAF8F2' },
];

const inputCls =
  'w-full rounded-lg border border-[#DCE4DD] bg-white px-3 py-2 text-sm text-[#24332B] placeholder:text-[#8A988F] focus:border-[#315C49] focus:outline-none focus:ring-2 focus:ring-[#315C49]/20';
const primaryBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#315C49] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#183D32] cursor-pointer disabled:opacity-50';
const secondaryBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DCE4DD] bg-white px-3.5 py-2 text-sm font-medium text-[#24332B] transition-colors hover:bg-[#F7F1E5] cursor-pointer';

function formatINR(value) {
  const n = Number(value) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function currentMonthISO() {
  return todayISO().slice(0, 7);
}

function getDateRange(filterKey, customFrom, customTo) {
  const now = new Date();
  const end = todayISO();
  if (filterKey === 'custom') {
    return { from: customFrom || '', to: customTo || '' };
  }
  if (filterKey === 'daily') {
    return { from: end, to: end };
  }
  if (filterKey === 'weekly') {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    return { from: start.toISOString().slice(0, 10), to: end };
  }
  if (filterKey === 'monthly') {
    return { from: `${end.slice(0, 7)}-01`, to: end };
  }
  if (filterKey === 'quarterly') {
    const qStartMonth = Math.floor(now.getMonth() / 3) * 3;
    const start = new Date(now.getFullYear(), qStartMonth, 1);
    return { from: start.toISOString().slice(0, 10), to: end };
  }
  if (filterKey === 'yearly') {
    return { from: `${now.getFullYear()}-01-01`, to: end };
  }
  return { from: '', to: '' };
}

function freqLabel(freq) {
  return FREQUENCIES.find((f) => f.id === freq)?.label || freq || 'One-time';
}

export default function SmartExpenseManagement({
  activeBusiness,
  activeBusinessLoading,
  onExpensesChanged,
  showNotice,
}) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(false);

  const [periodFilter, setPeriodFilter] = useState('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [summary, setSummary] = useState({
    expenses: [],
    rawMaterials: [],
    rawMaterialPurchases: [],
    employees: [],
    salaryPayments: [],
    utilityBills: [],
    totals: {
      totalExpenses: 0,
      rawMaterials: 0,
      staffSalary: 0,
      travel: 0,
      utilities: 0,
      other: 0,
      paid: 0,
      pending: 0,
      rawMaterialCashPaid: 0,
    },
  });

  // --- Raw Material multi-row bulk purchase form ---
  const emptyMatRow = { materialName: '', quantity: '', unit: 'kg', totalAmount: '' };
  const [matRows, setMatRows] = useState([{ ...emptyMatRow }]);
  const [matMeta, setMatMeta] = useState({
    supplierName: '',
    purchaseDate: todayISO(),
    frequency: 'one_time',
    billingPeriod: currentMonthISO(),
    paymentStatus: 'paid',
  });
  const [consumeState, setConsumeState] = useState({ materialId: '', quantity: '' });

  // --- Staff & Salary forms ---
  const [empForm, setEmpForm] = useState({
    employeeId: null,
    employeeName: '',
    jobRole: '',
    employeeCount: '1',
    salaryPerEmployee: '',
    salaryFrequency: 'monthly',
    joiningDate: todayISO(),
    paymentDay: '1',
  });
  const [salaryMonth, setSalaryMonth] = useState(currentMonthISO());

  // --- Travel daily form ---
  const [travelForm, setTravelForm] = useState({
    purpose: 'Delivery travel',
    amount: '',
    expenseDate: todayISO(),
    description: '',
    paymentStatus: 'paid',
  });

  // --- Utility bill form ---
  const [utilForm, setUtilForm] = useState({
    utilityType: 'Electricity bill',
    amount: '',
    frequency: 'bi_monthly',
    billingPeriod: '',
    dueDate: todayISO(),
    paymentDate: '',
    paymentStatus: 'pending',
    notes: '',
  });

  // --- Other business expense form ---
  const [otherForm, setOtherForm] = useState({
    preset: 'Packaging',
    description: '',
    amount: '',
    frequency: 'one_time',
    billingPeriod: '',
    expenseDate: todayISO(),
    dueDate: '',
    paymentStatus: 'paid',
    supplierName: '',
  });

  // --- Inline edit expense modal ---
  const [editingExpense, setEditingExpense] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadSummary = useCallback(async () => {
    if (!getAccessToken() || !activeBusiness?.business_id) {
      setSummary((prev) => ({
        ...prev,
        expenses: [],
        rawMaterials: [],
        rawMaterialPurchases: [],
        employees: [],
        salaryPayments: [],
        utilityBills: [],
        totals: {
          totalExpenses: 0,
          rawMaterials: 0,
          staffSalary: 0,
          travel: 0,
          utilities: 0,
          other: 0,
          paid: 0,
          pending: 0,
          rawMaterialCashPaid: 0,
        },
      }));
      return;
    }
    setLoading(true);
    try {
      const range = getDateRange(periodFilter, customFrom, customTo);
      const qs = new URLSearchParams();
      if (range.from) qs.set('from', range.from);
      if (range.to) qs.set('to', range.to);
      if (categoryFilter !== 'all') qs.set('category', categoryFilter);
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      const res = await apiRequest(`/expenses/summary${qs.toString() ? `?${qs.toString()}` : ''}`);
      setSummary({
        expenses: res.expenses || [],
        rawMaterials: res.rawMaterials || [],
        rawMaterialPurchases: res.rawMaterialPurchases || [],
        employees: res.employees || [],
        salaryPayments: res.salaryPayments || [],
        utilityBills: res.utilityBills || [],
        totals: res.totals || summary.totals,
      });
    } catch (err) {
      showNotice?.(err?.message || 'Unable to load expenses.', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeBusiness?.business_id, periodFilter, customFrom, customTo, categoryFilter, statusFilter]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const notifySync = async () => {
    await loadSummary();
    await onExpensesChanged?.();
  };

  // Filtered ledger table rows
  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summary.expenses.filter((e) => {
      if (!q) return true;
      return (
        String(e.description || '').toLowerCase().includes(q) ||
        String(e.category || '').toLowerCase().includes(q) ||
        String(e.billing_period || '').toLowerCase().includes(q) ||
        String(e.supplier_name || '').toLowerCase().includes(q)
      );
    });
  }, [summary.expenses, search]);

  // Charts data
  const categoryChartData = useMemo(
    () => [
      { name: t('smartExp.catRaw', 'Raw Materials'), value: summary.totals.rawMaterials },
      { name: t('smartExp.catStaff', 'Staff Salary'), value: summary.totals.staffSalary },
      { name: t('smartExp.catTravel', 'Travel'), value: summary.totals.travel },
      { name: t('smartExp.catUtilities', 'Utilities'), value: summary.totals.utilities },
      { name: t('smartExp.catOther', 'Other'), value: summary.totals.other },
    ].filter((d) => d.value > 0),
    [summary.totals, t]
  );

  const monthlySeries = useMemo(() => {
    const map = new Map();
    summary.expenses.forEach((e) => {
      const m = String(e.expense_date || '').slice(0, 7);
      if (!m) return;
      map.set(m, (map.get(m) || 0) + (Number(e.amount) || 0));
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => (a > b ? 1 : -1))
      .map(([month, amount]) => ({ month, amount }));
  }, [summary.expenses]);

  const totalMonthlyPayroll = useMemo(
    () =>
      summary.employees
        .filter((e) => e.is_active !== false)
        .reduce((sum, e) => sum + (Number(e.total_salary) || 0), 0),
    [summary.employees]
  );

  const travelTodayTotal = useMemo(() => {
    const td = todayISO();
    return summary.expenses
      .filter((e) => e.category_slug === 'travel' && e.expense_date === td)
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [summary.expenses]);

  const travelMonthTotal = useMemo(() => {
    const cm = currentMonthISO();
    return summary.expenses
      .filter((e) => e.category_slug === 'travel' && String(e.expense_date || '').startsWith(cm))
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [summary.expenses]);

  // --- Handlers ---
  const handleSaveRawPurchases = async (e) => {
    e.preventDefault();
    const valid = matRows.filter((r) => r.materialName.trim() && Number(r.quantity) > 0 && Number(r.totalAmount) >= 0);
    if (valid.length === 0) {
      showNotice?.('Add at least one raw material with quantity and amount.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/expenses/raw-materials/purchase', {
        method: 'POST',
        body: JSON.stringify({
          ...matMeta,
          items: valid.map((r) => ({
            materialName: r.materialName.trim(),
            quantity: Number(r.quantity),
            unit: r.unit,
            totalAmount: Number(r.totalAmount),
          })),
        }),
      });
      setMatRows([{ ...emptyMatRow }]);
      showNotice?.(`Recorded ${valid.length} raw material purchase(s) & updated stock.`);
      await notifySync();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to save purchase.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConsumeMaterial = async (e) => {
    e.preventDefault();
    if (!consumeState.materialId || Number(consumeState.quantity) <= 0) return;
    setSubmitting(true);
    try {
      await apiRequest(`/expenses/raw-materials/${consumeState.materialId}/consume`, {
        method: 'POST',
        body: JSON.stringify({ quantity: Number(consumeState.quantity) }),
      });
      setConsumeState({ materialId: '', quantity: '' });
      showNotice?.('Production usage recorded (no duplicate expense added).');
      await loadSummary();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to record usage.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    if (!empForm.employeeName.trim() || !empForm.jobRole.trim()) {
      showNotice?.('Enter employee name and job role.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        employeeName: empForm.employeeName.trim(),
        jobRole: empForm.jobRole.trim(),
        employeeCount: Number(empForm.employeeCount) || 1,
        salaryPerEmployee: Number(empForm.salaryPerEmployee) || 0,
        salaryFrequency: empForm.salaryFrequency,
        joiningDate: empForm.joiningDate,
        paymentDay: Number(empForm.paymentDay) || 1,
      };
      if (empForm.employeeId) {
        await apiRequest(`/expenses/employees/${empForm.employeeId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showNotice?.('Employee updated.');
      } else {
        await apiRequest('/expenses/employees', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showNotice?.('Employee added.');
      }
      setEmpForm({
        employeeId: null,
        employeeName: '',
        jobRole: '',
        employeeCount: '1',
        salaryPerEmployee: '',
        salaryFrequency: 'monthly',
        joiningDate: todayISO(),
        paymentDay: '1',
      });
      await loadSummary();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to save employee.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEmployee = async (employeeId) => {
    if (!window.confirm('Remove this employee from staff management?')) return;
    try {
      await apiRequest(`/expenses/employees/${employeeId}`, { method: 'DELETE' });
      showNotice?.('Employee removed.');
      await notifySync();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to remove employee.', 'error');
    }
  };

  const handleRecordSalaryPayment = async (emp, status) => {
    setSubmitting(true);
    try {
      await apiRequest('/expenses/salary-payments', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: emp.employee_id,
          billingPeriod: salaryMonth,
          amount: Number(emp.total_salary) || 0,
          paymentStatus: status,
          paymentDate: status === 'paid' ? todayISO() : null,
        }),
      });
      showNotice?.(`Salary for ${emp.employee_name} (${salaryMonth}) marked as ${status}.`);
      await notifySync();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to save salary payment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddTravel = async (e) => {
    e.preventDefault();
    if (!Number(travelForm.amount) || Number(travelForm.amount) <= 0) {
      showNotice?.('Enter a valid travel amount.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/expenses', {
        method: 'POST',
        body: JSON.stringify({
          category: 'travel',
          amount: Number(travelForm.amount),
          description: `${travelForm.purpose}${travelForm.description.trim() ? ` — ${travelForm.description.trim()}` : ''}`,
          frequency: 'daily',
          billingPeriod: travelForm.expenseDate.slice(0, 7),
          expenseDate: travelForm.expenseDate,
          paymentStatus: travelForm.paymentStatus,
        }),
      });
      setTravelForm({
        purpose: 'Delivery travel',
        amount: '',
        expenseDate: todayISO(),
        description: '',
        paymentStatus: 'paid',
      });
      showNotice?.('Travel expense recorded.');
      await notifySync();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to record travel expense.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddUtilityBill = async (e) => {
    e.preventDefault();
    if (!Number(utilForm.amount) || Number(utilForm.amount) <= 0) {
      showNotice?.('Enter a valid bill amount.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/expenses/utility-bills', {
        method: 'POST',
        body: JSON.stringify({
          ...utilForm,
          amount: Number(utilForm.amount),
        }),
      });
      setUtilForm({
        utilityType: 'Electricity bill',
        amount: '',
        frequency: 'bi_monthly',
        billingPeriod: '',
        dueDate: todayISO(),
        paymentDate: '',
        paymentStatus: 'pending',
        notes: '',
      });
      showNotice?.('Utility bill recorded.');
      await notifySync();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to record utility bill.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleBillStatus = async (bill) => {
    const nextStatus = bill.payment_status === 'paid' ? 'pending' : 'paid';
    try {
      await apiRequest(`/expenses/utility-bills/${bill.bill_id}`, {
        method: 'PUT',
        body: JSON.stringify({
          paymentStatus: nextStatus,
          paymentDate: nextStatus === 'paid' ? todayISO() : null,
        }),
      });
      showNotice?.(`Bill marked as ${nextStatus}.`);
      await notifySync();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to update bill.', 'error');
    }
  };

  const handleAddOtherExpense = async (e) => {
    e.preventDefault();
    if (!Number(otherForm.amount) || Number(otherForm.amount) <= 0) {
      showNotice?.('Enter a valid expense amount.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/expenses', {
        method: 'POST',
        body: JSON.stringify({
          category: 'other',
          amount: Number(otherForm.amount),
          description: `${otherForm.preset}${otherForm.description.trim() ? ` — ${otherForm.description.trim()}` : ''}`,
          frequency: otherForm.frequency,
          billingPeriod: otherForm.billingPeriod || otherForm.expenseDate.slice(0, 7),
          expenseDate: otherForm.expenseDate,
          dueDate: otherForm.dueDate || null,
          paymentStatus: otherForm.paymentStatus,
          supplierName: otherForm.supplierName,
        }),
      });
      setOtherForm({
        preset: 'Packaging',
        description: '',
        amount: '',
        frequency: 'one_time',
        billingPeriod: '',
        expenseDate: todayISO(),
        dueDate: '',
        paymentStatus: 'paid',
        supplierName: '',
      });
      showNotice?.('Expense recorded.');
      await notifySync();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to record expense.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEditedExpense = async (e) => {
    e.preventDefault();
    if (!editingExpense) return;
    setSubmitting(true);
    try {
      await apiRequest(`/expenses/${editingExpense.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          amount: Number(editingExpense.amount),
          description: editingExpense.description,
          frequency: editingExpense.frequency,
          billingPeriod: editingExpense.billing_period,
          expenseDate: editingExpense.expense_date,
          paymentStatus: editingExpense.payment_status,
        }),
      });
      setEditingExpense(null);
      showNotice?.('Expense updated.');
      await notifySync();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to update expense.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExpense = async (id) => {
    if (!window.confirm('Delete this expense record? Linked purchase/bill/salary entries will also be removed.')) {
      return;
    }
    try {
      await apiRequest(`/expenses/${id}`, { method: 'DELETE' });
      showNotice?.('Expense deleted.');
      await notifySync();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to delete expense.', 'error');
    }
  };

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
          Confirm your business in AI Guidance first to record raw materials, staff salaries, travel costs, and utility bills for that business.
        </p>
        <Link to="/ai-guidance/idea-analysis" className={`${primaryBtn} mt-4`}>
          <Sparkles className="h-4 w-4" />
          Go to AI Guidance
        </Link>
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: t('smartExp.tabOverview', 'Overview & Ledger'), icon: Receipt },
    { id: 'raw_materials', label: t('smartExp.catRaw', 'Raw Materials'), icon: Package },
    { id: 'staff_salary', label: t('smartExp.tabStaff', 'Staff & Salaries'), icon: Users },
    { id: 'travel', label: t('smartExp.catTravel', 'Travel & Delivery'), icon: Car },
    { id: 'utilities', label: t('smartExp.catUtilities', 'Utilities & Bills'), icon: Zap },
    { id: 'other', label: t('smartExp.catOther', 'Other Expenses'), icon: Layers },
  ];

  const catTotalsMap = {
    raw_materials: summary.totals.rawMaterials,
    staff_salary: summary.totals.staffSalary,
    travel: summary.totals.travel,
    utilities: summary.totals.utilities,
    other: summary.totals.other,
  };

  const catLabelMap = {
    raw_materials: t('smartExp.catRaw', 'Raw Materials'),
    staff_salary: t('smartExp.catStaff', 'Staff Salary'),
    travel: t('smartExp.catTravel', 'Travel & Delivery'),
    utilities: t('smartExp.catUtilities', 'Electricity & Utilities'),
    other: t('smartExp.catOther', 'Other Expenses'),
  };

  return (
    <div className="space-y-5">
      {/* Active Confirmed Business Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE4DD] bg-white px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8EFE9] text-[#315C49]">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-[#24332B]">
              {t('smartExp.title', 'Smart Expense Management')}
            </h1>
            <p className="inline-flex items-center gap-1.5 text-xs text-[#5B6B62]">
              <Building2 className="h-3.5 w-3.5 text-[#315C49]" />
              <span>
                {activeBusiness?.business_name || 'Loading...'}
                {activeBusiness?.category ? ` • ${activeBusiness.category}` : ''}
              </span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE4DD] bg-[#FAF8F2] px-3 py-1 text-xs font-semibold text-[#183D32]">
            {t('smartExp.total', 'Total')}: {formatINR(summary.totals.totalExpenses)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E8EFE9] px-3 py-1 text-xs font-semibold text-[#315C49]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t('smartExp.paid', 'Paid')}: {formatINR(summary.totals.paid)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#F7F1E5] px-3 py-1 text-xs font-semibold text-[#8A7348]">
            <Clock className="h-3.5 w-3.5" />
            {t('smartExp.pending', 'Pending')}: {formatINR(summary.totals.pending)}
          </span>
        </div>
      </div>

      {/* Category Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {CATEGORY_CARDS.map((c) => {
          const Icon = c.icon;
          const isSelected = activeTab === c.slug;
          return (
            <button
              key={c.slug}
              type="button"
              onClick={() => setActiveTab(c.slug)}
              className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                isSelected
                  ? 'border-[#315C49] bg-[#E8EFE9]/70 shadow-xs'
                  : 'border-[#DCE4DD] bg-white hover:border-[#789783]'
              }`}
            >
              <div
                className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-lg"
                style={{ backgroundColor: c.bg, color: c.color }}
              >
                <Icon className="h-4 w-4" />
              </div>
              <p className="text-[11px] font-medium text-[#5B6B62] truncate">
                {catLabelMap[c.slug]}
              </p>
              <p className="mt-0.5 text-base font-semibold text-[#24332B]">
                {formatINR(catTotalsMap[c.slug])}
              </p>
            </button>
          );
        })}
      </div>

      {/* Section Tabs + Period Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE4DD] bg-white px-3 py-2.5">
        <div className="flex flex-wrap gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#315C49] text-white'
                    : 'text-[#3A4B41] hover:bg-[#E8EFE9]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] px-2.5 py-1.5 text-xs font-medium text-[#24332B]"
          >
            <option value="all">{t('smartExp.allTime', 'All Time')}</option>
            <option value="daily">{t('smartExp.daily', 'Daily')}</option>
            <option value="weekly">{t('smartExp.weekly', 'Weekly')}</option>
            <option value="monthly">{t('smartExp.monthly', 'Monthly')}</option>
            <option value="quarterly">{t('smartExp.quarterly', 'Quarterly')}</option>
            <option value="yearly">{t('smartExp.yearly', 'Yearly')}</option>
            <option value="custom">{t('smartExp.customRange', 'Custom Range')}</option>
          </select>
          {periodFilter === 'custom' && (
            <>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="rounded-lg border border-[#DCE4DD] px-2 py-1 text-xs"
              />
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="rounded-lg border border-[#DCE4DD] px-2 py-1 text-xs"
              />
            </>
          )}
        </div>
      </div>

      {/* TAB 1: OVERVIEW & LEDGER */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-[#DCE4DD] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#24332B] mb-3">
                {t('smartExp.chartByCategory', 'Category-wise Expense Breakdown')}
              </h2>
              {categoryChartData.length === 0 ? (
                <p className="py-12 text-center text-sm text-[#6B7A71]">
                  No expenses recorded for this period yet.
                </p>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryChartData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={78}
                        paddingAngle={2}
                      >
                        {categoryChartData.map((entry, idx) => (
                          <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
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
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#DCE4DD] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#24332B] mb-3">
                {t('smartExp.chartMonthly', 'Monthly Expense Summary')}
              </h2>
              {monthlySeries.length === 0 ? (
                <p className="py-12 text-center text-sm text-[#6B7A71]">
                  Record expenses to see monthly trends.
                </p>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlySeries}>
                      <CartesianGrid stroke="#E8EFE9" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#5B6B62' }} />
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
                      <Bar dataKey="amount" fill="#315C49" radius={[5, 5, 0, 0]} maxBarSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col gap-3 rounded-xl border border-[#DCE4DD] bg-white p-4 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#789783]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search description, category, supplier, or billing period..."
                className={`${inputCls} pl-9`}
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={`${inputCls} sm:w-44`}
            >
              <option value="all">All Categories</option>
              <option value="raw_materials">Raw Materials</option>
              <option value="staff_salary">Staff Salary</option>
              <option value="travel">Travel & Delivery</option>
              <option value="utilities">Utilities</option>
              <option value="other">Other</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${inputCls} sm:w-36`}
            >
              <option value="all">All Status</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
            </select>
          </div>

          {/* Expense History Table */}
          <div className="overflow-hidden rounded-xl border border-[#DCE4DD] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5ECE6] bg-[#FAF8F2] text-[11px] uppercase tracking-wider text-[#5B6B62]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Description</th>
                    <th className="px-4 py-3 font-medium">Frequency</th>
                    <th className="px-4 py-3 font-medium">Billing Period</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Amount</th>
                    <th className="px-4 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1EE]">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-sm text-[#6B7A71]">
                        Loading expenses...
                      </td>
                    </tr>
                  ) : filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-sm text-[#6B7A71]">
                        No expenses found. Choose a category tab above to record your first entry.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-[#FAF8F2]/60">
                        <td className="px-4 py-3 text-xs text-[#5B6B62] whitespace-nowrap">
                          {exp.expense_date}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-[#183D32] whitespace-nowrap">
                          {exp.category}
                        </td>
                        <td className="px-4 py-3 text-[#24332B]">{exp.description}</td>
                        <td className="px-4 py-3 text-xs text-[#5B6B62] whitespace-nowrap">
                          {freqLabel(exp.frequency)}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#5B6B62] whitespace-nowrap">
                          {exp.billing_period || '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              exp.payment_status === 'paid'
                                ? 'bg-[#E8EFE9] text-[#315C49]'
                                : 'bg-[#F7F1E5] text-[#8A7348]'
                            }`}
                          >
                            {exp.payment_status === 'paid' ? 'Paid' : 'Pending'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-[#24332B] whitespace-nowrap">
                          {formatINR(exp.amount)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEditingExpense({ ...exp })}
                            className="mr-1 rounded-lg p-1.5 text-[#5B6B62] hover:bg-[#E8EFE9] hover:text-[#315C49] cursor-pointer"
                            title="Edit"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteExpense(exp.id)}
                            className="rounded-lg p-1.5 text-[#5B6B62] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: RAW MATERIALS (Bulk & multi-row purchases + Stock vs Consumed vs Cash Paid) */}
      {activeTab === 'raw_materials' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#DCE4DD] bg-white p-4">
              <p className="text-xs text-[#5B6B62]">Cash Paid for Purchases</p>
              <p className="mt-1 text-xl font-semibold text-[#183D32]">
                {formatINR(summary.totals.rawMaterialCashPaid)}
              </p>
            </div>
            <div className="rounded-xl border border-[#DCE4DD] bg-white p-4">
              <p className="text-xs text-[#5B6B62]">Tracked Raw Materials</p>
              <p className="mt-1 text-xl font-semibold text-[#315C49]">
                {summary.rawMaterials.length} item(s)
              </p>
            </div>
            <div className="rounded-xl border border-[#DCE4DD] bg-[#FAF8F2] p-4">
              <p className="text-xs text-[#5B6B62]">Accounting Rule</p>
              <p className="mt-1 text-xs font-medium text-[#24332B]">
                Bulk purchases update stock & log 1 expense entry (no double-counting when consumed).
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSaveRawPurchases}
            className="space-y-4 rounded-xl border border-[#DCE4DD] bg-white p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#24332B]">
                Record Bulk / Raw Material Purchase
              </h2>
              <button
                type="button"
                onClick={() => setMatRows((prev) => [...prev, { ...emptyMatRow }])}
                className={secondaryBtn}
              >
                <Plus className="h-3.5 w-3.5" /> Add Another Material
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input
                type="text"
                value={matMeta.supplierName}
                onChange={(e) => setMatMeta({ ...matMeta, supplierName: e.target.value })}
                placeholder="Supplier name"
                className={inputCls}
              />
              <input
                type="date"
                value={matMeta.purchaseDate}
                onChange={(e) => setMatMeta({ ...matMeta, purchaseDate: e.target.value })}
                className={inputCls}
              />
              <select
                value={matMeta.frequency}
                onChange={(e) => setMatMeta({ ...matMeta, frequency: e.target.value })}
                className={inputCls}
              >
                {FREQUENCIES.map((f) => (
                  <option key={f.id} value={f.id}>{f.label}</option>
                ))}
              </select>
              <select
                value={matMeta.paymentStatus}
                onChange={(e) => setMatMeta({ ...matMeta, paymentStatus: e.target.value })}
                className={inputCls}
              >
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
              </select>
            </div>

            <div className="space-y-2">
              {matRows.map((row, idx) => {
                const unitCost =
                  Number(row.quantity) > 0 && Number(row.totalAmount) >= 0
                    ? (Number(row.totalAmount) / Number(row.quantity)).toFixed(2)
                    : '0.00';
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-lg border border-[#E5ECE6] bg-[#FAF8F2] p-3 sm:grid-cols-12 sm:items-center"
                  >
                    <input
                      type="text"
                      value={row.materialName}
                      onChange={(e) =>
                        setMatRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, materialName: e.target.value } : r))
                        )
                      }
                      placeholder="e.g. Cocoa powder, Dark chocolate, Butter"
                      className={`${inputCls} sm:col-span-4`}
                    />
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={row.quantity}
                      onChange={(e) =>
                        setMatRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, quantity: e.target.value } : r))
                        )
                      }
                      placeholder="Qty"
                      className={`${inputCls} sm:col-span-2`}
                    />
                    <select
                      value={row.unit}
                      onChange={(e) =>
                        setMatRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, unit: e.target.value } : r))
                        )
                      }
                      className={`${inputCls} sm:col-span-2`}
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.totalAmount}
                      onChange={(e) =>
                        setMatRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, totalAmount: e.target.value } : r))
                        )
                      }
                      placeholder="Total (₹)"
                      className={`${inputCls} sm:col-span-2`}
                    />
                    <div className="flex items-center justify-between sm:col-span-2 sm:justify-end gap-2">
                      <span className="text-[11px] font-semibold text-[#315C49]">
                        ₹{unitCost}/{row.unit}
                      </span>
                      {matRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setMatRows((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={submitting} className={primaryBtn}>
                <Plus className="h-4 w-4" /> Save Raw Material Purchase
              </button>
            </div>
          </form>

          {/* Raw Material Stock Table + Production Consumption */}
          <div className="rounded-xl border border-[#DCE4DD] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#24332B]">
                Raw Material Stock & Consumption
              </h3>
              {summary.rawMaterials.length > 0 && (
                <form onSubmit={handleConsumeMaterial} className="flex flex-wrap items-center gap-2">
                  <select
                    value={consumeState.materialId}
                    onChange={(e) => setConsumeState({ ...consumeState, materialId: e.target.value })}
                    className="rounded-lg border border-[#DCE4DD] px-2.5 py-1.5 text-xs"
                  >
                    <option value="">Select material used...</option>
                    {summary.rawMaterials.map((m) => (
                      <option key={m.material_id} value={m.material_id}>
                        {m.material_name} ({m.available_stock} {m.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={consumeState.quantity}
                    onChange={(e) => setConsumeState({ ...consumeState, quantity: e.target.value })}
                    placeholder="Qty used"
                    className="w-24 rounded-lg border border-[#DCE4DD] px-2.5 py-1.5 text-xs"
                  />
                  <button type="submit" className={secondaryBtn}>
                    Record Usage
                  </button>
                </form>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5ECE6] bg-[#FAF8F2] text-[11px] uppercase text-[#5B6B62]">
                  <tr>
                    <th className="px-4 py-2.5">Material</th>
                    <th className="px-4 py-2.5 text-right">Available Stock</th>
                    <th className="px-4 py-2.5 text-right">Consumed</th>
                    <th className="px-4 py-2.5 text-right">Avg Cost / Unit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1EE]">
                  {summary.rawMaterials.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-xs text-[#6B7A71]">
                        No raw materials recorded yet.
                      </td>
                    </tr>
                  ) : (
                    summary.rawMaterials.map((m) => (
                      <tr key={m.material_id}>
                        <td className="px-4 py-2.5 font-medium text-[#24332B]">{m.material_name}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-[#315C49]">
                          {m.available_stock} {m.unit}
                        </td>
                        <td className="px-4 py-2.5 text-right text-[#5B6B62]">
                          {m.consumed_stock} {m.unit}
                        </td>
                        <td className="px-4 py-2.5 text-right text-[#24332B]">
                          ₹{Number(m.avg_unit_cost).toFixed(2)} / {m.unit}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STAFF & SALARIES */}
      {activeTab === 'staff_salary' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#DCE4DD] bg-white p-4">
              <p className="text-xs text-[#5B6B62]">Active Staff Entries</p>
              <p className="mt-1 text-xl font-semibold text-[#24332B]">{summary.employees.length}</p>
            </div>
            <div className="rounded-xl border border-[#DCE4DD] bg-white p-4">
              <p className="text-xs text-[#5B6B62]">Total Monthly Payroll</p>
              <p className="mt-1 text-xl font-semibold text-[#315C49]">
                {formatINR(totalMonthlyPayroll)}
              </p>
            </div>
            <div className="rounded-xl border border-[#DCE4DD] bg-[#FAF8F2] p-4">
              <p className="text-xs text-[#5B6B62]">Salary Month</p>
              <input
                type="month"
                value={salaryMonth}
                onChange={(e) => setSalaryMonth(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCE4DD] bg-white px-2.5 py-1 text-sm"
              />
            </div>
          </div>

          <form
            onSubmit={handleSaveEmployee}
            className="space-y-3 rounded-xl border border-[#DCE4DD] bg-white p-5"
          >
            <h2 className="text-base font-semibold text-[#24332B]">
              {empForm.employeeId ? 'Edit Staff Member' : 'Add Staff Member'}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <input
                type="text"
                required
                value={empForm.employeeName}
                onChange={(e) => setEmpForm({ ...empForm, employeeName: e.target.value })}
                placeholder="Employee name"
                className={inputCls}
              />
              <input
                type="text"
                required
                value={empForm.jobRole}
                onChange={(e) => setEmpForm({ ...empForm, jobRole: e.target.value })}
                placeholder="Role (e.g. Manager, Cook, Assistant)"
                className={inputCls}
              />
              <input
                type="number"
                min="1"
                value={empForm.employeeCount}
                onChange={(e) => setEmpForm({ ...empForm, employeeCount: e.target.value })}
                placeholder="No. of employees"
                className={inputCls}
              />
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={empForm.salaryPerEmployee}
                onChange={(e) => setEmpForm({ ...empForm, salaryPerEmployee: e.target.value })}
                placeholder="Salary per employee (₹)"
                className={inputCls}
              />
              <select
                value={empForm.salaryFrequency}
                onChange={(e) => setEmpForm({ ...empForm, salaryFrequency: e.target.value })}
                className={inputCls}
              >
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="custom">Custom</option>
              </select>
              <input
                type="date"
                value={empForm.joiningDate}
                onChange={(e) => setEmpForm({ ...empForm, joiningDate: e.target.value })}
                className={inputCls}
              />
              <input
                type="number"
                min="1"
                max="31"
                value={empForm.paymentDay}
                onChange={(e) => setEmpForm({ ...empForm, paymentDay: e.target.value })}
                placeholder="Payment day (1-31)"
                className={inputCls}
              />
              <button type="submit" disabled={submitting} className={primaryBtn}>
                {empForm.employeeId ? 'Update Staff' : 'Add Staff'}
              </button>
            </div>
          </form>

          <div className="overflow-hidden rounded-xl border border-[#DCE4DD] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5ECE6] bg-[#FAF8F2] text-[11px] uppercase text-[#5B6B62]">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3 text-right">Count</th>
                    <th className="px-4 py-3 text-right">Salary / Emp</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Status ({salaryMonth})</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1EE]">
                  {summary.employees.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#6B7A71]">
                        No staff members added yet.
                      </td>
                    </tr>
                  ) : (
                    summary.employees.map((emp) => {
                      const payment = summary.salaryPayments.find(
                        (p) => p.employee_id === emp.employee_id && p.billing_period === salaryMonth
                      );
                      return (
                        <tr key={emp.employee_id}>
                          <td className="px-4 py-3 font-medium text-[#24332B]">
                            {emp.employee_name}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#5B6B62]">{emp.job_role}</td>
                          <td className="px-4 py-3 text-right">{emp.employee_count}</td>
                          <td className="px-4 py-3 text-right">
                            {formatINR(emp.salary_per_employee)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-[#183D32]">
                            {formatINR(emp.total_salary)}
                          </td>
                          <td className="px-4 py-3">
                            {payment ? (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  payment.payment_status === 'paid'
                                    ? 'bg-[#E8EFE9] text-[#315C49]'
                                    : 'bg-[#F7F1E5] text-[#8A7348]'
                                }`}
                              >
                                {payment.payment_status === 'paid' ? 'Paid' : 'Pending'}
                              </span>
                            ) : (
                              <span className="text-xs text-[#8A988F]">Not recorded</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleRecordSalaryPayment(emp, 'paid')}
                              className="mr-1 rounded-md bg-[#E8EFE9] px-2 py-1 text-[11px] font-semibold text-[#315C49] hover:bg-[#DCE7DE] cursor-pointer"
                            >
                              Mark Paid
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRecordSalaryPayment(emp, 'pending')}
                              className="mr-1 rounded-md bg-[#F7F1E5] px-2 py-1 text-[11px] font-semibold text-[#8A7348] hover:opacity-90 cursor-pointer"
                            >
                              Pending
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEmpForm({
                                  employeeId: emp.employee_id,
                                  employeeName: emp.employee_name,
                                  jobRole: emp.job_role,
                                  employeeCount: String(emp.employee_count),
                                  salaryPerEmployee: String(emp.salary_per_employee),
                                  salaryFrequency: emp.salary_frequency,
                                  joiningDate: emp.joining_date,
                                  paymentDay: String(emp.payment_day),
                                })
                              }
                              className="p-1 text-[#5B6B62] hover:text-[#315C49] cursor-pointer"
                              title="Edit"
                            >
                              <Pencil className="h-3.5 w-3.5 inline" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEmployee(emp.employee_id)}
                              className="p-1 text-[#5B6B62] hover:text-rose-700 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: TRAVEL & DAILY */}
      {activeTab === 'travel' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#DCE4DD] bg-white p-4">
              <p className="text-xs text-[#5B6B62]">Today&apos;s Travel Expenses</p>
              <p className="mt-1 text-xl font-semibold text-[#315C49]">
                {formatINR(travelTodayTotal)}
              </p>
            </div>
            <div className="rounded-xl border border-[#DCE4DD] bg-white p-4">
              <p className="text-xs text-[#5B6B62]">This Month&apos;s Travel Expenses</p>
              <p className="mt-1 text-xl font-semibold text-[#183D32]">
                {formatINR(travelMonthTotal)}
              </p>
            </div>
          </div>

          <form
            onSubmit={handleAddTravel}
            className="space-y-3 rounded-xl border border-[#DCE4DD] bg-white p-5"
          >
            <h2 className="text-base font-semibold text-[#24332B]">
              Record Daily Travel / Delivery Expense
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <select
                value={travelForm.purpose}
                onChange={(e) => setTravelForm({ ...travelForm, purpose: e.target.value })}
                className={inputCls}
              >
                <option>Delivery travel</option>
                <option>Fuel / Petrol</option>
                <option>Transportation</option>
                <option>Supplier pickup</option>
                <option>Other business travel</option>
              </select>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={travelForm.amount}
                onChange={(e) => setTravelForm({ ...travelForm, amount: e.target.value })}
                placeholder="Amount (₹)"
                className={inputCls}
              />
              <input
                type="date"
                value={travelForm.expenseDate}
                onChange={(e) => setTravelForm({ ...travelForm, expenseDate: e.target.value })}
                className={inputCls}
              />
              <select
                value={travelForm.paymentStatus}
                onChange={(e) => setTravelForm({ ...travelForm, paymentStatus: e.target.value })}
                className={inputCls}
              >
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
              </select>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={travelForm.description}
                onChange={(e) => setTravelForm({ ...travelForm, description: e.target.value })}
                placeholder="Notes (e.g. Delivered brownie orders across Krishnagiri)"
                className={`${inputCls} flex-1`}
              />
              <button type="submit" disabled={submitting} className={primaryBtn}>
                <Plus className="h-4 w-4" /> Save Travel Expense
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 5: UTILITIES & ELECTRICITY BILLS */}
      {activeTab === 'utilities' && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddUtilityBill}
            className="space-y-3 rounded-xl border border-[#DCE4DD] bg-white p-5"
          >
            <h2 className="text-base font-semibold text-[#24332B]">
              Record Electricity / Utility Bill
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <select
                value={utilForm.utilityType}
                onChange={(e) => setUtilForm({ ...utilForm, utilityType: e.target.value })}
                className={inputCls}
              >
                {UTILITY_TYPES.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={utilForm.amount}
                onChange={(e) => setUtilForm({ ...utilForm, amount: e.target.value })}
                placeholder="Bill amount (₹)"
                className={inputCls}
              />
              <select
                value={utilForm.frequency}
                onChange={(e) => setUtilForm({ ...utilForm, frequency: e.target.value })}
                className={inputCls}
              >
                <option value="monthly">Monthly</option>
                <option value="bi_monthly">Every two months</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
                <option value="custom">Custom period</option>
              </select>
              <input
                type="text"
                value={utilForm.billingPeriod}
                onChange={(e) => setUtilForm({ ...utilForm, billingPeriod: e.target.value })}
                placeholder="Billing period (e.g. Nov–Dec 2026)"
                className={inputCls}
              />
              <input
                type="date"
                value={utilForm.dueDate}
                onChange={(e) => setUtilForm({ ...utilForm, dueDate: e.target.value })}
                className={inputCls}
                title="Due Date"
              />
              <select
                value={utilForm.paymentStatus}
                onChange={(e) => setUtilForm({ ...utilForm, paymentStatus: e.target.value })}
                className={inputCls}
              >
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
              </select>
              <input
                type="text"
                value={utilForm.notes}
                onChange={(e) => setUtilForm({ ...utilForm, notes: e.target.value })}
                placeholder="Bill no. / notes"
                className={inputCls}
              />
              <button type="submit" disabled={submitting} className={primaryBtn}>
                <Plus className="h-4 w-4" /> Record Bill
              </button>
            </div>
          </form>

          <div className="overflow-hidden rounded-xl border border-[#DCE4DD] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5ECE6] bg-[#FAF8F2] text-[11px] uppercase text-[#5B6B62]">
                  <tr>
                    <th className="px-4 py-3">Bill Type</th>
                    <th className="px-4 py-3">Frequency</th>
                    <th className="px-4 py-3">Billing Period</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1EE]">
                  {summary.utilityBills.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#6B7A71]">
                        No utility bills recorded yet.
                      </td>
                    </tr>
                  ) : (
                    summary.utilityBills.map((b) => (
                      <tr key={b.bill_id}>
                        <td className="px-4 py-3 font-medium text-[#24332B]">{b.utility_type}</td>
                        <td className="px-4 py-3 text-xs text-[#5B6B62]">{freqLabel(b.frequency)}</td>
                        <td className="px-4 py-3 text-xs text-[#5B6B62]">
                          {b.billing_period || '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#5B6B62]">{b.due_date || '—'}</td>
                        <td className="px-4 py-3 text-right font-semibold text-[#183D32]">
                          {formatINR(b.amount)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              b.payment_status === 'paid'
                                ? 'bg-[#E8EFE9] text-[#315C49]'
                                : 'bg-[#F7F1E5] text-[#8A7348]'
                            }`}
                          >
                            {b.payment_status === 'paid' ? 'Paid' : 'Pending'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleBillStatus(b)}
                            className="rounded-md bg-[#E8EFE9] px-2.5 py-1 text-[11px] font-semibold text-[#315C49] hover:bg-[#DCE7DE] cursor-pointer"
                          >
                            {b.payment_status === 'paid' ? 'Mark Pending' : 'Mark Paid'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: OTHER BUSINESS EXPENSES */}
      {activeTab === 'other' && (
        <form
          onSubmit={handleAddOtherExpense}
          className="space-y-3 rounded-xl border border-[#DCE4DD] bg-white p-5"
        >
          <h2 className="text-base font-semibold text-[#24332B]">
            Record Other Business Expense
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <select
              value={otherForm.preset}
              onChange={(e) => setOtherForm({ ...otherForm, preset: e.target.value })}
              className={inputCls}
            >
              {OTHER_PRESETS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={otherForm.amount}
              onChange={(e) => setOtherForm({ ...otherForm, amount: e.target.value })}
              placeholder="Amount (₹)"
              className={inputCls}
            />
            <select
              value={otherForm.frequency}
              onChange={(e) => setOtherForm({ ...otherForm, frequency: e.target.value })}
              className={inputCls}
            >
              {FREQUENCIES.map((f) => (
                <option key={f.id} value={f.id}>{f.label}</option>
              ))}
            </select>
            <input
              type="date"
              value={otherForm.expenseDate}
              onChange={(e) => setOtherForm({ ...otherForm, expenseDate: e.target.value })}
              className={inputCls}
            />
            <input
              type="text"
              value={otherForm.billingPeriod}
              onChange={(e) => setOtherForm({ ...otherForm, billingPeriod: e.target.value })}
              placeholder="Billing period (optional)"
              className={inputCls}
            />
            <select
              value={otherForm.paymentStatus}
              onChange={(e) => setOtherForm({ ...otherForm, paymentStatus: e.target.value })}
              className={inputCls}
            >
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
            </select>
            <input
              type="text"
              value={otherForm.description}
              onChange={(e) => setOtherForm({ ...otherForm, description: e.target.value })}
              placeholder="Description / details"
              className={inputCls}
            />
            <button type="submit" disabled={submitting} className={primaryBtn}>
              <Plus className="h-4 w-4" /> Save Expense
            </button>
          </div>
        </form>
      )}

      {/* Edit Expense Modal */}
      {editingExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSaveEditedExpense}
            className="w-full max-w-md space-y-3 rounded-xl border border-[#DCE4DD] bg-white p-5 shadow-lg"
          >
            <h3 className="text-base font-semibold text-[#24332B]">Edit Expense</h3>
            <input
              type="text"
              value={editingExpense.description}
              onChange={(e) =>
                setEditingExpense({ ...editingExpense, description: e.target.value })
              }
              className={inputCls}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min="0"
                step="0.01"
                value={editingExpense.amount}
                onChange={(e) => setEditingExpense({ ...editingExpense, amount: e.target.value })}
                className={inputCls}
              />
              <input
                type="date"
                value={editingExpense.expense_date}
                onChange={(e) =>
                  setEditingExpense({ ...editingExpense, expense_date: e.target.value })
                }
                className={inputCls}
              />
              <select
                value={editingExpense.frequency}
                onChange={(e) =>
                  setEditingExpense({ ...editingExpense, frequency: e.target.value })
                }
                className={inputCls}
              >
                {FREQUENCIES.map((f) => (
                  <option key={f.id} value={f.id}>{f.label}</option>
                ))}
              </select>
              <select
                value={editingExpense.payment_status}
                onChange={(e) =>
                  setEditingExpense({ ...editingExpense, payment_status: e.target.value })
                }
                className={inputCls}
              >
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
              </select>
            </div>
            <input
              type="text"
              value={editingExpense.billing_period || ''}
              onChange={(e) =>
                setEditingExpense({ ...editingExpense, billing_period: e.target.value })
              }
              placeholder="Billing period"
              className={inputCls}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingExpense(null)}
                className={secondaryBtn}
              >
                Cancel
              </button>
              <button type="submit" disabled={submitting} className={primaryBtn}>
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
