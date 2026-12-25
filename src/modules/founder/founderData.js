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
  customers: 'udyora_founder_customers_v3'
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
