import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2
} from 'lucide-react';
import { useFounder } from './FounderContext.jsx';
import { PRODUCT_CATEGORIES, formatCurrency, formatDate, todayISO } from './founderData.js';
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

const emptyProductForm = {
  name: '',
  category: PRODUCT_CATEGORIES[0],
  sellingPrice: '',
  quantity: '',
  minStockLevel: '10'
};

export function InventoryManagement() {
  const { products, addProduct, updateProduct, deleteProduct, t } = useFounder();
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

      {lowStockCount > 0 && (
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
