import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Package, Pencil, Plus, Receipt, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { useFounder } from './FounderContext.jsx';
import { EXPENSE_CATEGORIES, PRODUCT_CATEGORIES, formatCurrency, formatDate, todayISO } from './founderData.js';
import {
  EmptyState,
  FormField,
  Modal,
  PageHeader,
  StatusBadge,
  inputClass,
  primaryBtnClass,
  secondaryBtnClass
} from './FounderUI.jsx';

export function SalesManagement() {
  const { products, sales, customers, addProduct, addSale, deleteSale, t } = useFounder();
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

  const handleSubmit = (e) => {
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

    const res = addSale({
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

  return (
    <div>
      <PageHeader
        title={t('sales.title')}
        subtitle={t('sales.subtitle')}
        badge={`${formatCurrency(filteredTotal)}`}
      />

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
