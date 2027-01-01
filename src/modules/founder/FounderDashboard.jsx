import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  IndianRupee,
  Landmark,
  LayoutDashboard,
  Lightbulb,
  MapPin,
  Menu,
  Package,
  Pencil,
  Phone,
  Plus,
  Receipt,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  X
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useApp } from '../../store.jsx';
import { apiRequest, getAccessToken } from '../../services/apiClient.js';
import SmartExpenseManagement from './SmartExpenseManagement.jsx';
import {
  DailyOpeningStockSection,
  QuickDailyExpenseSection,
  RecipesAndProductionSection,
} from './DailyOperationsPanel.jsx';
import DailyProfitAnalytics from './DailyProfitAnalytics.jsx';
import { GOVERNMENT_SCHEMES } from '../ai/aiContent.js';
import { getFounderWorkspaceCopy, translateKey, translateWithGoogleAPI } from './founderI18n.js';
import { fetchProactiveInsightsApi, updateInsightStatusApi } from '../ai/aiService.js';
import ComplianceCentre from './ComplianceCentre.jsx';
import { FounderSellerHubSection } from '../network/FounderSellerWorkspace.jsx';
import {
  BUSINESS_DOMAINS,
  LEGAL_STRUCTURES,
  TURNOVER_BANDS,
  getDomainMeta,
} from '../../../shared/complianceEngine.js';

// --- Founder Data Constants & Storage Helpers ---

// Centralized constants, empty initial state, and localStorage helpers for the Udyora Founder Module.
// Built to work for any entrepreneur or small business (retail, handmade, food, services, B2B, digital, etc.).
// NOTE: All data is persisted locally in the browser via localStorage.
// No backend or MySQL database is connected in this module.

export const STORAGE_KEYS = {
  business: 'udyora_founder_business_v3',
  products: 'udyora_founder_products_v3',
  movements: 'udyora_founder_stock_movements_v3',
  sales: 'udyora_founder_sales_v3',
  expenses: 'udyora_founder_expenses_v3',
  customers: 'udyora_founder_customers_v3',
  workspace: 'udyora_founder_workspace_v1'
};

export const COLORS = {
  primary: '#315C49',
  secondary: '#789783',
  softGreen: '#E8EFE9',
  background: '#F7F8F5',
  white: '#FFFFFF',
  text: '#24332B',
  border: '#DCE4DD'
};

export const BUSINESS_CATEGORIES = [
  'Retail & E-Commerce',
  'Food & Beverages',
  'Apparel & Textiles',
  'Beauty & Wellness',
  'Handmade & Crafts',
  'Home & Living',
  'Electronics & Gadgets',
  'Agriculture & Produce',
  'Health & Fitness',
  'Education & Training',
  'Digital Products & Software',
  'Manufacturing & Wholesale',
  'Services & Consulting',
  'Other'
];

export const BUSINESS_STAGES = [
  'Idea / Pre-Launch',
  'Early Stage (0–1 yr)',
  'Growing (1–3 yrs)',
  'Established (3+ yrs)'
];

export const PRODUCT_CATEGORIES = [
  'Apparel & Fashion',
  'Accessories',
  'Home & Living',
  'Beauty & Wellness',
  'Food & Beverage',
  'Handmade & Crafts',
  'Electronics & Gadgets',
  'Stationery & Supplies',
  'Gift Sets',
  'Raw Materials',
  'Digital / Services',
  'Other'
];

export const EXPENSE_CATEGORIES = [
  'Inventory & Raw Materials',
  'Packaging & Supplies',
  'Logistics & Delivery',
  'Marketing & Ads',
  'Rent & Utilities',
  'Staff & Wages',
  'Software & Tools',
  'Equipment & Maintenance',
  'Other'
];

export function generateId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getFounderStorageKey(key, userId) {
  return `${key}_${encodeURIComponent(userId || 'anonymous')}`;
}

export function toLocalISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysAgoISO(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return toLocalISODate(d);
}

export function todayISO() {
  return toLocalISODate(new Date());
}

export function formatCurrency(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function loadFromStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveToStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota / private browsing errors gracefully
  }
}

export function createEmptyData() {
  return {
    business: {
      name: '',
      category: BUSINESS_CATEGORIES[0],
      domain: 'retail_ecommerce',
      subdomain: 'Online D2C Store',
      secondaryDomains: [],
      legalStructure: 'Sole Proprietorship',
      turnoverBand: 'Under ₹12L',
      employeeCount: 0,
      hasPhysicalPremises: false,
      sellsOnline: false,
      interstateSales: false,
      exportsGoodsOrServices: false,
      description: '',
      stage: BUSINESS_STAGES[0],
      productsAndServices: '',
      location: ''
    },
    products: [],
    movements: [],
    sales: [],
    expenses: [],
    customers: []
  };
}

// --- Founder Analytics Engine ---

const ENGLISH_COPY = {
  healthGrowing: 'Growing',
  healthStable: 'Stable',
  healthAttention: 'Needs attention',
  healthNoActivity: 'No activity yet',
  insightLowStock: '{name} is at {quantity} units, at or below its minimum stock level.',
  insightLoss: 'Recorded expenses are higher than sales. Review spending before adding new costs.',
  insightExpenses: 'Expenses rose {percent}% this week compared with the previous week.',
  insightBestSeller: '{name} is your best seller with {quantity} units sold.',
  insightSlowMoving: '{name} has stock but no recorded sales in the last 30 days.',
  insightDeclining: 'Sales of {name} fell from {previous} to {current} units over the last two weeks.',
  insightRepeatCustomer: '{count} customers have purchased more than once.',
  insightGrowth: 'Sales are up {percent}% compared with the previous 30 days.',
  insightCostMissing: 'Add product costs to see product profit and margin comparisons.',
  taskRestock: 'Review stock and restock {name}.',
  taskExpenses: 'Review this week’s expense entries and identify one cost to reduce.',
  taskSales: 'Contact recent customers and share your best-selling product.',
  taskProfile: 'Complete your business profile and registration checklist.',
  salesRecommendation: 'Promote {name}, your best-selling product, to recent customers.',
  costRecommendation: 'Review the largest expense category and compare supplier prices.',
  priorityAction: 'Check low-stock products before accepting new orders.',
  noWarnings: 'No urgent risks are visible in the records entered so far.',
  riskLoss: 'Recorded expenses exceed recorded sales for the selected day.',
  riskLowStock: '{count} product(s) are at or below their minimum stock level.',
  riskExpense: 'Expenses increased compared with the previous day.',
  noProduct: 'No product sales recorded',
  noCustomer: 'No customer-linked transactions recorded'
};

function interpolate(template, values = {}) {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{${key}}`, String(value)),
    template
  );
}

function copyText(copy, key, values) {
  return interpolate(copy?.[key] || ENGLISH_COPY[key] || key, values);
}

function amount(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export function getDateInTimeZone(date = new Date(), timeZone = 'Asia/Kolkata') {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function shiftISODate(date, days) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function getRecordDate(record) {
  if (typeof record.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.date)) {
    return record.date;
  }
  if (record.createdAt) {
    const parsed = new Date(record.createdAt);
    if (!Number.isNaN(parsed.getTime())) return getDateInTimeZone(parsed);
  }
  return '';
}

function sumBy(items, selector) {
  return items.reduce((total, item) => total + amount(selector(item)), 0);
}

function percentChange(current, previous) {
  if (previous === 0) return current > 0 ? null : 0;
  return ((current - previous) / previous) * 100;
}

function statusCounts(orders) {
  const counts = { received: orders.length, accepted: 0, rejected: 0, pending: 0, completed: 0 };
  orders.forEach((order) => {
    const status = String(order.status || '').toLowerCase();
    if (status === 'accepted') counts.accepted += 1;
    else if (status === 'declined' || status === 'rejected') counts.rejected += 1;
    else if (status === 'completed') counts.completed += 1;
    else if (status === 'requested' || status === 'pending') counts.pending += 1;
  });
  return counts;
}

export function getProductPerformance(products = [], sales = [], today = getDateInTimeZone()) {
  return products.map((product) => {
    const matchingSales = sales.filter((sale) => sale.productId === product.id);
    const last7Start = shiftISODate(today, -6);
    const previous7Start = shiftISODate(today, -13);
    const currentUnits = sumBy(
      matchingSales.filter((sale) => sale.date >= last7Start && sale.date <= today),
      (sale) => sale.quantity
    );
    const previousUnits = sumBy(
      matchingSales.filter((sale) => sale.date >= previous7Start && sale.date < last7Start),
      (sale) => sale.quantity
    );
    const quantitySold = sumBy(matchingSales, (sale) => sale.quantity);
    const revenue = sumBy(matchingSales, (sale) => sale.total);
    const hasCost = product.costPrice !== undefined && product.costPrice !== null &&
      product.costPrice !== '' && Number.isFinite(Number(product.costPrice));
    const costPrice = hasCost ? Math.max(0, amount(product.costPrice)) : null;
    const profit = hasCost
      ? sumBy(matchingSales, (sale) => amount(sale.total) - amount(sale.quantity) * costPrice)
      : null;
    const marginPercent = hasCost && amount(product.sellingPrice) > 0
      ? ((amount(product.sellingPrice) - costPrice) / amount(product.sellingPrice)) * 100
      : null;

    return {
      ...product,
      quantitySold,
      revenue,
      profit,
      marginPercent,
      currentUnits,
      previousUnits,
      lastSoldDate: matchingSales.reduce(
        (latest, sale) => (sale.date > latest ? sale.date : latest),
        ''
      )
    };
  });
}

export function analyzeFounderData({
  business = {},
  products = [],
  sales = [],
  expenses = [],
  customers = [],
  workspace = {},
  today = getDateInTimeZone(),
  copy
}) {
  const current30Start = shiftISODate(today, -29);
  const previous30Start = shiftISODate(today, -59);
  const previous30End = shiftISODate(today, -30);
  const current7Start = shiftISODate(today, -6);
  const previous7Start = shiftISODate(today, -13);

  const current30Sales = sales.filter((sale) => sale.date >= current30Start && sale.date <= today);
  const previous30Sales = sales.filter(
    (sale) => sale.date >= previous30Start && sale.date <= previous30End
  );
  const current30Revenue = sumBy(current30Sales, (sale) => sale.total);
  const previous30Revenue = sumBy(previous30Sales, (sale) => sale.total);
  const growthPercent = percentChange(current30Revenue, previous30Revenue);
  const totalSales = sumBy(sales, (sale) => sale.total);
  const totalExpenses = sumBy(expenses, (expense) => expense.amount);
  const netProfit = totalSales - totalExpenses;
  const current7Expenses = sumBy(
    expenses.filter((expense) => expense.date >= current7Start && expense.date <= today),
    (expense) => expense.amount
  );
  const previous7Expenses = sumBy(
    expenses.filter((expense) => expense.date >= previous7Start && expense.date < current7Start),
    (expense) => expense.amount
  );
  const expenseGrowthPercent = percentChange(current7Expenses, previous7Expenses);
  const productPerformance = getProductPerformance(products, sales, today);
  const lowStockProducts = products.filter(
    (product) => amount(product.quantity) <= amount(product.minStockLevel)
  );
  const bestSeller = [...productPerformance]
    .filter((product) => product.quantitySold > 0)
    .sort((left, right) => right.quantitySold - left.quantitySold)[0] || null;
  const slowMovingProducts = productPerformance.filter(
    (product) => amount(product.quantity) > 0 &&
      (!product.lastSoldDate || product.lastSoldDate < shiftISODate(today, -29))
  );
  const decliningProducts = productPerformance.filter(
    (product) => product.previousUnits > 0 && product.currentUnits < product.previousUnits
  );
  const highMarginProducts = productPerformance
    .filter((product) => product.marginPercent !== null)
    .sort((left, right) => right.marginPercent - left.marginPercent);
  const customerPurchases = new Map();
  sales.forEach((sale) => {
    if (sale.customerId) {
      customerPurchases.set(
        sale.customerId,
        (customerPurchases.get(sale.customerId) || 0) + 1
      );
    }
  });
  const repeatCustomers = [...customerPurchases.values()].filter((count) => count > 1).length;
  const orders = workspace.distributorOrders || [];
  const pendingOrders = orders.filter(
    (order) => ['requested', 'pending'].includes(String(order.status || '').toLowerCase())
  );
  const hasActivity = sales.length > 0 || expenses.length > 0;
  const health = !hasActivity
    ? copy?.healthNoActivity || ENGLISH_COPY.healthNoActivity
    : netProfit < 0 || lowStockProducts.length > 0
      ? copy?.healthAttention || ENGLISH_COPY.healthAttention
      : growthPercent !== null && growthPercent > 5
        ? copy?.healthGrowing || ENGLISH_COPY.healthGrowing
        : copy?.healthStable || ENGLISH_COPY.healthStable;

  const insights = [];
  lowStockProducts.slice(0, 3).forEach((product) => {
    insights.push({
      id: `stock-${product.id}`,
      kind: 'warning',
      text: copyText(copy, 'insightLowStock', {
        name: product.name,
        quantity: amount(product.quantity)
      })
    });
  });
  if (netProfit < 0) {
    insights.push({ id: 'loss', kind: 'warning', text: copyText(copy, 'insightLoss') });
  }
  if (current7Expenses > previous7Expenses && current7Expenses > 0) {
    const change = expenseGrowthPercent === null ? null : Math.round(expenseGrowthPercent);
    insights.push({
      id: 'expenses-up',
      kind: 'warning',
      text: change === null
        ? copyText(copy, 'insightExpensesNew')
        : copyText(copy, 'insightExpenses', { percent: change })
    });
  }
  if (bestSeller) {
    insights.push({
      id: 'best-seller',
      kind: 'positive',
      text: copyText(copy, 'insightBestSeller', {
        name: bestSeller.name,
        quantity: bestSeller.quantitySold
      })
    });
  }
  slowMovingProducts.slice(0, 2).forEach((product) => {
    insights.push({
      id: `slow-${product.id}`,
      kind: 'notice',
      text: copyText(copy, 'insightSlowMoving', { name: product.name })
    });
  });
  decliningProducts.slice(0, 2).forEach((product) => {
    insights.push({
      id: `decline-${product.id}`,
      kind: 'warning',
      text: copyText(copy, 'insightDeclining', {
        name: product.name,
        previous: product.previousUnits,
        current: product.currentUnits
      })
    });
  });
  if (repeatCustomers > 0) {
    insights.push({
      id: 'repeat-customers',
      kind: 'positive',
      text: copyText(copy, 'insightRepeatCustomer', { count: repeatCustomers })
    });
  }
  if (growthPercent !== null && growthPercent > 0) {
    insights.push({
      id: 'growth',
      kind: 'positive',
      text: copyText(copy, 'insightGrowth', { percent: Math.round(growthPercent) })
    });
  }
  if (productPerformance.some((product) => product.marginPercent === null)) {
    insights.push({ id: 'missing-cost', kind: 'notice', text: copyText(copy, 'insightCostMissing') });
  }

  const tasks = [];
  if (lowStockProducts.length > 0) {
    tasks.push(copyText(copy, 'taskRestock', { name: lowStockProducts[0].name }));
  }
  if (current7Expenses > previous7Expenses && current7Expenses > 0) {
    tasks.push(copyText(copy, 'taskExpenses'));
  }
  if (bestSeller) {
    tasks.push(copyText(copy, 'taskSales'));
  }
  while (tasks.length < 3) tasks.push(copyText(copy, 'taskProfile'));

  return {
    health,
    growthPercent,
    totalSales,
    totalExpenses,
    netProfit,
    customerCount: customers.length,
    pendingOrders: pendingOrders.length,
    repeatCustomers,
    bestSeller,
    lowStockProducts,
    slowMovingProducts,
    decliningProducts,
    highMarginProducts,
    productPerformance,
    expenseGrowthPercent,
    insights,
    recommendations: {
      tomorrowTasks: tasks.slice(0, 3),
      sales: bestSeller
        ? copyText(copy, 'salesRecommendation', { name: bestSeller.name })
        : copyText(copy, 'noProduct'),
      cost: copyText(copy, 'costRecommendation'),
      priority: lowStockProducts.length
        ? copyText(copy, 'priorityAction')
        : copyText(copy, 'taskProfile')
    },
    orders
  };
}

export function createDailyReport({
  analysis,
  sales = [],
  expenses = [],
  customers = [],
  workspace = {},
  products = [],
  today = getDateInTimeZone(),
  now = new Date(),
  copy
}) {
  const yesterday = shiftISODate(today, -1);
  const todaySales = sales.filter((sale) => sale.date === today);
  const yesterdaySales = sales.filter((sale) => sale.date === yesterday);
  const todayExpenses = expenses.filter((expense) => expense.date === today);
  const yesterdayExpenses = expenses.filter((expense) => expense.date === yesterday);
  const todayRevenue = sumBy(todaySales, (sale) => sale.total);
  const previousRevenue = sumBy(yesterdaySales, (sale) => sale.total);
  const todayExpenseTotal = sumBy(todayExpenses, (expense) => expense.amount);
  const previousExpenseTotal = sumBy(yesterdayExpenses, (expense) => expense.amount);
  const todayProfit = todayRevenue - todayExpenseTotal;
  const todayOrders = (workspace.distributorOrders || []).filter(
    (order) => getRecordDate(order) === today
  );
  const todayCustomerSales = todaySales.filter((sale) => sale.customerId);
  const purchaseCounts = new Map();
  sales.forEach((sale) => {
    if (sale.customerId) {
      purchaseCounts.set(sale.customerId, (purchaseCounts.get(sale.customerId) || 0) + 1);
    }
  });
  const todayCustomers = new Set(todayCustomerSales.map((sale) => sale.customerId));
  const returningCustomers = [...todayCustomers].filter((id) =>
    sales.some((sale) => sale.customerId === id && sale.date < today)
  );
  const newCustomerIds = [...todayCustomers].filter(
    (id) => !sales.some((sale) => sale.customerId === id && sale.date < today)
  );
  const todayProductUnits = getProductPerformance(products, todaySales, today)
    .filter((product) => product.quantitySold > 0)
    .sort((left, right) => right.quantitySold - left.quantitySold);
  const lowStockProducts = products.filter(
    (product) => amount(product.quantity) <= amount(product.minStockLevel)
  );
  const orderCounts = statusCounts(todayOrders);
  const expenseChange = todayExpenseTotal - previousExpenseTotal;
  const salesChange = todayRevenue - previousRevenue;
  const warnings = [];
  if (todayProfit < 0) warnings.push(copyText(copy, 'riskLoss'));
  if (lowStockProducts.length) {
    warnings.push(copyText(copy, 'riskLowStock', { count: lowStockProducts.length }));
  }
  if (expenseChange > 0) warnings.push(copyText(copy, 'riskExpense'));
  if (!warnings.length) warnings.push(copyText(copy, 'noWarnings'));

  const reportAnalysis = analysis || analyzeFounderData({
    products,
    sales,
    expenses,
    customers,
    workspace,
    today,
    copy
  });
  const margins = getProductPerformance(products, sales, today)
    .filter((product) => product.marginPercent !== null)
    .sort((left, right) => right.marginPercent - left.marginPercent)
    .slice(0, 5);
  const highMarginProducts = margins.map((product) => ({
    id: product.id,
    name: product.name,
    marginPercent: product.marginPercent
  }));

  return {
    id: `daily-${today}`,
    date: today,
    generatedAt: now.toISOString(),
    financial: {
      sales: todayRevenue,
      expenses: todayExpenseTotal,
      netProfit: todayProfit,
      transactionCount: todaySales.length + todayExpenses.length,
      previousDay: {
        sales: previousRevenue,
        expenses: previousExpenseTotal,
        netProfit: previousRevenue - previousExpenseTotal
      },
      salesChange,
      expenseChange
    },
    products: {
      bestSelling: todayProductUnits[0]?.name || copyText(copy, 'noProduct'),
      lowestSelling: todayProductUnits.length
        ? [...todayProductUnits].sort((left, right) => left.quantitySold - right.quantitySold)[0].name
        : copyText(copy, 'noProduct'),
      highMargin: highMarginProducts,
      lowStock: lowStockProducts.map((product) => ({
        id: product.id,
        name: product.name,
        quantity: amount(product.quantity),
        minimum: amount(product.minStockLevel)
      })),
      restock: lowStockProducts.map((product) => product.name)
    },
    orders: orderCounts,
    customers: {
      newCustomers: newCustomerIds.length,
      repeatCustomers: returningCustomers.length,
      transactionCount: todayCustomerSales.length,
      knownCustomers: customers.length,
      trend: reportAnalysis.repeatCustomers > 0
        ? copyText(copy, 'insightRepeatCustomer', { count: reportAnalysis.repeatCustomers })
        : copyText(copy, 'noCustomer')
    },
    performance: {
      health: reportAnalysis.health,
      salesGrowth: percentChange(todayRevenue, previousRevenue),
      expenseTrend: expenseChange,
      profitable: todayProfit >= 0,
      businessGrowth: reportAnalysis.growthPercent
    },
    recommendations: {
      tomorrowTasks: reportAnalysis.recommendations.tomorrowTasks,
      sales: reportAnalysis.recommendations.sales,
      cost: reportAnalysis.recommendations.cost,
      priority: reportAnalysis.recommendations.priority,
      warnings
    }
  };
}

export function upsertDailyReport(reports = [], report) {
  const existing = reports.find((item) => item.date === report.date);
  if (existing) return reports;
  return [report, ...reports].sort((left, right) => right.date.localeCompare(left.date));
}

// --- Founder Context Provider ---

const FounderContext = createContext(null);

function mapSaleRowFromApi(row) {
  const qty = Number(row.quantity) || 1;
  const total = Number(row.amount ?? row.total) || 0;
  const unitPrice = Number(row.selling_price ?? row.sellingPrice) || (qty > 0 ? total / qty : 0);
  return {
    id: row.id,
    businessId: row.business_id || null,
    founderId: row.user_id || null,
    productId: row.product_id || row.productId || null,
    productName: row.product_name || row.productName || 'Product',
    quantity: qty,
    sellingPrice: unitPrice,
    total,
    date: row.sale_date || row.date || todayISO(),
    saleType: ['distributor', 'other'].includes(row.sale_type) ? row.sale_type : 'direct',
    unitCost: row.unit_cost !== undefined && row.unit_cost !== null ? Number(row.unit_cost) : null,
    totalCost: row.total_cost !== undefined && row.total_cost !== null ? Number(row.total_cost) : null,
    customerId: null,
    customerName: row.customer_name || row.customerName || 'Walk-in Customer',
    customerMobile: row.customer_mobile || row.customerMobile || '',
  };
}

export function FounderProvider({ children }) {
  const {
    currentUser,
    activeBusiness,
    activeBusinessLoading,
    refreshActiveBusiness,
    updateActiveBusiness,
    checkStockAlerts,
  } = useApp();
  const userId = currentUser?.id || 'anonymous';
  const emptyState = useMemo(() => createEmptyData(), []);
  const { language, setLanguage } = useLanguage();

  // Business state comes STRICTLY from the founder's confirmed active business in Supabase
  const business = useMemo(() => {
    if (!activeBusiness) {
      return {
        ...emptyState.business,
        businessId: null,
        name: '',
        category: '',
        description: '',
        targetMarket: '',
        businessModel: '',
        estimatedInvestment: 0,
        confirmationStatus: 'unconfirmed',
        isActive: false,
        stage: '',
        location: [currentUser?.city, currentUser?.state].filter(Boolean).join(', '),
      };
    }
    const resolvedDomain = getDomainMeta(activeBusiness.category || '');
    return {
      ...emptyState.business,
      businessId: activeBusiness.business_id,
      founderId: activeBusiness.founder_id,
      name: activeBusiness.business_name || '',
      category: activeBusiness.category || resolvedDomain.label || '',
      domain: resolvedDomain.id,
      subdomain: resolvedDomain.subdomains[0] || '',
      description: activeBusiness.description || '',
      targetMarket: activeBusiness.target_market || '',
      businessModel: activeBusiness.business_model || '',
      estimatedInvestment: Number(activeBusiness.estimated_investment) || 0,
      confirmationStatus: activeBusiness.confirmation_status || 'confirmed',
      isActive: Boolean(activeBusiness.is_active),
      confirmedAt: activeBusiness.confirmed_at || null,
      stage: currentUser?.details?.businessStage || 'Confirmed',
      productsAndServices: currentUser?.details?.productsAndServices || '',
      location:
        currentUser?.details?.businessLocation ||
        [currentUser?.city, currentUser?.state].filter(Boolean).join(', '),
    };
  }, [activeBusiness, currentUser, emptyState]);

  const [products, setProducts] = useState(() =>
    loadFromStorage(getFounderStorageKey(STORAGE_KEYS.products, userId), emptyState.products)
  );
  const [movements, setMovements] = useState(() =>
    loadFromStorage(getFounderStorageKey(STORAGE_KEYS.movements, userId), emptyState.movements)
  );
  // Sales are ALWAYS fetched from Supabase scoped to activeBusiness.business_id
  const [sales, setSales] = useState([]);
  const [salesLoading, setSalesLoading] = useState(false);
  // Expenses are ALWAYS fetched from Supabase scoped to activeBusiness.business_id
  const [expenses, setExpenses] = useState([]);
  const [customers, setCustomers] = useState(() =>
    loadFromStorage(getFounderStorageKey(STORAGE_KEYS.customers, userId), emptyState.customers)
  );
  const [workspace, setWorkspace] = useState(() =>
    loadFromStorage(getFounderStorageKey(STORAGE_KEYS.workspace, userId), {
      complianceChecks: {},
      loanApplications: [],
      mentorBookings: [],
      distributorOrders: []
    })
  );
  const [notice, setNotice] = useState(null);
  const noticeTimerRef = useRef(null);

  useEffect(() => saveToStorage(getFounderStorageKey(STORAGE_KEYS.products, userId), products), [products, userId]);
  useEffect(() => saveToStorage(getFounderStorageKey(STORAGE_KEYS.movements, userId), movements), [movements, userId]);
  useEffect(() => saveToStorage(getFounderStorageKey(STORAGE_KEYS.customers, userId), customers), [customers, userId]);
  useEffect(() => saveToStorage(getFounderStorageKey(STORAGE_KEYS.workspace, userId), workspace), [workspace, userId]);

  const refreshSales = useCallback(async () => {
    if (!getAccessToken() || !activeBusiness?.business_id) {
      setSales([]);
      setSalesLoading(false);
      return [];
    }
    setSalesLoading(true);
    try {
      const res = await apiRequest('/founder/sales');
      const rows = Array.isArray(res?.sales) ? res.sales.map(mapSaleRowFromApi) : [];
      setSales(rows);
      return rows;
    } catch {
      setSales([]);
      return [];
    } finally {
      setSalesLoading(false);
    }
  }, [activeBusiness?.business_id]);

  // Ensure active business & its sales stay fresh from Supabase on mount and whenever active business changes
  useEffect(() => {
    if (!getAccessToken()) {
      setSales([]);
      return;
    }
    refreshActiveBusiness();
  }, [userId]);

  const refreshExpenses = useCallback(async () => {
    if (!getAccessToken() || !activeBusiness?.business_id) {
      setExpenses([]);
      return [];
    }
    try {
      const res = await apiRequest('/expenses');
      const rows = Array.isArray(res?.expenses)
        ? res.expenses.map((e) => ({
            ...e,
            id: e.id || e.expense_id,
            date: e.expense_date || e.date || todayISO(),
            amount: Number(e.amount) || 0,
            category: e.category || 'Other Expenses',
          }))
        : [];
      setExpenses(rows);
      return rows;
    } catch {
      setExpenses([]);
      return [];
    }
  }, [activeBusiness?.business_id]);

  const refreshProducts = useCallback(async () => {
    if (!getAccessToken()) return [];
    try {
      const res = await apiRequest('/founder/inventory');
      if (Array.isArray(res?.items) && res.items.length > 0) {
        const mapped = res.items.map((item) => ({
          id: item.id,
          name: item.product_name,
          category: item.category || 'Other',
          sellingPrice: Number(item.price) || 0,
          costPrice:
            item.production_unit_cost !== null && item.production_unit_cost !== undefined
              ? Number(item.production_unit_cost)
              : item.cost_price !== null && item.cost_price !== undefined
              ? Number(item.cost_price)
              : null,
          quantity: Number(item.quantity) || 0,
          minStockLevel: Number(item.low_stock_threshold ?? 5),
        }));
        setProducts(mapped);
        return mapped;
      }
      return [];
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    refreshSales();
    refreshExpenses();
    refreshProducts();
  }, [refreshSales, refreshExpenses, refreshProducts]);

  const t = useCallback(
    (key, fallback = '') => translateKey(language, key, fallback),
    [language]
  );

  const translateDynamic = useCallback(
    (text) => translateWithGoogleAPI(text, language),
    [language]
  );

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const showNotice = useCallback((message, type = 'success') => {
    setNotice({ message, type });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3200);
  }, []);

  const updateWorkspace = useCallback((updates) => {
    setWorkspace((prev) => ({ ...prev, ...updates }));
  }, []);

  const updateBusiness = useCallback(
    async (nextProfile) => {
      if (!activeBusiness?.business_id) {
        showNotice('No business confirmed yet. Confirm your business in AI Guidance first.', 'error');
        return;
      }
      const domMeta = getDomainMeta(nextProfile.domain || nextProfile.category);
      const result = await updateActiveBusiness(activeBusiness.business_id, {
        businessName: nextProfile.name,
        category: nextProfile.category || domMeta.label,
        description: nextProfile.description,
        targetMarket: nextProfile.targetMarket,
        businessModel: nextProfile.businessModel,
      });
      if (!result.ok) {
        showNotice(result.error, 'error');
        return;
      }
      showNotice('Business profile saved to Supabase.');
    },
    [activeBusiness?.business_id, updateActiveBusiness, showNotice]
  );

  // INVENTORY CRUD (syncs to Supabase /api/founder/inventory when authenticated)
  const addProduct = useCallback(
    async (productInput) => {
      const qty = Math.max(0, Number(productInput.quantity) || 0);
      const costPrice = String(productInput.costPrice ?? '').trim() === ''
        ? null
        : Math.max(0, Number(productInput.costPrice) || 0);

      let newId = generateId('prod');
      if (getAccessToken()) {
        try {
          const res = await apiRequest('/founder/inventory', {
            method: 'POST',
            body: JSON.stringify({
              productName: productInput.name.trim(),
              category: productInput.category.trim(),
              quantity: qty,
              price: Number(productInput.sellingPrice) || 0,
              costPrice,
              lowStockThreshold: Math.max(0, Number(productInput.minStockLevel) || 5),
            }),
          });
          if (res?.item?.id) newId = res.item.id;
        } catch (err) {
          showNotice(err?.message || 'Unable to sync product to Supabase.', 'error');
        }
      }

      const newProduct = {
        id: newId,
        name: productInput.name.trim(),
        category: productInput.category.trim(),
        sellingPrice: Number(productInput.sellingPrice) || 0,
        costPrice,
        quantity: qty,
        minStockLevel: Math.max(0, Number(productInput.minStockLevel) || 5)
      };

      setProducts((prev) => [newProduct, ...prev]);

      if (qty > 0) {
        setMovements((prev) => [
          {
            id: generateId('mov'),
            productId: newProduct.id,
            productName: newProduct.name,
            type: 'added',
            quantity: qty,
            date: todayISO(),
            note: 'Opening stock on product creation'
          },
          ...prev
        ]);
      }

      showNotice(`Added "${newProduct.name}" to inventory.`);
      checkStockAlerts?.({
        productId: newProduct.id,
        productName: newProduct.name,
        currentStock: qty,
      });
      return newProduct;
    },
    [showNotice, checkStockAlerts]
  );

  const updateProduct = useCallback(
    async (productId, updates) => {
      const existing = products.find((p) => p.id === productId);
      if (!existing) return;

      const trimmedName = updates.name.trim();
      const nextQty = Math.max(0, Number(updates.quantity) || 0);
      const diff = nextQty - existing.quantity;
      const costPrice = String(updates.costPrice ?? '').trim() === ''
        ? null
        : Math.max(0, Number(updates.costPrice) || 0);
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(productId));

      if (getAccessToken() && isUuid) {
        try {
          await apiRequest(`/founder/inventory/${productId}`, {
            method: 'PUT',
            body: JSON.stringify({
              productName: trimmedName,
              category: updates.category.trim(),
              quantity: nextQty,
              price: Number(updates.sellingPrice) || 0,
              costPrice,
              lowStockThreshold: Math.max(0, Number(updates.minStockLevel) || 5),
            }),
          });
        } catch (err) {
          showNotice(err?.message || 'Unable to update product in Supabase.', 'error');
        }
      }

      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId
            ? {
                ...p,
                name: trimmedName,
                category: updates.category.trim(),
                sellingPrice: Number(updates.sellingPrice) || 0,
                costPrice,
                quantity: nextQty,
                minStockLevel: Math.max(0, Number(updates.minStockLevel) || 5)
              }
            : p
        )
      );

      if (diff !== 0) {
        setMovements((movPrev) => [
          {
            id: generateId('mov'),
            productId,
            productName: trimmedName,
            type: 'adjusted',
            quantity: diff,
            date: todayISO(),
            note: 'Manual stock edit from Inventory'
          },
          ...movPrev
        ]);
      }

      showNotice('Product updated.');
      checkStockAlerts?.({
        productId,
        productName: trimmedName,
        currentStock: nextQty,
      });
    },
    [products, showNotice, checkStockAlerts]
  );

  const deleteProduct = useCallback(
    async (productId) => {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(productId));
      if (getAccessToken() && isUuid) {
        try {
          await apiRequest(`/founder/inventory/${productId}`, { method: 'DELETE' });
        } catch (err) {
          showNotice(err?.message || 'Unable to delete product from Supabase.', 'error');
          return;
        }
      }
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      showNotice('Product deleted from inventory.');
    },
    [showNotice]
  );

  // STOCK MOVEMENT (automatically updates product quantity & syncs with Supabase)
  const recordStockMovement = useCallback(
    async ({ productId, type, quantity, date, note }) => {
      const target = products.find((p) => p.id === productId);
      if (!target) return { ok: false, error: 'Selected product was not found.' };

      const rawQty = Number(quantity);
      if (!Number.isFinite(rawQty) || !Number.isInteger(rawQty) || rawQty === 0) {
        return { ok: false, error: 'Enter a non-zero whole-number quantity.' };
      }

      let delta = 0;
      let storedQty = rawQty;
      if (type === 'added') {
        if (rawQty < 0) return { ok: false, error: 'Added quantity must be positive.' };
        delta = rawQty;
        storedQty = rawQty;
      } else if (type === 'sold') {
        if (rawQty < 0) return { ok: false, error: 'Sold quantity must be positive.' };
        if (target.quantity - rawQty < 0) {
          return { ok: false, error: `Only ${target.quantity} units available in stock.` };
        }
        delta = -rawQty;
        storedQty = rawQty;
      } else {
        if (target.quantity + rawQty < 0) {
          return { ok: false, error: `Adjustment would reduce stock below zero (${target.quantity} available).` };
        }
        delta = rawQty;
        storedQty = rawQty;
      }

      const nextQty = target.quantity + delta;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(productId));
      if (getAccessToken() && isUuid) {
        try {
          await apiRequest(`/founder/inventory/${productId}`, {
            method: 'PUT',
            body: JSON.stringify({ quantity: nextQty }),
          });
          await apiRequest('/daily/stock/movement', {
            method: 'POST',
            body: JSON.stringify({
              productId,
              movementType: type === 'sold' ? 'outflow' : type,
              quantity: Math.abs(rawQty) * (type === 'adjusted' && rawQty < 0 ? -1 : 1),
              date: date || todayISO(),
              note: (note || '').trim() || `Manual stock ${type}`,
            }),
          }).catch(() => {});
        } catch (err) {
          return { ok: false, error: err?.message || 'Unable to sync stock movement.' };
        }
      }

      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, quantity: nextQty } : p))
      );

      setMovements((prev) => [
        {
          id: generateId('mov'),
          productId: target.id,
          productName: target.name,
          type,
          quantity: storedQty,
          date: date || todayISO(),
          note: (note || '').trim() || `Manual stock ${type}`
        },
        ...prev
      ]);

      showNotice(`Stock movement recorded for "${target.name}".`);
      checkStockAlerts?.({
        productId: target.id,
        productName: target.name,
        currentStock: nextQty,
      });
      return { ok: true };
    },
    [products, showNotice, checkStockAlerts]
  );

  // SALES (persisted in Supabase strictly linked to activeBusiness.business_id and authenticated founder_id)
  const addSale = useCallback(
    async (saleInput) => {
      if (!activeBusiness?.business_id) {
        return {
          ok: false,
          error: 'No business confirmed yet. Please confirm a business in AI Guidance before recording sales.',
        };
      }

      const product = products.find((p) => p.id === saleInput.productId);
      if (!product) return { ok: false, error: 'Please select a valid product.' };

      const qty = Number(saleInput.quantity);
      if (!Number.isFinite(qty) || !Number.isInteger(qty) || qty <= 0) {
        return { ok: false, error: 'Quantity must be a whole number greater than zero.' };
      }
      if (qty > product.quantity) {
        return { ok: false, error: `Insufficient stock: only ${product.quantity} units available.` };
      }

      const price = Number(saleInput.sellingPrice);
      if (!Number.isFinite(price) || price <= 0) {
        return { ok: false, error: 'Selling price must be greater than zero.' };
      }

      const trimmedName = (saleInput.customerName || '').trim();
      const trimmedMobile = (saleInput.customerMobile || '').trim();

      const remainingStock = Math.max(0, product.quantity - qty);
      let savedSaleRow = null;
      try {
        const res = await apiRequest('/founder/sales', {
          method: 'POST',
          body: JSON.stringify({
            productId: product.id,
            productName: product.name,
            quantity: qty,
            sellingPrice: price,
            amount: qty * price,
            remainingStock,
            saleDate: saleInput.date || todayISO(),
            saleType: ['distributor', 'other'].includes(saleInput.saleType) ? saleInput.saleType : 'direct',
            customerName: trimmedName || 'Walk-in Customer',
            customerMobile: trimmedMobile,
          }),
        });
        savedSaleRow = mapSaleRowFromApi(res.sale);
      } catch (err) {
        return { ok: false, error: err?.message || 'Unable to save sale to Supabase.' };
      }

      if (trimmedName || trimmedMobile) {
        const existingCustomer = customers.find(
          (c) =>
            (trimmedMobile && c.mobile && c.mobile.replace(/\D/g, '') === trimmedMobile.replace(/\D/g, '')) ||
            (trimmedName && c.name.toLowerCase() === trimmedName.toLowerCase())
        );

        if (!existingCustomer) {
          const newCust = {
            id: generateId('cust'),
            name: trimmedName || `Customer (${trimmedMobile})`,
            mobile: trimmedMobile || '—'
          };
          setCustomers((prev) => [newCust, ...prev]);
        }
      }

      setSales((prev) => [savedSaleRow, ...prev]);

      // Automatically deduct inventory
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, quantity: Math.max(0, p.quantity - qty) } : p))
      );

      // Automatically log stock movement
      setMovements((prev) => [
        {
          id: generateId('mov'),
          productId: product.id,
          productName: product.name,
          type: 'sold',
          quantity: qty,
          date: savedSaleRow.date,
          note: `${savedSaleRow.saleType === 'distributor' ? 'Distributor order' : 'Direct sale'}${trimmedName ? ` – ${trimmedName}` : ''}`
        },
        ...prev
      ]);

      showNotice(`Sale recorded for "${activeBusiness.business_name}" & ${qty} unit(s) deducted.`);
      checkStockAlerts?.({
        productId: product.id,
        productName: product.name,
        currentStock: remainingStock,
      });
      return { ok: true, sale: savedSaleRow };
    },
    [activeBusiness, products, customers, showNotice, checkStockAlerts]
  );

  const deleteSale = useCallback(
    async (saleId) => {
      const target = sales.find((s) => s.id === saleId);
      if (!target) return;

      try {
        await apiRequest(`/founder/sales/${saleId}`, { method: 'DELETE' });
      } catch (err) {
        showNotice(err?.message || 'Unable to delete sale from Supabase.', 'error');
        return;
      }

      setSales((prev) => prev.filter((s) => s.id !== saleId));

      // Restore stock if the product still exists
      const prod = products.find((p) => p.id === target.productId);
      if (prod) {
        const restoredQty = prod.quantity + target.quantity;
        setProducts((prev) =>
          prev.map((p) =>
            p.id === target.productId ? { ...p, quantity: restoredQty } : p
          )
        );
        setMovements((prev) => [
          {
            id: generateId('mov'),
            productId: target.productId,
            productName: target.productName,
            type: 'adjusted',
            quantity: target.quantity,
            date: todayISO(),
            note: `Stock restored after deleting sale (${target.date})`
          },
          ...prev
        ]);
        checkStockAlerts?.({
          productId: prod.id,
          productName: prod.name,
          currentStock: restoredQty,
        });
      }

      showNotice('Sale removed and stock restored.');
    },
    [sales, products, showNotice, checkStockAlerts]
  );

  // EXPENSES CRUD
  const addExpense = useCallback(
    (expenseInput) => {
      const newExpense = {
        id: generateId('exp'),
        category: expenseInput.category,
        amount: Number(expenseInput.amount) || 0,
        description: expenseInput.description.trim(),
        date: expenseInput.date || todayISO()
      };
      setExpenses((prev) => [newExpense, ...prev]);
      showNotice('Expense recorded.');
    },
    [showNotice]
  );

  const updateExpense = useCallback(
    (expenseId, updates) => {
      setExpenses((prev) =>
        prev.map((e) =>
          e.id === expenseId
            ? {
                ...e,
                category: updates.category,
                amount: Number(updates.amount) || 0,
                description: updates.description.trim(),
                date: updates.date
              }
            : e
        )
      );
      showNotice('Expense updated.');
    },
    [showNotice]
  );

  const deleteExpense = useCallback(
    (expenseId) => {
      setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
      showNotice('Expense deleted.');
    },
    [showNotice]
  );

  // CUSTOMERS CRUD
  const addCustomer = useCallback(
    ({ name, mobile }) => {
      const newCustomer = {
        id: generateId('cust'),
        name: name.trim(),
        mobile: mobile.trim()
      };
      setCustomers((prev) => [newCustomer, ...prev]);
      showNotice(`Customer "${newCustomer.name}" added.`);
      return newCustomer;
    },
    [showNotice]
  );

  const updateCustomer = useCallback(
    (customerId, { name, mobile }) => {
      setCustomers((prev) =>
        prev.map((c) => (c.id === customerId ? { ...c, name: name.trim(), mobile: mobile.trim() } : c))
      );
      setSales((prev) =>
        prev.map((s) =>
          s.customerId === customerId ? { ...s, customerName: name.trim(), customerMobile: mobile.trim() } : s
        )
      );
      showNotice('Customer details updated.');
    },
    [showNotice]
  );

  const deleteCustomer = useCallback(
    (customerId) => {
      setCustomers((prev) => prev.filter((c) => c.id !== customerId));
      showNotice('Customer record removed.');
    },
    [showNotice]
  );

  const clearAllData = useCallback(() => {
    const fresh = createEmptyData();
    setProducts(fresh.products);
    setMovements(fresh.movements);
    setExpenses(fresh.expenses);
    setCustomers(fresh.customers);
    setWorkspace({
      complianceChecks: {},
      loanApplications: [],
      mentorBookings: [],
      distributorOrders: []
    });
    showNotice('Local inventory/expense workspace cleared. Confirmed business & sales remain saved in Supabase.');
  }, [showNotice]);

  // Derived metrics computed automatically
  const summary = useMemo(() => {
    const totalSales = sales.reduce((sum, s) => sum + (Number(s.total) || 0), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const netProfit = totalSales - totalExpenses;
    const stockValue = products.reduce(
      (sum, p) => sum + (Number(p.sellingPrice) || 0) * (Number(p.quantity) || 0),
      0
    );
    const lowStockProducts = products.filter((p) => p.quantity <= p.minStockLevel);
    const directSalesTotal = sales
      .filter((s) => s.saleType === 'direct')
      .reduce((sum, s) => sum + (Number(s.total) || 0), 0);
    const distributorSalesTotal = sales
      .filter((s) => s.saleType === 'distributor')
      .reduce((sum, s) => sum + (Number(s.total) || 0), 0);

    return {
      totalSales,
      totalExpenses,
      netProfit,
      stockValue,
      lowStockProducts,
      directSalesTotal,
      distributorSalesTotal
    };
  }, [sales, expenses, products]);

  const analysis = useMemo(
    () =>
      analyzeFounderData({
        business,
        products,
        sales,
        expenses,
        customers,
        workspace,
        copy: getFounderWorkspaceCopy(language)
      }),
    [business, products, sales, expenses, customers, workspace, language]
  );

  const value = {
    founderProfile: currentUser,
    activeBusiness,
    activeBusinessLoading,
    refreshActiveBusiness,
    salesLoading,
    refreshSales,
    refreshExpenses,
    refreshProducts,
    business,
    products,
    movements,
    sales,
    expenses,
    customers,
    workspace,
    updateWorkspace,
    summary,
    analysis,
    notice,
    showNotice,
    dismissNotice: () => setNotice(null),
    updateBusiness,
    addProduct,
    updateProduct,
    deleteProduct,
    recordStockMovement,
    addSale,
    deleteSale,
    addExpense,
    updateExpense,
    deleteExpense,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    clearAllData,
    language,
    setLanguage,
    t,
    translateDynamic
  };

  return <FounderContext.Provider value={value}>{children}</FounderContext.Provider>;
}

export function useFounder() {
  const ctx = useContext(FounderContext);
  if (!ctx) {
    throw new Error('useFounder must be used inside <FounderProvider>.');
  }
  return ctx;
}

// --- Shared Founder UI Primitives ---

export function PageHeader({ title, subtitle, badge, action }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[#24332B]">{title}</h1>
          {badge && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#E8EFE9] text-[#315C49] border border-[#DCE4DD]">
              {badge}
            </span>
          )}
        </div>
        {subtitle && <p className="text-sm text-[#5B6B62] mt-1">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function StatCard({ label, value, helper, icon: Icon, tone = 'default' }) {
  const iconBg =
    tone === 'alert'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : tone === 'negative'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : 'bg-[#E8EFE9] text-[#315C49] border-[#DCE4DD]';

  const valueColor =
    tone === 'negative' ? 'text-rose-700' : 'text-[#24332B]';

  return (
    <div className="bg-white border border-[#DCE4DD] rounded-xl p-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-[#5B6B62]">{label}</p>
        <p className={`text-2xl font-semibold tracking-tight mt-1.5 truncate ${valueColor}`}>{value}</p>
        {helper && <p className="text-xs text-[#6B7A71] mt-1">{helper}</p>}
      </div>
      {Icon && (
        <div className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${iconBg}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}

export function StatusBadge({ variant = 'neutral', children }) {
  const styles = {
    primary: 'bg-[#E8EFE9] text-[#315C49] border-[#C9D8CC]',
    secondary: 'bg-[#F0F4F1] text-[#4C6A58] border-[#DCE4DD]',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-rose-50 text-rose-700 border-rose-200',
    neutral: 'bg-[#F7F8F5] text-[#4C5C53] border-[#DCE4DD]'
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap ${
        styles[variant] || styles.neutral
      }`}
    >
      {children}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="bg-white border border-dashed border-[#C9D8CC] rounded-xl px-6 py-12 text-center">
      {Icon && (
        <div className="w-11 h-11 rounded-full bg-[#E8EFE9] text-[#315C49] flex items-center justify-center mx-auto mb-3">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-[#24332B]">{title}</h3>
      {description && <p className="text-sm text-[#5B6B62] mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({ open, title, subtitle, onClose, children, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24332B]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={`bg-white border border-[#DCE4DD] rounded-2xl w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden shadow-xl`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E5ECE6]">
          <div>
            <h2 className="text-lg font-semibold text-[#24332B]">{title}</h2>
            {subtitle && <p className="text-xs text-[#5B6B62] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5B6B62] hover:bg-[#E8EFE9] hover:text-[#24332B] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function FormField({ label, error, required, hint, children }) {
  return (
    <div>
      <label className="block text-xs font-medium text-[#24332B] mb-1.5">
        {label}
        {required && <span className="text-rose-600 ml-0.5">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-[#6B7A71] mt-1">{hint}</p>}
      {error && <p className="text-xs text-rose-600 mt-1">{error}</p>}
    </div>
  );
}

export const inputClass =
  'w-full px-3 py-2 text-sm bg-white border border-[#CBD6CE] rounded-lg text-[#24332B] placeholder:text-[#8A988F] focus:outline-none focus:border-[#315C49] focus:ring-2 focus:ring-[#315C49]/15 transition-colors';

export const primaryBtnClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#315C49] text-white hover:bg-[#264939] disabled:opacity-50 transition-colors cursor-pointer';

export const secondaryBtnClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-white border border-[#CBD6CE] text-[#24332B] hover:bg-[#E8EFE9] transition-colors cursor-pointer';

// --- Overview & Business Profile ---

export function FounderOverview() {
  const { business, activeBusiness, activeBusinessLoading, summary, sales, expenses, t } = useFounder();
  const { t: ti } = useTranslation();
  const { currentUser, notifications } = useApp();
  const navigate = useNavigate();
  const [insights, setInsights] = useState([]);
  const [insightsLoading, setInsightsLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (!currentUser?.id) return undefined;
    setInsightsLoading(true);
    fetchProactiveInsightsApi()
      .then((res) => {
        if (active && Array.isArray(res?.insights)) {
          setInsights(res.insights.slice(0, 4));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setInsightsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser?.id, activeBusiness?.business_id, sales.length, expenses.length]);

  async function handleInsightStatus(insightKey, status) {
    setInsights((prev) => prev.filter((item) => item.key !== insightKey));
    try {
      await updateInsightStatusApi(insightKey, status, activeBusiness?.business_id || null);
    } catch {
      // Non-blocking UI feedback
    }
  }

  const profileFields = [
    business.name,
    business.category,
    business.description,
    business.targetMarket,
    business.businessModel,
    business.location,
  ];
  const completedCount = activeBusiness
    ? profileFields.filter((v) => String(v || '').trim().length > 0).length
    : 0;
  const profileProgress = activeBusiness
    ? Math.round((completedCount / profileFields.length) * 100)
    : 0;
  const recentNotifications = (notifications || []).slice(0, 4);

  const hubShortcuts = [
    {
      to: '/ai-guidance',
      title: ti('founderHub.aiTitle'),
      desc: ti('founderHub.aiDesc'),
      icon: Sparkles,
    },
    {
      to: '/mentor/discover',
      title: ti('founderHub.mentorTitle'),
      desc: ti('founderHub.mentorDesc'),
      icon: Users,
    },
    {
      to: '/distributor/discover',
      title: ti('founderHub.distributorTitle'),
      desc: ti('founderHub.distributorDesc'),
      icon: Truck,
    },
  ];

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
    { label: t('overview.qBiz'), to: '/founder/business', icon: Building2, desc: t('overview.qBizDesc') }
  ];

  return (
    <div>
      <PageHeader
        title={
          currentUser?.fullName
            ? `${t('overview.welcomeBack')}, ${currentUser.fullName}`
            : business.name
            ? `${t('overview.welcomeBack')}, ${business.name}`
            : t('overview.welcome')
        }
        subtitle={
          business.name
            ? `${business.name}${business.stage ? ` • ${business.stage}` : ''} — ${t('overview.subtitle')}`
            : t('overview.subtitle')
        }
        action={
          <Link to="/founder-hub/sales" className={primaryBtnClass}>
            <ShoppingBag className="w-4 h-4" />
            {t('common.recordSale')}
          </Link>
        }
      />

      {/* Business Idea & Planning + Progress Strip */}
      {!activeBusinessLoading && !activeBusiness ? (
        <div className="bg-white border border-dashed border-[#789783] rounded-xl p-6 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#E8EFE9] text-[#315C49] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#24332B]">
                No business confirmed yet. Visit AI Guidance to validate and confirm your business.
              </h2>
              <p className="text-sm text-[#5B6B62] mt-1">
                Analyze your idea in AI Guidance and click Confirm My Business to activate it across Founder Hub and Sales.
              </p>
            </div>
          </div>
          <Link to="/ai-guidance/idea-analysis" className={`${primaryBtnClass} shrink-0`}>
            <Sparkles className="w-4 h-4" />
            Go to AI Guidance
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
          <div className="lg:col-span-2 bg-white border border-[#DCE4DD] rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#E8EFE9] text-[#315C49] flex items-center justify-center shrink-0">
                  <Lightbulb className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#315C49]">
                      Confirmed Business
                    </p>
                    <StatusBadge variant="primary">Confirmed · Active</StatusBadge>
                  </div>
                  <h2 className="text-base font-semibold text-[#24332B] mt-0.5 truncate">
                    {activeBusinessLoading ? 'Loading confirmed business...' : business.name}
                  </h2>
                  <p className="text-sm text-[#5B6B62] mt-1 leading-relaxed line-clamp-2">
                    {business.description || ti('founderHub.defineConceptDesc')}
                  </p>
                  {(business.targetMarket || business.businessModel) && (
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5B6B62]">
                      {business.targetMarket && (
                        <span>
                          <strong className="text-[#24332B]">Target Market:</strong> {business.targetMarket}
                        </span>
                      )}
                      {business.businessModel && (
                        <span>
                          <strong className="text-[#24332B]">Model:</strong> {business.businessModel}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <Link
                to="/founder-hub/business"
                className="text-xs font-semibold text-[#315C49] hover:underline whitespace-nowrap shrink-0"
              >
                {ti('founderHub.editDetails')}
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#EDF1EE]">
              <Link
                to="/ai-guidance/idea-analysis"
                className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-[#E8EFE9] text-[#315C49] hover:bg-[#DCE7DE] transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {ti('founderHub.aiIdeaAnalysis')}
              </Link>
              <Link
                to="/ai-guidance/business-plan"
                className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-[#DCE4DD] text-[#24332B] hover:bg-[#F7F8F5] transition-colors"
              >
                <ClipboardCheck className="w-3.5 h-3.5 text-[#315C49]" />
                {ti('founderHub.businessPlan')}
              </Link>
              <span className="ml-auto text-xs text-[#6B7A71]">
                {business.category || ti('founderHub.categoryNotSet')}
              </span>
            </div>
          </div>

          <div className="bg-white border border-[#DCE4DD] rounded-xl p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#315C49]">
                {ti('founderHub.progressStatus')}
              </p>
              <StatusBadge variant="primary">
                {activeBusiness ? 'Confirmed' : 'Pending'}
              </StatusBadge>
            </div>
            <div>
              <div className="flex items-baseline justify-between mb-1.5">
                <span className="text-2xl font-semibold text-[#24332B]">{profileProgress}%</span>
                <span className="text-xs text-[#6B7A71]">
                  {ti('founderHub.profileFields', { done: completedCount, total: profileFields.length })}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#E8EFE9] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#315C49] transition-all duration-300"
                  style={{ width: `${profileProgress}%` }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-xs text-[#5B6B62] pt-1 border-t border-[#EDF1EE]">
              <span>{ti('founderHub.salesRecorded', { count: sales.length })}</span>
              <span>{business.location || ti('founderHub.locationPending')}</span>
            </div>
          </div>
        </div>
      )}

      {/* Connected Hubs Quick Access */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {hubShortcuts.map((hub) => {
          const HubIcon = hub.icon;
          return (
            <Link
              key={hub.to}
              to={hub.to}
              className="group bg-white border border-[#DCE4DD] hover:border-[#789783] rounded-xl p-4 flex items-start gap-3 transition-colors"
            >
              <div className="w-9 h-9 rounded-lg bg-[#E8EFE9] text-[#315C49] flex items-center justify-center shrink-0">
                <HubIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#24332B] truncate">{hub.title}</p>
                  <ArrowRight className="w-4 h-4 text-[#789783] group-hover:text-[#315C49] shrink-0" />
                </div>
                <p className="text-xs text-[#5B6B62] mt-0.5 leading-relaxed">{hub.desc}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Proactive Business Intelligence Insights */}
      {!insightsLoading && insights.length > 0 && (
        <section className="bg-white border border-[#DCE4DD] rounded-xl p-5 mb-6">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#E8EFE9] text-[#315C49] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#24332B]">
                  Proactive Business Insights
                </h2>
                <p className="text-xs text-[#5B6B62]">
                  Calculated from your live inventory, expenses, profit, compliance, and network records.
                </p>
              </div>
            </div>
            <Link
              to="/ai/chat"
              className="text-xs font-semibold text-[#315C49] hover:underline whitespace-nowrap"
            >
              Open AI Co-Founder
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {insights.map((item) => (
              <div
                key={item.key}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                  item.severity === 'high'
                    ? 'border-amber-300 bg-amber-50/50'
                    : 'border-[#DCE4DD] bg-[#F7F8F5]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#315C49]">
                      {item.module}
                    </span>
                    <span className="text-[10px] text-[#6B7A71]">{item.dataSource}</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-[#24332B]">{item.title}</p>
                  <p className="mt-0.5 text-xs text-[#5B6B62] leading-relaxed">{item.message}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {item.actionRoute && (
                    <Link
                      to={item.actionRoute}
                      className="rounded-lg bg-[#315C49] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#254738]"
                    >
                      {item.actionLabel || 'Open'}
                    </Link>
                  )}
                  {item.aiPrompt && (
                    <button
                      type="button"
                      onClick={() => navigate('/ai/chat', { state: { initialPrompt: item.aiPrompt } })}
                      className="cursor-pointer rounded-lg border border-[#315C49]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#315C49] hover:bg-[#E8EFE9]"
                    >
                      Ask AI
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleInsightStatus(item.key, 'completed')}
                    className="ml-auto cursor-pointer text-[11px] font-medium text-[#315C49] hover:underline"
                  >
                    Done
                  </button>
                  <button
                    type="button"
                    onClick={() => handleInsightStatus(item.key, 'dismissed')}
                    className="cursor-pointer text-[11px] font-medium text-[#6B7A71] hover:underline"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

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
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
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

      {/* Recent Notifications */}
      <div className="mt-5 bg-white border border-[#DCE4DD] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E5ECE6] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#24332B] inline-flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#315C49]" />
            {ti('founderHub.recentNotifications')}
          </h2>
          <span className="text-xs text-[#6B7A71]">
            {ti('founderHub.updatesCount', { count: recentNotifications.length })}
          </span>
        </div>
        {recentNotifications.length === 0 ? (
          <p className="px-5 py-6 text-sm text-[#6B7A71] text-center">
            {ti('founderHub.noNotifications')}
          </p>
        ) : (
          <div className="divide-y divide-[#EDF1EE]">
            {recentNotifications.map((item) => (
              <div
                key={item.id}
                className="px-5 py-3 flex items-start justify-between gap-4 hover:bg-[#F7F8F5]/70"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#24332B] truncate">{item.title}</p>
                  <p className="text-xs text-[#5B6B62] mt-0.5 leading-relaxed">{item.message}</p>
                </div>
                <span className="text-[11px] text-[#789783] whitespace-nowrap shrink-0 mt-0.5">
                  {item.time}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function BusinessProfile() {
  const { business, activeBusiness, activeBusinessLoading, updateBusiness, t } = useFounder();
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState(business);
  const [errors, setErrors] = useState({});

  const startEdit = () => {
    setForm(business);
    setErrors({});
    setIsEditing(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Business name is required.';
    if (!form.category.trim()) nextErrors.category = 'Select a business category.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    await updateBusiness({
      ...business,
      name: form.name.trim(),
      category: form.category.trim(),
      description: form.description.trim(),
      targetMarket: (form.targetMarket || '').trim(),
      businessModel: (form.businessModel || '').trim(),
    });
    setIsEditing(false);
  };

  return (
    <div>
      <PageHeader
        title={t('biz.title')}
        subtitle={t('biz.subtitle')}
        action={
          activeBusiness &&
          !isEditing && (
            <button type="button" onClick={startEdit} className={primaryBtnClass}>
              <Pencil className="w-4 h-4" />
              {t('common.editProfile')}
            </button>
          )
        }
      />

      <div className="bg-white border border-[#DCE4DD] rounded-xl p-6 max-w-4xl">
        {!activeBusinessLoading && !activeBusiness ? (
          <EmptyState
            icon={Sparkles}
            title="No business confirmed yet."
            description="No business confirmed yet. Visit AI Guidance to validate and confirm your business."
            action={
              <Link to="/ai-guidance/idea-analysis" className={primaryBtnClass}>
                <Sparkles className="w-4 h-4" />
                Go to AI Guidance
              </Link>
            }
          />
        ) : !isEditing ? (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#E5ECE6]">
              <div>
                <h2 className="text-xl font-semibold text-[#24332B]">{business.name}</h2>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <StatusBadge variant="primary">Confirmed · Active</StatusBadge>
                  {business.category && (
                    <StatusBadge variant="secondary">{business.category}</StatusBadge>
                  )}
                </div>
              </div>
              {business.location && (
                <div className="inline-flex items-center gap-1.5 text-sm text-[#5B6B62]">
                  <MapPin className="w-4 h-4 text-[#315C49]" />
                  <span>{business.location}</span>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-medium uppercase tracking-wider text-[#5B6B62] mb-1.5">
                {t('biz.desc')}
              </h3>
              <p className="text-sm text-[#24332B] leading-relaxed">
                {business.description || 'No description added yet.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <h3 className="text-xs font-medium uppercase tracking-wider text-[#5B6B62] mb-1.5">
                  Target Market
                </h3>
                <p className="text-sm text-[#24332B] leading-relaxed">
                  {business.targetMarket || 'Not specified yet.'}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-medium uppercase tracking-wider text-[#5B6B62] mb-1.5">
                  Business Model
                </h3>
                <p className="text-sm text-[#24332B] leading-relaxed">
                  {business.businessModel || 'Not specified yet.'}
                </p>
              </div>
            </div>
          </div>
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

              <FormField label={t('biz.category')} required error={errors.category}>
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className={inputClass}
                  placeholder="e.g. Food & Beverages"
                />
              </FormField>

              <FormField label="Target Market">
                <input
                  type="text"
                  value={form.targetMarket || ''}
                  onChange={(e) => setForm({ ...form, targetMarket: e.target.value })}
                  className={inputClass}
                  placeholder="e.g. Local families, small retail shops"
                />
              </FormField>

              <FormField label="Business Model">
                <input
                  type="text"
                  value={form.businessModel || ''}
                  onChange={(e) => setForm({ ...form, businessModel: e.target.value })}
                  className={inputClass}
                  placeholder="e.g. B2C direct + distributor retail"
                />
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

// --- Inventory Management & Stock Movement ---

const emptyProductForm = {
  name: '',
  category: PRODUCT_CATEGORIES[0],
  sellingPrice: '',
  costPrice: '',
  quantity: '',
  minStockLevel: '5'
};

export function InventoryManagement() {
  const { activeBusiness, products, addProduct, updateProduct, deleteProduct, refreshProducts, showNotice, language, t } = useFounder();
  const [invTab, setInvTab] = useState('inventory');
  const copy = getFounderWorkspaceCopy(language);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyProductForm);
  const [errors, setErrors] = useState({});

  const availableCategories = useMemo(() => {
    const set = new Set(PRODUCT_CATEGORIES);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesSearch =
        !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
      const matchesCat = categoryFilter === 'all' || p.category === categoryFilter;
      const isLow = p.quantity <= p.minStockLevel;
      const matchesStock =
        stockFilter === 'all' || (stockFilter === 'low' ? isLow : !isLow);
      return matchesSearch && matchesCat && matchesStock;
    });
  }, [products, search, categoryFilter, stockFilter]);

  const lowStockCount = products.filter((p) => p.quantity <= p.minStockLevel).length;
  const totalValue = products.reduce((s, p) => s + p.sellingPrice * p.quantity, 0);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyProductForm);
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (product) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category,
      sellingPrice: String(product.sellingPrice),
      costPrice: product.costPrice == null ? '' : String(product.costPrice),
      quantity: String(product.quantity),
      minStockLevel: String(product.minStockLevel)
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Product name is required.';
    if (!form.category.trim()) nextErrors.category = 'Category is required.';
    if (!Number(form.sellingPrice) || Number(form.sellingPrice) <= 0) {
      nextErrors.sellingPrice = 'Enter a valid selling price greater than 0.';
    }
    if (form.costPrice !== '' && (!Number.isFinite(Number(form.costPrice)) || Number(form.costPrice) < 0)) {
      nextErrors.costPrice = 'Enter a valid unit cost of 0 or more.';
    }
    if (form.quantity === '' || Number(form.quantity) < 0 || Number.isNaN(Number(form.quantity))) {
      nextErrors.quantity = 'Enter a quantity of 0 or more.';
    }
    if (
      form.minStockLevel === '' ||
      Number(form.minStockLevel) < 0 ||
      Number.isNaN(Number(form.minStockLevel))
    ) {
      nextErrors.minStockLevel = 'Enter a valid minimum stock level.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    if (editingId) {
      updateProduct(editingId, form);
    } else {
      addProduct(form);
    }
    setModalOpen(false);
  };

  const handleDelete = (product) => {
    if (window.confirm(`Delete "${product.name}" from inventory?`)) {
      deleteProduct(product.id);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('inv.title')}
        subtitle={`${products.length} • ${formatCurrency(totalValue)}`}
        badge={lowStockCount > 0 ? `${lowStockCount} ${t('inv.lowStock')}` : t('inv.stockHealthy')}
        action={
          <button type="button" onClick={openAdd} className={primaryBtnClass}>
            <Plus className="w-4 h-4" />
            {t('common.addProduct')}
          </button>
        }
      />

      {/* Daily Tracking Tabs inside Inventory (keeps sidebar unchanged) */}
      <div className="mb-5 flex flex-wrap gap-1.5 rounded-xl border border-[#DCE4DD] bg-white p-1.5">
        {[
          { id: 'inventory', label: t('daily.tabProducts', 'Products & Stock') },
          { id: 'opening', label: t('daily.openingTitle', 'Daily Morning Opening Stock') },
          { id: 'recipes', label: t('daily.recipeTitle', 'Recipes & Production Cost') },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setInvTab(tab.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              invTab === tab.id
                ? 'bg-[#315C49] text-white'
                : 'text-[#3A4B41] hover:bg-[#E8EFE9]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {invTab === 'opening' && (
        <DailyOpeningStockSection
          activeBusiness={activeBusiness}
          onStockUpdated={refreshProducts}
          showNotice={showNotice}
        />
      )}

      {invTab === 'recipes' && (
        <RecipesAndProductionSection
          activeBusiness={activeBusiness}
          onBatchCreated={refreshProducts}
          showNotice={showNotice}
        />
      )}

      {invTab === 'inventory' && lowStockCount > 0 && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-sm text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>{lowStockCount}</strong> product(s) are at or below their minimum stock level.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStockFilter(stockFilter === 'low' ? 'all' : 'low')}
            className="text-xs font-semibold underline text-amber-900 cursor-pointer"
          >
            {stockFilter === 'low' ? 'Show All Products' : 'Filter Low Stock'}
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-[#DCE4DD] rounded-xl p-4 mb-5 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#789783] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('inv.searchPlaceholder')}
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className={`${inputClass} md:w-52`}
        >
          <option value="all">{t('common.allCategories')}</option>
          {availableCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          className={`${inputClass} md:w-44`}
        >
          <option value="all">{t('inv.allStatus')}</option>
          <option value="low">{t('inv.lowOnly')}</option>
          <option value="healthy">{t('inv.inStock')}</option>
        </select>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title={products.length === 0 ? t('inv.emptyTitle') : t('inv.noMatchTitle')}
          description={products.length === 0 ? t('inv.emptyDesc') : t('inv.noMatchDesc')}
          action={
            <button type="button" onClick={openAdd} className={primaryBtnClass}>
              <Plus className="w-4 h-4" />
              {t('common.addProduct')}
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-[#DCE4DD] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F8F5] text-[11px] uppercase tracking-wider text-[#5B6B62] border-b border-[#E5ECE6]">
                <tr>
                  <th className="px-5 py-3 font-medium">{t('common.product')}</th>
                  <th className="px-4 py-3 font-medium">{t('common.category')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('inv.sellingPrice')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('inv.qtyAvailable')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('inv.minLevel')}</th>
                  <th className="px-4 py-3 font-medium">{t('common.status')}</th>
                  <th className="px-5 py-3 font-medium text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE]">
                {filtered.map((p) => {
                  const isOut = p.quantity === 0;
                  const isLow = p.quantity <= p.minStockLevel;
                  return (
                    <tr key={p.id} className="hover:bg-[#F7F8F5]/70">
                      <td className="px-5 py-3.5 font-medium text-[#24332B]">{p.name}</td>
                      <td className="px-4 py-3.5 text-xs text-[#5B6B62]">{p.category}</td>
                      <td className="px-4 py-3.5 text-right font-medium text-[#24332B] whitespace-nowrap">
                        {formatCurrency(p.sellingPrice)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#24332B]">
                        {p.quantity}
                      </td>
                      <td className="px-4 py-3.5 text-right text-xs text-[#6B7A71]">
                        {p.minStockLevel}
                      </td>
                      <td className="px-4 py-3.5">
                        {isOut ? (
                          <StatusBadge variant="danger">{t('inv.outOfStock')}</StatusBadge>
                        ) : isLow ? (
                          <StatusBadge variant="warning">{t('inv.lowStock')}</StatusBadge>
                        ) : (
                          <StatusBadge variant="primary">{t('inv.inStock')}</StatusBadge>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="p-1.5 rounded-lg text-[#5B6B62] hover:bg-[#E8EFE9] hover:text-[#315C49] transition-colors mr-1 cursor-pointer"
                          title="Edit product"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="p-1.5 rounded-lg text-[#5B6B62] hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                          title="Delete product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editingId ? t('inv.editModalTitle') : t('inv.addModalTitle')}
        subtitle="Changes are saved automatically to browser localStorage."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label={t('inv.productName')} required error={errors.name}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClass}
              placeholder="e.g. Product name or SKU"
            />
          </FormField>

          <FormField
            label="Category"
            required
            error={errors.category}
            hint="Choose a suggestion or type your own category."
          >
            <input
              type="text"
              list="udyora-product-categories"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className={inputClass}
              placeholder="e.g. Apparel, Services, Handmade, Electronics..."
            />
            <datalist id="udyora-product-categories">
              {availableCategories.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <FormField label="Selling Price (₹)" required error={errors.sellingPrice}>
              <input
                type="number"
                min="1"
                step="0.01"
                value={form.sellingPrice}
                onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                className={inputClass}
                placeholder="250"
              />
            </FormField>

            <FormField label={copy.unitCost} error={errors.costPrice}>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.costPrice}
                onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                className={inputClass}
                placeholder="Optional"
              />
            </FormField>

            <FormField label="Available Qty" required error={errors.quantity}>
              <input
                type="number"
                min="0"
                step="1"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className={inputClass}
                placeholder="25"
              />
            </FormField>

            <FormField label="Min Stock Level" required error={errors.minStockLevel}>
              <input
                type="number"
                min="0"
                step="1"
                value={form.minStockLevel}
                onChange={(e) => setForm({ ...form, minStockLevel: e.target.value })}
                className={inputClass}
                placeholder="10"
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5ECE6]">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClass}>
              {t('common.cancel')}
            </button>
            <button type="submit" className={primaryBtnClass}>
              {editingId ? t('common.saveChanges') : t('common.addProduct')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function StockMovement() {
  const { products, movements, recordStockMovement, t } = useFounder();
  const [form, setForm] = useState({
    productId: products[0]?.id || '',
    type: 'added',
    quantity: '',
    date: todayISO(),
    note: ''
  });
  const [error, setError] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    setForm((prev) => {
      if (prev.productId && products.some((p) => p.id === prev.productId)) return prev;
      return { ...prev, productId: products[0]?.id || '' };
    });
  }, [products]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!form.productId) {
      setError('Select a product.');
      return;
    }
    const result = recordStockMovement({
      productId: form.productId,
      type: form.type,
      quantity: form.quantity,
      date: form.date,
      note: form.note
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setForm((prev) => ({ ...prev, quantity: '', note: '' }));
  };

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements
      .filter((m) => {
        const matchesType = typeFilter === 'all' || m.type === typeFilter;
        const matchesSearch =
          !q ||
          m.productName.toLowerCase().includes(q) ||
          (m.note || '').toLowerCase().includes(q);
        return matchesType && matchesSearch;
      })
      .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
  }, [movements, typeFilter, search]);

  const selectedProduct = products.find((p) => p.id === form.productId);

  return (
    <div>
      <PageHeader
        title={t('stock.title')}
        subtitle={t('stock.subtitle')}
      />

      {/* Record Movement Form */}
      <div className="bg-white border border-[#DCE4DD] rounded-xl p-5 mb-6">
        <h2 className="text-base font-semibold text-[#24332B] mb-4">{t('stock.recordTitle')}</h2>
        {products.length === 0 && (
          <div className="mb-4 px-4 py-3 rounded-lg bg-[#E8EFE9]/80 border border-[#DCE4DD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-[#24332B]">
              <Package className="w-4 h-4 text-[#315C49] shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">{t('stock.noProductsTitle')}</p>
                <p className="text-xs text-[#5B6B62]">
                  {t('stock.noProductsDesc')}
                </p>
              </div>
            </div>
            <Link to="/founder/inventory" className={`${primaryBtnClass} shrink-0`}>
              <Plus className="w-4 h-4" />
              {t('stock.goToInventory')}
            </Link>
          </div>
        )}
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <FormField
              label="Product"
              required
              hint={
                selectedProduct
                  ? `Current stock: ${selectedProduct.quantity} units`
                  : products.length === 0
                  ? 'Add a product in Inventory first'
                  : undefined
              }
            >
              <select
                value={form.productId}
                onChange={(e) => setForm({ ...form, productId: e.target.value })}
                className={inputClass}
                disabled={products.length === 0}
              >
                <option value="">
                  {products.length === 0 ? 'No products yet — add in Inventory' : 'Select product...'}
                </option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.quantity})
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="md:col-span-2">
            <FormField label="Type" required>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className={inputClass}
              >
                <option value="added">{t('stock.added')}</option>
                <option value="sold">{t('stock.sold')}</option>
                <option value="adjusted">{t('stock.adjusted')}</option>
              </select>
            </FormField>
          </div>

          <div className="md:col-span-2">
            <FormField
              label={form.type === 'adjusted' ? 'Qty (+/-)' : 'Quantity'}
              required
            >
              <input
                type="number"
                step="1"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className={inputClass}
                placeholder={form.type === 'adjusted' ? '-2 or +5' : '10'}
              />
            </FormField>
          </div>

          <div className="md:col-span-2">
            <FormField label="Date" required>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="md:col-span-2">
            <button type="submit" className={`${primaryBtnClass} w-full`}>
              {t('common.record')}
            </button>
          </div>

          <div className="md:col-span-12">
            <FormField label={t('stock.noteOptional')}>
              <input
                type="text"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                className={inputClass}
                placeholder="e.g. Supplier restock received, damaged unit removed, or inventory audit"
              />
            </FormField>
          </div>

          {error && (
            <div className="md:col-span-12 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}
        </form>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#789783] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('stock.searchPlaceholder')}
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className={`${inputClass} sm:w-48`}
        >
          <option value="all">{t('stock.allMovements')}</option>
          <option value="added">{t('stock.added')}</option>
          <option value="sold">{t('stock.sold')}</option>
          <option value="adjusted">{t('stock.adjusted')}</option>
        </select>
      </div>

      {/* Movement History Table */}
      {filteredMovements.length === 0 ? (
        <EmptyState
          icon={RefreshCw}
          title={t('stock.emptyTitle')}
          description={t('stock.emptyDesc')}
        />
      ) : (
        <div className="bg-white border border-[#DCE4DD] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F8F5] text-[11px] uppercase tracking-wider text-[#5B6B62] border-b border-[#E5ECE6]">
                <tr>
                  <th className="px-5 py-3 font-medium">{t('common.date')}</th>
                  <th className="px-4 py-3 font-medium">{t('common.product')}</th>
                  <th className="px-4 py-3 font-medium">{t('stock.movement')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('common.quantity')}</th>
                  <th className="px-5 py-3 font-medium">{t('common.note')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE]">
                {filteredMovements.map((m) => {
                  const isAdded = m.type === 'added';
                  const isSold = m.type === 'sold';
                  const displayQty = isSold
                    ? `−${Math.abs(m.quantity)}`
                    : isAdded
                    ? `+${Math.abs(m.quantity)}`
                    : m.quantity > 0
                    ? `+${m.quantity}`
                    : `${m.quantity}`;

                  return (
                    <tr key={m.id} className="hover:bg-[#F7F8F5]/70">
                      <td className="px-5 py-3 text-xs text-[#5B6B62] whitespace-nowrap">
                        {formatDate(m.date)}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#24332B]">{m.productName}</td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          variant={isAdded ? 'primary' : isSold ? 'neutral' : 'warning'}
                        >
                          {isAdded && <ArrowDownLeft className="w-3 h-3 mr-1" />}
                          {isSold && <ArrowUpRight className="w-3 h-3 mr-1" />}
                          {!isAdded && !isSold && <RefreshCw className="w-3 h-3 mr-1" />}
                          {isAdded ? t('stock.addedShort') : isSold ? t('stock.soldShort') : t('stock.adjustedShort')}
                        </StatusBadge>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${
                          displayQty.startsWith('+') ? 'text-[#315C49]' : 'text-[#24332B]'
                        }`}
                      >
                        {displayQty}
                      </td>
                      <td className="px-5 py-3 text-xs text-[#5B6B62]">{m.note || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// --- Sales & Expense Management ---

export function SalesManagement() {
  const {
    activeBusiness,
    activeBusinessLoading,
    salesLoading,
    products,
    sales,
    customers,
    addProduct,
    addSale,
    deleteSale,
    t,
  } = useFounder();
  const [form, setForm] = useState({
    productId: products[0]?.id || '',
    quantity: '1',
    sellingPrice: products[0] ? String(products[0].sellingPrice) : '',
    date: todayISO(),
    saleType: 'direct',
    customerName: '',
    customerMobile: ''
  });
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState('all');

  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [quickForm, setQuickForm] = useState({
    name: '',
    category: PRODUCT_CATEGORIES[0],
    sellingPrice: '',
    quantity: '10',
    minStockLevel: '5'
  });
  const [quickErrors, setQuickErrors] = useState({});

  const availableCategories = useMemo(() => {
    const set = new Set(PRODUCT_CATEGORIES);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  const handleQuickAddSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!quickForm.name.trim()) nextErrors.name = 'Product name is required.';
    if (!quickForm.category.trim()) nextErrors.category = 'Category is required.';
    if (!Number(quickForm.sellingPrice) || Number(quickForm.sellingPrice) <= 0) {
      nextErrors.sellingPrice = 'Enter a valid selling price greater than 0.';
    }
    if (
      quickForm.quantity === '' ||
      Number(quickForm.quantity) < 0 ||
      Number.isNaN(Number(quickForm.quantity))
    ) {
      nextErrors.quantity = 'Enter a quantity of 0 or more.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setQuickErrors(nextErrors);
      return;
    }

    const created = addProduct(quickForm);
    setForm((prev) => ({
      ...prev,
      productId: created.id,
      sellingPrice: String(created.sellingPrice)
    }));
    setError('');
    setQuickModalOpen(false);
    setQuickForm({
      name: '',
      category: PRODUCT_CATEGORIES[0],
      sellingPrice: '',
      quantity: '10',
      minStockLevel: '5'
    });
    setQuickErrors({});
  };

  useEffect(() => {
    setForm((prev) => {
      if (prev.productId && products.some((p) => p.id === prev.productId)) return prev;
      const fallback = products[0];
      return {
        ...prev,
        productId: fallback ? fallback.id : '',
        sellingPrice: fallback ? String(fallback.sellingPrice) : ''
      };
    });
  }, [products]);

  const selectedProduct = products.find((p) => p.id === form.productId);

  const handleProductChange = (productId) => {
    const prod = products.find((p) => p.id === productId);
    setForm((prev) => ({
      ...prev,
      productId,
      sellingPrice: prod ? String(prod.sellingPrice) : ''
    }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.productId) {
      setError('Please select a product.');
      return;
    }
    if (form.customerMobile && !/^\d{10}$/.test(form.customerMobile.replace(/\D/g, ''))) {
      setError('Mobile number must be 10 digits (or leave it blank for walk-in).');
      return;
    }

    const res = await addSale({
      productId: form.productId,
      quantity: form.quantity,
      sellingPrice: form.sellingPrice,
      date: form.date,
      saleType: form.saleType,
      customerName: form.customerName,
      customerMobile: form.customerMobile.replace(/\D/g, '')
    });

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setForm((prev) => ({
      ...prev,
      quantity: '1',
      customerName: '',
      customerMobile: ''
    }));
  };

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales
      .filter((s) => {
        const matchesChannel = channelFilter === 'all' || s.saleType === channelFilter;
        const matchesSearch =
          !q ||
          s.productName.toLowerCase().includes(q) ||
          (s.customerName || '').toLowerCase().includes(q) ||
          (s.customerMobile || '').includes(q);
        return matchesChannel && matchesSearch;
      })
      .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
  }, [sales, channelFilter, search]);

  const filteredTotal = filteredSales.reduce((sum, s) => sum + (Number(s.total) || 0), 0);
  const previewTotal = (Number(form.quantity) || 0) * (Number(form.sellingPrice) || 0);

  if (!activeBusinessLoading && !activeBusiness) {
    return (
      <div>
        <PageHeader
          title={t('sales.title')}
          subtitle="Manage revenue and sales records for your confirmed active business."
        />
        <div className="bg-white border border-dashed border-[#789783] rounded-xl p-8">
          <EmptyState
            icon={Sparkles}
            title="No business confirmed yet."
            description="Confirm a business in AI Guidance first before recording or viewing sales."
            action={
              <Link to="/ai-guidance/idea-analysis" className={primaryBtnClass}>
                <Sparkles className="w-4 h-4" />
                Go to AI Guidance
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t('sales.title')}
        subtitle={
          activeBusiness
            ? `Active business: ${activeBusiness.business_name}${activeBusiness.category ? ` • ${activeBusiness.category}` : ''}`
            : t('sales.subtitle')
        }
        badge={salesLoading ? 'Loading...' : formatCurrency(filteredTotal)}
      />

      {activeBusiness && (() => {
        const td = todayISO();
        const todaySales = sales.filter((s) => s.date === td);
        const directToday = todaySales
          .filter((s) => s.saleType === 'direct')
          .reduce((sum, s) => sum + (Number(s.total) || 0), 0);
        const distToday = todaySales
          .filter((s) => s.saleType === 'distributor')
          .reduce((sum, s) => sum + (Number(s.total) || 0), 0);
        const otherToday = todaySales
          .filter((s) => s.saleType === 'other')
          .reduce((sum, s) => sum + (Number(s.total) || 0), 0);
        const totalToday = directToday + distToday + otherToday;
        return (
          <div className="mb-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE4DD] bg-white px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E8EFE9] text-[#315C49]">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B6B62]">
                    Active Confirmed Business
                  </p>
                  <p className="truncate text-sm font-semibold text-[#24332B]">
                    {activeBusiness.business_name}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge variant="primary">Confirmed · Active</StatusBadge>
                <StatusBadge variant="neutral">{todaySales.length} order(s) today</StatusBadge>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#DCE4DD] bg-white p-3">
                <p className="text-[11px] text-[#5B6B62]">Today&apos;s Direct Sales</p>
                <p className="mt-0.5 text-base font-semibold text-[#183D32]">{formatCurrency(directToday)}</p>
              </div>
              <div className="rounded-xl border border-[#DCE4DD] bg-white p-3">
                <p className="text-[11px] text-[#5B6B62]">Today&apos;s Distributor</p>
                <p className="mt-0.5 text-base font-semibold text-[#315C49]">{formatCurrency(distToday)}</p>
              </div>
              <div className="rounded-xl border border-[#DCE4DD] bg-white p-3">
                <p className="text-[11px] text-[#5B6B62]">Today&apos;s Other Sales</p>
                <p className="mt-0.5 text-base font-semibold text-[#8A7348]">{formatCurrency(otherToday)}</p>
              </div>
              <div className="rounded-xl border border-[#315C49]/30 bg-[#E8EFE9]/70 p-3">
                <p className="text-[11px] font-medium text-[#315C49]">Today&apos;s Total Sales</p>
                <p className="mt-0.5 text-base font-bold text-[#183D32]">{formatCurrency(totalToday)}</p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Record Sale Form */}
      <div className="bg-white border border-[#DCE4DD] rounded-xl p-5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-base font-semibold text-[#24332B]">{t('sales.addNewTitle')}</h2>
          <button
            type="button"
            onClick={() => {
              setQuickErrors({});
              setQuickModalOpen(true);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#315C49] hover:underline cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {t('common.addProduct')}
          </button>
        </div>

        {products.length === 0 && (
          <div className="mb-4 px-4 py-3 rounded-lg bg-[#E8EFE9]/80 border border-[#DCE4DD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-[#24332B]">
              <Package className="w-4 h-4 text-[#315C49] shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">{t('stock.noProductsTitle')}</p>
                <p className="text-xs text-[#5B6B62]">
                  {t('sales.noProductsDesc')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setQuickErrors({});
                  setQuickModalOpen(true);
                }}
                className={primaryBtnClass}
              >
                <Plus className="w-4 h-4" />
                {t('common.addProduct')}
              </button>
              <Link to="/founder/inventory" className={secondaryBtnClass}>
                {t('nav.inventory')}
              </Link>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
            <div className="md:col-span-4">
              <FormField
                label="Product"
                required
                hint={
                  selectedProduct
                    ? `Available stock: ${selectedProduct.quantity} unit(s)`
                    : products.length === 0
                    ? 'Click "Add Product" above to create your first item'
                    : 'Select an inventory item'
                }
              >
                <select
                  value={form.productId}
                  onChange={(e) => handleProductChange(e.target.value)}
                  className={inputClass}
                  disabled={products.length === 0}
                >
                  <option value="">
                    {products.length === 0 ? 'No products yet — click Add Product' : 'Select product...'}
                  </option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.quantity} left)
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <div className="md:col-span-2">
              <FormField label="Quantity" required>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  className={inputClass}
                />
              </FormField>
            </div>

            <div className="md:col-span-2">
              <FormField label={t('sales.sellingPrice')} required>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={form.sellingPrice}
                  onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                  className={inputClass}
                />
              </FormField>
            </div>

            <div className="md:col-span-2">
              <FormField label={t('sales.saleDate')} required>
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className={inputClass}
                />
              </FormField>
            </div>

            <div className="md:col-span-2">
              <FormField label={t('sales.orderType')} required>
                <select
                  value={form.saleType}
                  onChange={(e) => setForm({ ...form, saleType: e.target.value })}
                  className={inputClass}
                >
                  <option value="direct">{t('sales.directSale')}</option>
                  <option value="distributor">{t('sales.distributorOrder')}</option>
                  <option value="other">{t('daily.otherSale', 'Other Sale')}</option>
                </select>
              </FormField>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <FormField label="Customer Name (Optional)" hint="Links or creates a customer record">
                <input
                  type="text"
                  list="udyora-customer-suggestions"
                  value={form.customerName}
                  onChange={(e) => {
                    const val = e.target.value;
                    const match = customers.find((c) => c.name === val);
                    setForm((prev) => ({
                      ...prev,
                      customerName: val,
                      customerMobile: match && match.mobile !== '—' ? match.mobile : prev.customerMobile
                    }));
                  }}
                  placeholder="e.g. Customer or company name"
                  className={inputClass}
                />
                <datalist id="udyora-customer-suggestions">
                  {customers.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </FormField>
            </div>

            <div className="md:col-span-4">
              <FormField label="Mobile Number (Optional)">
                <input
                  type="tel"
                  value={form.customerMobile}
                  onChange={(e) => setForm({ ...form, customerMobile: e.target.value })}
                  placeholder="10-digit mobile number"
                  className={inputClass}
                />
              </FormField>
            </div>

            <div className="md:col-span-4 flex items-center justify-between md:justify-end gap-4">
              <div className="text-left md:text-right">
                <p className="text-[11px] uppercase tracking-wider text-[#6B7A71]">{t('sales.orderTotal')}</p>
                <p className="text-lg font-semibold text-[#315C49]">{formatCurrency(previewTotal)}</p>
              </div>
              <button type="submit" className={primaryBtnClass}>
                <Plus className="w-4 h-4" />
                {t('common.recordSale')}
              </button>
            </div>
          </div>

          {error && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}
        </form>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#789783] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('sales.searchPlaceholder')}
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className={`${inputClass} sm:w-48`}
        >
          <option value="all">{t('sales.allTypes')}</option>
          <option value="direct">{t('sales.directSales')}</option>
          <option value="distributor">{t('sales.distributorOrders')}</option>
          <option value="other">{t('daily.otherSale', 'Other Sale')}</option>
        </select>
      </div>

      {/* Sales Table */}
      {filteredSales.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={t('sales.emptyTitle')}
          description={t('sales.emptyDesc')}
        />
      ) : (
        <div className="bg-white border border-[#DCE4DD] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F8F5] text-[11px] uppercase tracking-wider text-[#5B6B62] border-b border-[#E5ECE6]">
                <tr>
                  <th className="px-5 py-3 font-medium">{t('common.date')}</th>
                  <th className="px-4 py-3 font-medium">{t('common.product')}</th>
                  <th className="px-4 py-3 font-medium">{t('sales.customer')}</th>
                  <th className="px-4 py-3 font-medium">{t('sales.channel')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('common.qty')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('common.price')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('common.total')}</th>
                  <th className="px-5 py-3 font-medium text-right">{t('common.action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE]">
                {filteredSales.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F7F8F5]/70">
                    <td className="px-5 py-3 text-xs text-[#5B6B62] whitespace-nowrap">
                      {formatDate(s.date)}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#24332B]">{s.productName}</td>
                    <td className="px-4 py-3">
                      <p className="text-sm text-[#24332B]">{s.customerName || 'Walk-in Customer'}</p>
                      {s.customerMobile && (
                        <p className="text-[11px] text-[#6B7A71]">{s.customerMobile}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge variant={s.saleType === 'distributor' ? 'secondary' : 'primary'}>
                        {s.saleType === 'distributor' ? t('common.distributor') : t('common.direct')}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-right text-[#24332B]">{s.quantity}</td>
                    <td className="px-4 py-3 text-right text-xs text-[#5B6B62] whitespace-nowrap">
                      {formatCurrency(s.sellingPrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[#315C49] whitespace-nowrap">
                      {formatCurrency(s.total)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Delete this sale and restore the deducted stock?')) {
                            deleteSale(s.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-[#5B6B62] hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                        title="Delete sale & restore stock"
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

      {/* Quick Add Product Modal */}
      <Modal
        open={quickModalOpen}
        title="Add Product"
        subtitle="Creates the product in Inventory and selects it for this sale."
        onClose={() => setQuickModalOpen(false)}
      >
        <form onSubmit={handleQuickAddSubmit} className="space-y-4">
          <FormField label="Product Name" required error={quickErrors.name}>
            <input
              type="text"
              value={quickForm.name}
              onChange={(e) => setQuickForm({ ...quickForm, name: e.target.value })}
              className={inputClass}
              placeholder="e.g. Product name or SKU"
            />
          </FormField>

          <FormField
            label="Category"
            required
            error={quickErrors.category}
            hint="Choose a suggestion or type your own category."
          >
            <input
              type="text"
              list="udyora-quick-product-categories"
              value={quickForm.category}
              onChange={(e) => setQuickForm({ ...quickForm, category: e.target.value })}
              className={inputClass}
              placeholder="e.g. Apparel, Services, Handmade, Electronics..."
            />
            <datalist id="udyora-quick-product-categories">
              {availableCategories.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Selling Price (₹)" required error={quickErrors.sellingPrice}>
              <input
                type="number"
                min="1"
                step="0.01"
                value={quickForm.sellingPrice}
                onChange={(e) => setQuickForm({ ...quickForm, sellingPrice: e.target.value })}
                className={inputClass}
                placeholder="250"
              />
            </FormField>

            <FormField label="Available Qty" required error={quickErrors.quantity}>
              <input
                type="number"
                min="0"
                step="1"
                value={quickForm.quantity}
                onChange={(e) => setQuickForm({ ...quickForm, quantity: e.target.value })}
                className={inputClass}
                placeholder="10"
              />
            </FormField>

            <FormField label="Min Stock Level">
              <input
                type="number"
                min="0"
                step="1"
                value={quickForm.minStockLevel}
                onChange={(e) => setQuickForm({ ...quickForm, minStockLevel: e.target.value })}
                className={inputClass}
                placeholder="5"
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5ECE6]">
            <button
              type="button"
              onClick={() => setQuickModalOpen(false)}
              className={secondaryBtnClass}
            >
              Cancel
            </button>
            <button type="submit" className={primaryBtnClass}>
              Save & Select Product
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

const emptyExpenseForm = {
  category: EXPENSE_CATEGORIES[0],
  amount: '',
  description: '',
  date: todayISO()
};

export function ExpenseManagement() {
  const { expenses, addExpense, updateExpense, deleteExpense, t } = useFounder();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyExpenseForm);
  const [errors, setErrors] = useState({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => {
        const matchesCat = categoryFilter === 'all' || e.category === categoryFilter;
        const matchesSearch =
          !q ||
          e.category.toLowerCase().includes(q) ||
          (e.description || '').toLowerCase().includes(q);
        return matchesCat && matchesSearch;
      })
      .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
  }, [expenses, categoryFilter, search]);

  const totalShown = filtered.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyExpenseForm);
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (expense) => {
    setEditingId(expense.id);
    setForm({
      category: expense.category,
      amount: String(expense.amount),
      description: expense.description,
      date: expense.date
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!form.category) nextErrors.category = 'Select a category.';
    if (!Number(form.amount) || Number(form.amount) <= 0) {
      nextErrors.amount = 'Enter a valid expense amount greater than 0.';
    }
    if (!form.description.trim()) nextErrors.description = 'Add a short description.';
    if (!form.date) nextErrors.date = 'Select a date.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    if (editingId) {
      updateExpense(editingId, form);
    } else {
      addExpense(form);
    }
    setModalOpen(false);
  };

  return (
    <div>
      <PageHeader
        title={t('exp.title')}
        subtitle={t('exp.subtitle')}
        badge={`${formatCurrency(totalShown)}`}
        action={
          <button type="button" onClick={openAdd} className={primaryBtnClass}>
            <Plus className="w-4 h-4" />
            {t('common.addExpense')}
          </button>
        }
      />

      {/* Search & Filter */}
      <div className="bg-white border border-[#DCE4DD] rounded-xl p-4 mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#789783] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('exp.searchPlaceholder')}
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className={`${inputClass} sm:w-56`}
        >
          <option value="all">All Categories</option>
          {EXPENSE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Expense History Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={t('exp.emptyTitle')}
          description={t('exp.emptyDesc')}
          action={
            <button type="button" onClick={openAdd} className={primaryBtnClass}>
              <Plus className="w-4 h-4" />
              {t('common.addExpense')}
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-[#DCE4DD] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F8F5] text-[11px] uppercase tracking-wider text-[#5B6B62] border-b border-[#E5ECE6]">
                <tr>
                  <th className="px-5 py-3 font-medium">{t('common.date')}</th>
                  <th className="px-4 py-3 font-medium">{t('common.category')}</th>
                  <th className="px-4 py-3 font-medium">{t('common.description')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('common.amount')}</th>
                  <th className="px-5 py-3 font-medium text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE]">
                {filtered.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#F7F8F5]/70">
                    <td className="px-5 py-3 text-xs text-[#5B6B62] whitespace-nowrap">
                      {formatDate(exp.date)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge variant="neutral">{exp.category}</StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-[#24332B]">{exp.description}</td>
                    <td className="px-4 py-3 text-right font-semibold text-[#24332B] whitespace-nowrap">
                      {formatCurrency(exp.amount)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(exp)}
                        className="p-1.5 rounded-lg text-[#5B6B62] hover:bg-[#E8EFE9] hover:text-[#315C49] transition-colors mr-1 cursor-pointer"
                        title="Edit expense"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Delete this expense entry?')) {
                            deleteExpense(exp.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-[#5B6B62] hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                        title="Delete expense"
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

      {/* Add / Edit Expense Modal */}
      <Modal
        open={modalOpen}
        title={editingId ? t('exp.editTitle') : t('common.addExpense')}
        subtitle="Net profit automatically recalculates across Dashboard and Analytics."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Expense Category" required error={errors.category}>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className={inputClass}
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Amount (₹)" required error={errors.amount}>
              <input
                type="number"
                min="1"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className={inputClass}
                placeholder="1500"
              />
            </FormField>

            <FormField label="Date" required error={errors.date}>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={inputClass}
              />
            </FormField>
          </div>

          <FormField label="Description" required error={errors.description}>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClass}
              placeholder="e.g. Shipping boxes, supplier invoice, or utility bill"
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5ECE6]">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClass}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClass}>
              {editingId ? 'Save Changes' : 'Add Expense'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// --- Profit Analytics & Customer Records ---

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
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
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
                    <Tooltip
                      formatter={(value) => formatCurrency(value)}
                      contentStyle={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)',
                        borderRadius: '10px',
                        fontSize: '12px'
                      }}
                    />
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

// --- Compliance & Documents + Government Schemes & Loans ---

const APPLICATION_STATUSES = ['Planning', 'Preparing', 'Submitted', 'In review', 'Approved', 'Rejected'];

function appStatusLabel(status, copy) {
  const labels = {
    Planning: copy.planning,
    Preparing: copy.preparing,
    Submitted: copy.submitted,
    'In review': copy.inReview,
    Approved: copy.approved,
    Rejected: copy.rejected
  };
  return labels[status] || status;
}

function statusVariant(status) {
  if (status === 'Accepted' || status === 'Approved' || status === 'Completed') return 'primary';
  if (status === 'Declined' || status === 'Rejected' || status === 'Cancelled') return 'danger';
  if (status === 'In review' || status === 'Requested' || status === 'Submitted') return 'warning';
  return 'neutral';
}

export function ComplianceAndDocuments() {
  const { business, updateBusiness } = useFounder();
  return <ComplianceCentre business={business} updateBusiness={updateBusiness} />;
}

const SCHEME_ELIGIBILITY_RULES = {
  mudra: {
    matchedDomains: [
      'food_beverages',
      'retail_ecommerce',
      'apparel_textiles',
      'beauty_wellness',
      'digital_software',
      'manufacturing',
      'handicrafts_artisan',
      'logistics_services',
      'healthcare',
      'other',
    ],
    documents: [
      'Aadhaar Card, PAN Card, and residence/shop address proof',
      'Udyam Registration Certificate (recommended for faster MSME processing)',
      'Last 6–12 months bank account statements',
      'Simple business cost summary & machinery/stock quotations',
    ],
    getCriteria: (ctx) => [
      {
        id: 'non_corporate',
        label: 'Non-corporate micro/small business structure (Proprietorship, Partnership, LLP, etc.)',
        autoMatched: true,
        defaultMet: !['private limited', 'public limited'].some((s) => ctx.legal.includes(s)),
      },
      {
        id: 'non_farm_income',
        label: 'Income-generating trading, service, food/retail, or micro-manufacturing activity',
        autoMatched: true,
        defaultMet: ctx.domain !== 'agriculture_produce',
      },
      {
        id: 'loan_slab',
        label: 'Loan requirement fits PMMY slabs (Shishu ≤ ₹50K, Kishor ≤ ₹5L, Tarun ≤ ₹10L, Tarun Plus ≤ ₹20L)',
        autoMatched: false,
        defaultMet: true,
      },
      {
        id: 'kyc_bank',
        label: 'Applicant has valid PAN, Aadhaar, and an active bank account',
        autoMatched: false,
        defaultMet: true,
      },
    ],
  },
  pmegp: {
    matchedDomains: [
      'food_beverages',
      'manufacturing',
      'apparel_textiles',
      'beauty_wellness',
      'handicrafts_artisan',
      'logistics_services',
      'retail_ecommerce',
      'digital_software',
    ],
    documents: [
      'Aadhaar Card & PAN Card + passport-size photograph',
      'Detailed Project Report / cost profile & vendor quotations',
      'Educational qualification certificate (8th pass or higher for projects > ₹10L mfg / > ₹5L service)',
      'Rural / Women / SC-ST / Special category certificate (if claiming higher 25%–35% subsidy)',
    ],
    getCriteria: (ctx) => [
      {
        id: 'new_unit',
        label: 'Setting up a NEW micro-enterprise (existing operating units are not eligible under PMEGP)',
        autoMatched: Boolean(ctx.stage),
        defaultMet: !ctx.stage || ['idea', 'early', 'new', 'planning', 'launch'].some((s) => ctx.stage.includes(s)),
      },
      {
        id: 'age_18',
        label: 'Applicant is an Indian citizen aged 18 years or above',
        autoMatched: false,
        defaultMet: true,
      },
      {
        id: 'education_pass',
        label: 'Passed at least Class 8 (required if project exceeds ₹10L manufacturing or ₹5L service)',
        autoMatched: false,
        defaultMet: true,
      },
      {
        id: 'no_prior_subsidy',
        label: 'Have not previously availed subsidy under PMEGP / REGP / state margin schemes for this unit',
        autoMatched: false,
        defaultMet: true,
      },
    ],
  },
  cgtmse: {
    matchedDomains: ['all'],
    documents: [
      'Valid Udyam Registration Certificate (mandatory)',
      'PAN, Aadhaar & business entity proof',
      'Project report, cash flow / financial projections & bank statements',
      'Applicable sector registrations (FSSAI, Shop & Establishment, GST if applicable)',
    ],
    getCriteria: (ctx) => [
      {
        id: 'mse_entity',
        label: 'Micro or Small Enterprise engaged in manufacturing, service, or eligible retail MSME trade',
        autoMatched: true,
        defaultMet: true,
      },
      {
        id: 'udyam_registered',
        label: 'Valid Udyam Registration Number obtained on udyamregistration.gov.in',
        autoMatched: true,
        defaultMet: ctx.hasUdyam,
      },
      {
        id: 'member_bank',
        label: 'Applying through a CGTMSE Member Lending Institution (Scheduled Commercial Bank / NBFC)',
        autoMatched: false,
        defaultMet: true,
      },
    ],
  },
  standup: {
    matchedDomains: [
      'food_beverages',
      'manufacturing',
      'apparel_textiles',
      'agriculture_produce',
      'beauty_wellness',
      'retail_ecommerce',
      'logistics_services',
      'healthcare',
    ],
    documents: [
      'Identity, age & address proof (Aadhaar, PAN)',
      'Woman or SC/ST ownership proof (≥51% shareholding for non-individual enterprises)',
      'Detailed Project Report (DPR) for ₹10 lakh – ₹1 crore composite loan',
      'Udyam Registration & business premises / lease agreement',
    ],
    getCriteria: (ctx) => [
      {
        id: 'woman_or_scst',
        label: 'Promoted by a Woman entrepreneur and/or SC/ST entrepreneur (≥51% stake if Partnership/Company)',
        autoMatched: false,
        defaultMet: false,
      },
      {
        id: 'greenfield',
        label: 'Greenfield (first-time) enterprise in manufacturing, services, trading, or agri-allied sector',
        autoMatched: Boolean(ctx.stage),
        defaultMet: !ctx.stage || ['idea', 'early', 'new', 'planning', 'launch'].some((s) => ctx.stage.includes(s)),
      },
      {
        id: 'ticket_size',
        label: 'Composite bank loan requirement is between ₹10 lakh and ₹1 crore',
        autoMatched: false,
        defaultMet: false,
      },
      {
        id: 'clean_credit',
        label: 'Applicant is 18+ years old with no default to any bank/financial institution',
        autoMatched: false,
        defaultMet: true,
      },
    ],
  },
  'pm-vishwakarma': {
    matchedDomains: ['handicrafts_artisan', 'apparel_textiles'],
    documents: [
      'Aadhaar Card linked with active mobile number',
      'Bank account & IFSC details',
      'Ration Card / family details for household verification',
      'Self-employment / traditional craft declaration',
    ],
    getCriteria: (ctx) => [
      {
        id: 'artisan_trade',
        label: 'Working with hands & tools in a designated traditional craft/artisan trade (e.g., tailoring, pottery, coir, carpentry, blacksmith)',
        autoMatched: true,
        defaultMet:
          ctx.domain === 'handicrafts_artisan' ||
          ctx.domain === 'apparel_textiles' ||
          /artisan|craft|handloom|potter|tailor|carpent|coir|bamboo|weaver/i.test(ctx.categoryText),
      },
      {
        id: 'unorganised_self_employed',
        label: 'Age 18+ operating on a self-employment basis in the unorganised sector',
        autoMatched: true,
        defaultMet: !['private limited', 'public limited', 'llp'].some((s) => ctx.legal.includes(s)),
      },
      {
        id: 'no_family_govt_loan',
        label: 'Neither applicant nor immediate family has availed PMEGP, PM SVANidhi, or MUDRA in past 5 years',
        autoMatched: false,
        defaultMet: false,
      },
    ],
  },
};

function buildSchemeEvaluationContext(business = {}, complianceRecords = []) {
  const domain = String(business.domain || '').toLowerCase();
  const categoryText = `${business.category || ''} ${business.subdomain || ''} ${business.productsAndServices || ''}`.toLowerCase();
  const stage = String(business.stage || '').toLowerCase();
  const legal = String(business.legalStructure || '').toLowerCase();
  const hasUdyam = Array.isArray(complianceRecords)
    ? complianceRecords.some(
        (rec) =>
          String(rec.requirementId || rec.id || '').includes('udyam') &&
          ['completed', 'verified', 'submitted'].includes(String(rec.status || '').toLowerCase())
      )
    : false;
  return { domain, categoryText, stage, legal, hasUdyam };
}

function evaluateSchemeFit(scheme, ctx, overrides = null) {
  const rule = SCHEME_ELIGIBILITY_RULES[scheme.id];
  if (!rule) {
    return {
      domainMatched: true,
      criteria: [],
      metCount: 0,
      totalCount: 0,
      verdict: 'conditional',
      documents: [],
    };
  }
  const domainMatched =
    rule.matchedDomains.includes('all') ||
    rule.matchedDomains.includes(ctx.domain) ||
    scheme.sector.toLowerCase().includes('all') ||
    ctx.categoryText.split(/[\s&/,]+/).some((word) => word.length > 3 && scheme.sector.toLowerCase().includes(word));

  const criteria = rule.getCriteria(ctx).map((item) => ({
    ...item,
    met: overrides && Object.prototype.hasOwnProperty.call(overrides, item.id) ? Boolean(overrides[item.id]) : item.defaultMet,
  }));
  const metCount = criteria.filter((c) => c.met).length;
  const totalCount = criteria.length;
  const verdict =
    metCount === totalCount && domainMatched
      ? 'eligible'
      : metCount >= Math.max(1, totalCount - 1)
      ? 'conditional'
      : 'not_eligible';

  return {
    domainMatched,
    criteria,
    metCount,
    totalCount,
    verdict,
    documents: rule.documents || [],
  };
}

export function SchemesAndLoans() {
  const { language, workspace, updateWorkspace, business, activeBusiness, showNotice } = useFounder();
  const copy = getFounderWorkspaceCopy(language);
  const [schemeId, setSchemeId] = useState(GOVERNMENT_SCHEMES[0]?.id || '');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [reviewingScheme, setReviewingScheme] = useState(null);
  const [reviewChecks, setReviewChecks] = useState({});
  const trackerSectionRef = useRef(null);
  const applications = workspace.loanApplications || [];
  const savedReviews = workspace.schemeEligibilityReviews || {};

  const evalCtx = useMemo(
    () =>
      buildSchemeEvaluationContext(
        {
          ...business,
          domain: activeBusiness?.domain || business.domain,
          subdomain: activeBusiness?.subdomain || business.subdomain,
          category: activeBusiness?.category || business.category,
          stage: activeBusiness?.stage || business.stage,
          legalStructure: activeBusiness?.legal_structure || business.legalStructure,
        },
        workspace.complianceRecords || []
      ),
    [activeBusiness, business, workspace.complianceRecords]
  );

  const schemes = useMemo(() => {
    const search = query.trim().toLowerCase();
    return GOVERNMENT_SCHEMES.filter((scheme) => {
      if (!search) return true;
      return `${scheme.name} ${scheme.sector} ${scheme.stage} ${scheme.eligibility}`
        .toLowerCase()
        .includes(search);
    });
  }, [query]);

  const openEligibilityReview = (scheme) => {
    const saved = savedReviews[scheme.id]?.checks || null;
    const evaluation = evaluateSchemeFit(scheme, evalCtx, saved);
    const initialChecks = {};
    evaluation.criteria.forEach((c) => {
      initialChecks[c.id] = c.met;
    });
    setReviewChecks(initialChecks);
    setReviewingScheme(scheme);
  };

  const missingSchemeProfileFields = useMemo(() => {
    const missing = [];
    const name = String(business.name || activeBusiness?.business_name || '').trim();
    if (!name || /^not specified/i.test(name)) missing.push('Business Name');
    if (!evalCtx.domain && !evalCtx.categoryText.trim()) missing.push('Business Domain / Category');
    if (!business.legalStructure && !activeBusiness?.legal_structure) missing.push('Legal Structure');
    if (!business.turnoverBand) missing.push('Turnover Band');
    return missing;
  }, [activeBusiness, business.legalStructure, business.name, business.turnoverBand, evalCtx.categoryText, evalCtx.domain]);

  const activeReviewEvaluation = useMemo(() => {
    if (!reviewingScheme) return null;
    return evaluateSchemeFit(reviewingScheme, evalCtx, reviewChecks);
  }, [evalCtx, reviewChecks, reviewingScheme]);

  const saveEligibilityReview = (scheme, evaluation) => {
    const verdictLabel =
      evaluation.verdict === 'eligible'
        ? copy.eligibleVerdict || 'Likely eligible'
        : evaluation.verdict === 'conditional'
        ? copy.conditionalVerdict || 'Check conditions'
        : copy.notEligibleVerdict || 'Not likely eligible';

    updateWorkspace({
      schemeEligibilityReviews: {
        ...savedReviews,
        [scheme.id]: {
          verdict: evaluation.verdict,
          verdictLabel,
          metCount: evaluation.metCount,
          totalCount: evaluation.totalCount,
          checks: { ...reviewChecks },
          reviewedAt: new Date().toISOString(),
        },
      },
    });
    showNotice?.(`Saved eligibility review for ${scheme.name}: ${verdictLabel} (${evaluation.metCount}/${evaluation.totalCount}).`);
  };

  const handleTrackReviewedScheme = () => {
    if (!reviewingScheme || !activeReviewEvaluation) return;
    saveEligibilityReview(reviewingScheme, activeReviewEvaluation);
    setSchemeId(reviewingScheme.id);
    if (!notes.trim()) {
      setNotes(`Eligibility check: ${activeReviewEvaluation.metCount}/${activeReviewEvaluation.totalCount} criteria confirmed`);
    }
    setReviewingScheme(null);
    window.setTimeout(() => {
      trackerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const handleAddApplication = (event) => {
    event.preventDefault();
    const selectedScheme = GOVERNMENT_SCHEMES.find((scheme) => scheme.id === schemeId);
    const requestedAmount = Number(amount);
    if (!selectedScheme || !Number.isFinite(requestedAmount) || requestedAmount <= 0) {
      setError(copy.validAmount);
      return;
    }

    updateWorkspace({
      loanApplications: [
        {
          id: generateId('loan'),
          schemeId: selectedScheme.id,
          schemeName: selectedScheme.name,
          requestedAmount,
          notes: notes.trim(),
          status: 'Planning',
          createdAt: new Date().toISOString()
        },
        ...applications
      ]
    });
    setAmount('');
    setNotes('');
    setError('');
  };

  const updateApplication = (id, updates) => {
    updateWorkspace({
      loanApplications: applications.map((application) =>
        application.id === id ? { ...application, ...updates } : application
      )
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader title={copy.schemesTitle} subtitle={copy.schemesSubtitle} />
      <div className="flex items-start gap-2 rounded-xl border border-[#DCE4DD] bg-[#F7F8F5] p-4 text-xs leading-relaxed text-[#5B6B62]">
        <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-[#315C49]" />
        <p>{copy.schemeDisclaimer}</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#789783]" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={`${inputClass} pl-9`}
          placeholder={copy.searchSchemes}
        />
      </div>

      <section className="grid gap-4 lg:grid-cols-2">
        {schemes.map((scheme) => {
          const saved = savedReviews[scheme.id];
          const previewEval = evaluateSchemeFit(scheme, evalCtx, saved?.checks || null);
          const badgeVariant = saved
            ? saved.verdict === 'eligible'
              ? 'primary'
              : saved.verdict === 'conditional'
              ? 'warning'
              : 'danger'
            : previewEval.domainMatched
            ? 'primary'
            : 'warning';
          const badgeText = saved
            ? `${saved.verdictLabel} (${saved.metCount}/${saved.totalCount})`
            : previewEval.domainMatched
            ? copy.schemeMatch
            : copy.noMatch;

          return (
            <article key={scheme.id} className="flex flex-col justify-between rounded-xl border border-[#DCE4DD] bg-white p-5">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="max-w-xl font-semibold text-[#24332B]">{scheme.name}</h2>
                  <button
                    type="button"
                    onClick={() => openEligibilityReview(scheme)}
                    className="cursor-pointer transition-opacity hover:opacity-85 focus:outline-none"
                    title={copy.eligibilityChecklistTitle || 'Review eligibility'}
                  >
                    <StatusBadge variant={badgeVariant}>{badgeText}</StatusBadge>
                  </button>
                </div>
                <p className="mt-2 text-xs text-[#5B6B62]">{scheme.sector} · {scheme.stage}</p>
                <p className="mt-3 text-sm leading-relaxed text-[#24332B]">{scheme.support}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#5B6B62]">
                  <strong>{copy.eligibility}:</strong> {scheme.eligibility}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5ECE6] pt-3">
                <button
                  type="button"
                  onClick={() => openEligibilityReview(scheme)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#315C49]/30 bg-[#E8EFE9] px-3 py-1.5 text-xs font-semibold text-[#315C49] transition hover:bg-[#E8EFE9]/70 cursor-pointer"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  <span>{saved ? (copy.recheckEligibility || 'Re-check eligibility') : (copy.noMatch || 'Review eligibility')}</span>
                </button>
                <a
                  href={scheme.portalUrl || scheme.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#315C49] underline"
                >
                  {copy.officialPortal}<ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </article>
          );
        })}
      </section>

      <Modal
        open={Boolean(reviewingScheme)}
        onClose={() => setReviewingScheme(null)}
        title={reviewingScheme ? reviewingScheme.name : (copy.eligibilityChecklistTitle || 'Scheme Eligibility Review')}
        subtitle={copy.eligibilityProfileNote}
        maxWidth="max-w-2xl"
      >
        {reviewingScheme && activeReviewEvaluation && (
          <div className="space-y-4">
            {missingSchemeProfileFields.length > 0 && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
              >
                <div>
                  <p className="font-semibold">Some business profile fields are missing:</p>
                  <p className="mt-0.5">{missingSchemeProfileFields.join(', ')}. Complete Business Profile for tighter scheme matching.</p>
                </div>
                <Link
                  to="/founder/business"
                  onClick={() => setReviewingScheme(null)}
                  className="shrink-0 rounded-lg bg-[#315C49] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#264939]"
                >
                  Update Business Profile
                </Link>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE4DD] bg-[#F7F8F5] p-3.5">
              <div className="text-xs text-[#5B6B62]">
                <p className="font-semibold text-[#24332B]">
                  {business.name || activeBusiness?.business_name || copy.business} · {business.category || activeBusiness?.category || 'General'}
                </p>
                <p className="mt-0.5">
                  {business.legalStructure || 'Sole Proprietorship'} · {business.stage || 'Early'} · {business.turnoverBand || 'Under ₹12L'}
                </p>
              </div>
              <StatusBadge
                variant={
                  activeReviewEvaluation.verdict === 'eligible'
                    ? 'primary'
                    : activeReviewEvaluation.verdict === 'conditional'
                    ? 'warning'
                    : 'danger'
                }
              >
                {activeReviewEvaluation.verdict === 'eligible'
                  ? (copy.eligibleVerdict || 'Likely eligible')
                  : activeReviewEvaluation.verdict === 'conditional'
                  ? (copy.conditionalVerdict || 'Check conditions')
                  : (copy.notEligibleVerdict || 'Not likely eligible')}{' '}
                ({activeReviewEvaluation.metCount}/{activeReviewEvaluation.totalCount})
              </StatusBadge>
            </div>

            <div className="space-y-2">
              {activeReviewEvaluation.criteria.map((criterion) => (
                <label
                  key={criterion.id}
                  className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs cursor-pointer transition-colors ${
                    criterion.met
                      ? 'border-[#315C49]/40 bg-[#F4FAF6]'
                      : 'border-amber-300 bg-amber-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(criterion.met)}
                    onChange={() =>
                      setReviewChecks((prev) => ({
                        ...prev,
                        [criterion.id]: !criterion.met,
                      }))
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#315C49] cursor-pointer"
                  />
                  <div className="flex-1 space-y-1">
                    <span className="font-medium text-[#24332B]">{criterion.label}</span>
                    {criterion.autoMatched && (
                      <span className="ml-2 inline-block rounded bg-[#E8EFE9] px-1.5 py-0.5 text-[10px] font-semibold text-[#315C49]">
                        {copy.autoMatchedLabel || 'From profile'}
                      </span>
                    )}
                  </div>
                </label>
              ))}
            </div>

            {activeReviewEvaluation.documents.length > 0 && (
              <div className="rounded-xl border border-[#DCE4DD] bg-white p-3.5">
                <p className="text-xs font-semibold text-[#24332B]">
                  {copy.requiredDocuments || 'Typical documents required'}
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#5B6B62]">
                  {activeReviewEvaluation.documents.map((doc) => (
                    <li key={doc}>{doc}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5ECE6] pt-3">
              <a
                href={reviewingScheme.portalUrl || reviewingScheme.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#315C49] underline"
              >
                {copy.officialPortal}<ExternalLink className="h-3 w-3" />
              </a>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    saveEligibilityReview(reviewingScheme, activeReviewEvaluation);
                    setReviewingScheme(null);
                  }}
                  className={secondaryBtnClass}
                >
                  {copy.saveReview || 'Save review result'}
                </button>
                <button
                  type="button"
                  onClick={handleTrackReviewedScheme}
                  className={primaryBtnClass}
                >
                  <span>{copy.trackThisScheme || 'Use in Application Tracker'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <section ref={trackerSectionRef} className="rounded-xl border border-[#DCE4DD] bg-white p-5">
        <h2 className="mb-4 font-semibold text-[#24332B]">{copy.applicationTracker}</h2>
        <form onSubmit={handleAddApplication} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label={copy.chooseScheme} required>
            <select value={schemeId} onChange={(event) => setSchemeId(event.target.value)} className={inputClass}>
              {GOVERNMENT_SCHEMES.map((scheme) => (
                <option key={scheme.id} value={scheme.id}>{scheme.name}</option>
              ))}
            </select>
          </FormField>
          <FormField label={copy.requestedAmount} required>
            <input type="number" min="1" value={amount} onChange={(event) => setAmount(event.target.value)} className={inputClass} />
          </FormField>
          <FormField label={copy.applicationNotes}>
            <input value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass} />
          </FormField>
          <div className="flex items-end">
            <button type="submit" className={`${primaryBtnClass} w-full`}>{copy.addApplication}</button>
          </div>
          {error && <p role="alert" className="text-xs text-rose-700 sm:col-span-2 lg:col-span-4">{error}</p>}
        </form>
        <div className="mt-4 space-y-3">
          {applications.length === 0 ? (
            <p className="rounded-lg bg-[#F7F8F5] p-4 text-sm text-[#5B6B62]">{copy.noApplications}</p>
          ) : applications.map((application) => (
            <article key={application.id} className="grid gap-3 rounded-lg border border-[#E5ECE6] p-4 md:grid-cols-[1fr_180px_1fr] md:items-center">
              <div>
                <h3 className="text-sm font-semibold text-[#24332B]">{application.schemeName}</h3>
                <p className="mt-1 text-xs text-[#5B6B62]">
                  {formatCurrency(application.requestedAmount)} · {formatDate(application.createdAt?.slice(0, 10))}
                </p>
              </div>
              <select
                value={application.status}
                onChange={(event) => updateApplication(application.id, { status: event.target.value })}
                className={inputClass}
                aria-label={`${copy.applicationStatus}: ${application.schemeName}`}
              >
                {APPLICATION_STATUSES.map((status) => (
                  <option key={status} value={status}>{appStatusLabel(status, copy)}</option>
                ))}
              </select>
              <input
                value={application.notes || ''}
                onChange={(event) => updateApplication(application.id, { notes: event.target.value })}
                className={inputClass}
                placeholder={copy.applicationNotes}
                aria-label={`${copy.applicationNotes}: ${application.schemeName}`}
              />
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

const NAV_GROUPS = [
  {
    id: 'workspace',
    label: 'Workspace',
    items: [
      { path: 'dashboard', fullPath: '/founder/dashboard', labelKey: 'nav.overview', icon: LayoutDashboard },
      { path: 'business', fullPath: '/founder/business', labelKey: 'nav.business', icon: Building2 }
    ]
  },
  {
    id: 'operations',
    label: 'Operations',
    items: [
      { path: 'inventory', fullPath: '/founder/inventory', labelKey: 'nav.inventory', icon: Package },
      { path: 'stock', fullPath: '/founder/stock', labelKey: 'nav.stock', icon: ArrowLeftRight },
      { path: 'sales', fullPath: '/founder/sales', labelKey: 'nav.sales', icon: ShoppingBag },
      { path: 'expenses', fullPath: '/founder/expenses', labelKey: 'nav.expenses', icon: Receipt },
      { path: 'orders', fullPath: '/founder/orders', directLabel: 'Incoming Orders', icon: Truck }
    ]
  },
  {
    id: 'growth',
    label: 'Insights',
    items: [
      { path: 'analytics', fullPath: '/founder/analytics', labelKey: 'nav.analytics', icon: TrendingUp }
    ]
  },
  {
    id: 'resources',
    label: 'Compliance & Funding',
    items: [
      { path: 'compliance', fullPath: '/founder/compliance', workspaceKey: 'complianceTitle', icon: ClipboardCheck },
      { path: 'funding', fullPath: '/founder/funding', workspaceKey: 'schemesTitle', icon: Landmark }
    ]
  }
];

function FounderShell() {
  const { notice, dismissNotice, summary, clearAllData, language, t } = useFounder();
  const { t: ti } = useTranslation();
  const copy = getFounderWorkspaceCopy(language);
  const location = useLocation();
  const navigate = useNavigate();
  const basePath = location.pathname.startsWith('/founder-hub') ? '/founder-hub' : '/founder';

  const allNavItems = useMemo(() => NAV_GROUPS.flatMap((g) => g.items), []);

  const handleClearData = () => {
    if (window.confirm(t('shell.clearConfirm'))) {
      clearAllData();
    }
  };

  // Safe back navigation: never sends authenticated users back to /login or /register
  const handleBack = () => {
    const pathname = location.pathname.replace(/\/+$/, '');
    const isRootHub = pathname === '/founder-hub' || pathname === '/founder' || pathname === '/founder/dashboard' || pathname === '/founder-hub/dashboard';
    const fromPath = location.state?.from;
    const isSafeFrom =
      typeof fromPath === 'string' &&
      fromPath.startsWith('/') &&
      !fromPath.startsWith('/login') &&
      !fromPath.startsWith('/register');

    if (!isRootHub) {
      navigate('/founder-hub');
      return;
    }
    if (isSafeFrom) {
      navigate(fromPath);
      return;
    }
    navigate('/');
  };

  return (
    <div className="w-full text-[#24332B] flex flex-col gap-5">
      {/* Compact Workspace Top Bar: Back Arrow + Wrapping Section Tabs (no clipping/scrollbar) */}
      <div className="bg-white border border-[#DCE4DD] rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 flex items-start gap-2.5 shadow-xs">
        <button
          type="button"
          onClick={handleBack}
          title={ti('common.backToDashboard')}
          aria-label={ti('common.backToDashboard')}
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCE4DD] bg-[#F7F8F5] text-[#24332B] hover:bg-[#E8EFE9] hover:border-[#789783] hover:text-[#315C49] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315C49]/40"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <nav
          className="flex-1 min-w-0 flex flex-wrap items-center gap-1"
          aria-label="Founder Hub workspace navigation"
        >
          {allNavItems.map((item) => {
            const Icon = item.icon;
            const showLowBadge = item.path === 'inventory' && summary.lowStockProducts.length > 0;
            const label = item.directLabel || (item.workspaceKey ? copy[item.workspaceKey] : t(item.labelKey));
            const targetTo = item.path === 'dashboard' ? basePath : `${basePath}/${item.path}`;

            return (
              <NavLink
                key={item.path}
                to={targetTo}
                end={item.path === 'dashboard'}
                title={label}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315C49]/35 ${
                    isActive
                      ? 'bg-[#315C49] text-white shadow-xs'
                      : 'text-[#3A4B41] hover:bg-[#E8EFE9] hover:text-[#24332B]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? 'text-white' : 'text-[#789783]'
                      }`}
                    />
                    <span>{label}</span>
                    {showLowBadge && (
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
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

        <button
          type="button"
          onClick={handleClearData}
          title={t('shell.clearData')}
          aria-label={t('shell.clearData')}
          className="mt-0.5 hidden sm:inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCE4DD] text-[#5B6B62] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main Content Area (Full Width) */}
      <main className="flex-1 min-w-0 w-full">
        {notice && (
          <div
            role="status"
            className={`mb-5 px-4 py-2.5 rounded-lg border text-sm flex items-center justify-between gap-2 ${
              notice.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-[#E8EFE9] border-[#789783]/60 text-[#24332B]'
            }`}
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
          <Route index element={<FounderOverview />} />
          <Route path="dashboard" element={<FounderOverview />} />
          <Route path="business" element={<BusinessProfile />} />
          <Route path="inventory" element={<InventoryManagement />} />
          <Route path="stock" element={<StockMovement />} />
          <Route path="sales" element={<SalesManagement />} />
          <Route path="expenses" element={<FounderSmartExpensesRoute />} />
          <Route path="analytics" element={<FounderDailyProfitRoute />} />
          <Route path="compliance" element={<ComplianceAndDocuments />} />
          <Route path="funding" element={<SchemesAndLoans />} />
          <Route path="*" element={<FounderOverview />} />
        </Routes>
      </main>
    </div>
  );
}

/**
 * Single drop-in entry point for Udyora's Founder Business Management Module.
 * Mount at `/founder/*` inside the shared React Router configuration.
 */
function FounderSmartExpensesRoute() {
  const { activeBusiness, activeBusinessLoading, expenses, refreshExpenses, showNotice } = useFounder();
  return (
    <div className="space-y-4">
      <QuickDailyExpenseSection
        activeBusiness={activeBusiness}
        expenses={expenses}
        onExpenseAdded={refreshExpenses}
        showNotice={showNotice}
      />
      <SmartExpenseManagement
        activeBusiness={activeBusiness}
        activeBusinessLoading={activeBusinessLoading}
        onExpensesChanged={refreshExpenses}
        showNotice={showNotice}
      />
    </div>
  );
}

function FounderDailyProfitRoute() {
  const { activeBusiness, activeBusinessLoading } = useFounder();
  return (
    <DailyProfitAnalytics
      activeBusiness={activeBusiness}
      activeBusinessLoading={activeBusinessLoading}
    />
  );
}

export default function FounderDashboard() {
  const { currentUser } = useApp();

  return (
    <FounderProvider key={currentUser.id}>
      <FounderShell />
    </FounderProvider>
  );
}

// Named exports in case the host app mounts individual screens directly.
