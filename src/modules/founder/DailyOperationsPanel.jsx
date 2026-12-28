import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Calculator,
  Calendar,
  CheckCircle2,
  ChefHat,
  Clock,
  Fuel,
  History,
  Layers,
  Package,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import { apiRequest, getAccessToken } from '../../services/apiClient.js';

const RECIPE_UNITS = ['grams', 'kg', 'ml', 'litres', 'packets', 'pieces', 'box'];
const QUICK_CATEGORIES = [
  { id: 'petrol', label: 'Petrol / Fuel' },
  { id: 'delivery', label: 'Delivery travel' },
  { id: 'transportation', label: 'Transportation' },
  { id: 'packaging', label: 'Packaging (immediate use)' },
  { id: 'repairs', label: 'Small repairs' },
  { id: 'other', label: 'Other daily expense' },
];
const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank Transfer'];

const inputCls =
  'w-full rounded-lg border border-[#DCE4DD] bg-white px-3 py-2 text-sm text-[#24332B] placeholder:text-[#8A988F] focus:border-[#315C49] focus:outline-none focus:ring-2 focus:ring-[#315C49]/20';
const primaryBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#315C49] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#183D32] cursor-pointer disabled:opacity-50';
const secondaryBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DCE4DD] bg-white px-3.5 py-2 text-sm font-medium text-[#24332B] transition-colors hover:bg-[#F7F1E5] cursor-pointer disabled:opacity-50';

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatINR(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function MigrationNotice({ missingTables = [] }) {
  if (!missingTables || missingTables.length === 0) return null;
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#B6A078]/60 bg-[#F7F1E5] px-4 py-3 text-xs text-[#24332B]">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#8A7348]" />
      <div>
        <p className="font-semibold text-[#183D32]">
          Database setup pending for daily tracking tables
        </p>
        <p className="mt-0.5 text-[#5B6B62]">
          Run <code className="rounded bg-white px-1 py-0.5">supabase/daily_tracking_migration.sql</code> in{' '}
          <strong>Supabase Dashboard → SQL Editor</strong> to enable persistence for:{' '}
          {missingTables.join(', ')}.
        </p>
      </div>
    </div>
  );
}

// =============================================================================
// 1. DAILY MORNING STOCK ENTRY (Opening + Added - Sold - Outflows = Closing)
// =============================================================================
export function DailyOpeningStockSection({ activeBusiness, onStockUpdated, showNotice }) {
  const { t } = useTranslation();
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [rows, setRows] = useState([]);
  const [movements, setMovements] = useState([]);
  const [inputs, setInputs] = useState({});
  const [correctionNote, setCorrectionNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [schemaReady, setSchemaReady] = useState(true);
  const [auditProduct, setAuditProduct] = useState(null);

  const loadStock = useCallback(async () => {
    if (!getAccessToken() || !activeBusiness?.business_id) {
      setRows([]);
      setMovements([]);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest(`/daily/stock?date=${selectedDate}`);
      setSchemaReady(res.schemaReady !== false);
      const list = Array.isArray(res.products) ? res.products : [];
      setRows(list);
      setMovements(Array.isArray(res.movements) ? res.movements : []);
      const nextInputs = {};
      list.forEach((p) => {
        nextInputs[p.product_id] =
          p.opening_stock !== null && p.opening_stock !== undefined
            ? String(p.opening_stock)
            : String(p.previous_closing_stock ?? 0);
      });
      setInputs(nextInputs);
    } catch (err) {
      showNotice?.(err?.message || 'Unable to load daily stock.', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeBusiness?.business_id, selectedDate]);

  useEffect(() => {
    loadStock();
  }, [loadStock]);

  const handleSaveAll = async (e) => {
    e.preventDefault();
    if (rows.length === 0) return;
    setSaving(true);
    try {
      const entries = rows.map((p) => ({
        productId: p.product_id,
        openingStock: Math.max(0, Number(inputs[p.product_id]) || 0),
        note: correctionNote.trim(),
      }));
      await apiRequest('/daily/stock/opening', {
        method: 'POST',
        body: JSON.stringify({
          date: selectedDate,
          correctionNote: correctionNote.trim(),
          entries,
        }),
      });
      setCorrectionNote('');
      showNotice?.(`Morning opening stock saved for ${selectedDate}.`);
      await loadStock();
      await onStockUpdated?.();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to save opening stock.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!activeBusiness) return null;

  return (
    <div className="mb-6 space-y-4 rounded-xl border border-[#DCE4DD] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E8EFE9] text-[#315C49]">
            <Calendar className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#24332B]">
              {t('daily.openingTitle', 'Daily Morning Opening Stock')}
            </h2>
            <p className="text-xs text-[#5B6B62]">
              {t('daily.closingFormula', 'Opening Stock + Stock Added − Sold − Outflows = Closing Stock')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-lg border border-[#DCE4DD] bg-[#FAF8F2] px-3 py-1.5 text-xs font-medium text-[#24332B]"
          />
          <button
            type="button"
            onClick={loadStock}
            className="rounded-lg border border-[#DCE4DD] p-1.5 text-[#315C49] hover:bg-[#E8EFE9] cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {!schemaReady && (
        <MigrationNotice missingTables={['daily_stock_records', 'stock_movements']} />
      )}

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[#DCE4DD] bg-[#FAF8F2] p-5 text-center text-xs text-[#5B6B62]">
          Add products in Inventory below to record morning opening stock for{' '}
          <strong>{activeBusiness.business_name}</strong>.
        </p>
      ) : (
        <form onSubmit={handleSaveAll} className="space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5ECE6] bg-[#FAF8F2] text-[11px] uppercase tracking-wider text-[#5B6B62]">
                <tr>
                  <th className="px-3 py-2.5">Product</th>
                  <th className="px-3 py-2.5 text-right">Prev. Closing</th>
                  <th className="px-3 py-2.5 text-right">Opening Qty</th>
                  <th className="px-3 py-2.5 text-right">Added / Prod.</th>
                  <th className="px-3 py-2.5 text-right">Sold</th>
                  <th className="px-3 py-2.5 text-right">Outflows</th>
                  <th className="px-3 py-2.5 text-right">Closing Stock</th>
                  <th className="px-3 py-2.5 text-right">Entry / Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE]">
                {rows.map((p) => {
                  const openVal = Number(inputs[p.product_id] ?? p.opening_stock ?? 0) || 0;
                  const liveClosing =
                    openVal + p.stock_added - p.quantity_sold - p.other_outflows;
                  return (
                    <tr key={p.product_id} className="hover:bg-[#FAF8F2]/60">
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-[#24332B]">{p.product_name}</p>
                        <p className="text-[11px] text-[#6B7A71]">
                          {p.unit}
                          {p.unit_cost ? ` • Cost ₹${p.unit_cost}/unit` : ''}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs text-[#5B6B62]">
                        {p.previous_closing_stock}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={inputs[p.product_id] ?? ''}
                          onChange={(e) =>
                            setInputs((prev) => ({ ...prev, [p.product_id]: e.target.value }))
                          }
                          className="w-24 rounded-lg border border-[#DCE4DD] bg-white px-2.5 py-1.5 text-right text-sm font-medium text-[#183D32] focus:border-[#315C49] focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs font-medium text-[#315C49]">
                        +{p.stock_added}
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs text-[#24332B]">
                        −{p.quantity_sold}
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs text-[#5B6B62]">
                        −{p.other_outflows}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-semibold ${
                          liveClosing < 0
                            ? 'text-rose-700'
                            : liveClosing < 5
                            ? 'text-[#8A7348]'
                            : 'text-[#183D32]'
                        }`}
                      >
                        {liveClosing} {p.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {p.entry_time ? (
                          <button
                            type="button"
                            onClick={() => setAuditProduct(p)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#E8EFE9] px-2 py-1 text-[10px] font-medium text-[#315C49] hover:bg-[#DCE7DE] cursor-pointer"
                            title="View entry timestamp & audit history"
                          >
                            <History className="h-3 w-3" />
                            {new Date(p.entry_time).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#8A988F]">Not entered</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="text"
              value={correctionNote}
              onChange={(e) => setCorrectionNote(e.target.value)}
              placeholder="Optional note / reason for correction (saved in audit log)"
              className={`${inputCls} sm:max-w-md`}
            />
            <button type="submit" disabled={saving || !schemaReady} className={primaryBtn}>
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : t('daily.saveOpening', 'Save Morning Opening Stock')}
            </button>
          </div>
        </form>
      )}

      {/* Daily Stock Movement History */}
      {movements.length > 0 && (
        <div className="border-t border-[#EDF1EE] pt-3">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#5B6B62]">
            Stock Movements on {selectedDate}
          </h3>
          <div className="max-h-48 overflow-y-auto space-y-1.5">
            {movements.map((m) => (
              <div
                key={m.movement_id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FAF8F2] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#E8EFE9] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#315C49]">
                    {m.movement_type}
                  </span>
                  <span className="font-medium text-[#24332B]">{m.product_name}</span>
                  <span className="text-[#5B6B62]">{m.note}</span>
                </div>
                <span
                  className={`font-semibold ${
                    Number(m.quantity) >= 0 ? 'text-[#315C49]' : 'text-[#8A7348]'
                  }`}
                >
                  {Number(m.quantity) > 0 ? `+${m.quantity}` : m.quantity} {m.unit}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Audit Modal */}
      {auditProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-3 rounded-xl border border-[#DCE4DD] bg-white p-5 shadow-lg">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#24332B]">
                Audit Trail — {auditProduct.product_name} ({selectedDate})
              </h3>
              <button
                type="button"
                onClick={() => setAuditProduct(null)}
                className="text-xs font-medium text-[#5B6B62] hover:text-[#24332B] cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="max-h-60 space-y-2 overflow-y-auto">
              {(auditProduct.audit_log || []).map((log, i) => (
                <div key={i} className="rounded-lg border border-[#E5ECE6] bg-[#FAF8F2] p-2.5 text-xs">
                  <p className="font-semibold text-[#183D32]">
                    {log.action === 'opening_entry' ? 'Initial Opening Entry' : 'Opening Correction'}
                  </p>
                  <p className="text-[#5B6B62]">
                    {log.previous_opening !== null && log.previous_opening !== undefined
                      ? `${log.previous_opening} → ${log.new_opening}`
                      : `Set to ${log.new_opening}`}
                  </p>
                  {log.note && <p className="mt-0.5 text-[#24332B]">{log.note}</p>}
                  <p className="mt-0.5 text-[10px] text-[#8A988F]">
                    {new Date(log.timestamp).toLocaleString('en-IN')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// 2. PRODUCT RECIPES, UNIT PRODUCTION COST & PRODUCTION BATCHES
// =============================================================================
export function RecipesAndProductionSection({ activeBusiness, onBatchCreated, showNotice }) {
  const { t } = useTranslation();
  const [products, setProducts] = useState([]);
  const [rawMaterials, setRawMaterials] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [batches, setBatches] = useState([]);
  const [schemaReady, setSchemaReady] = useState(true);
  const [saving, setSaving] = useState(false);

  const [selectedProductId, setSelectedProductId] = useState('');
  const [batchSize, setBatchSize] = useState('20');
  const [ingredients, setIngredients] = useState([
    { material_id: '', quantity: '', unit: 'grams' },
  ]);

  const [prodBatchForm, setProdBatchForm] = useState({
    productId: '',
    quantityProduced: '20',
    transactionDate: todayISO(),
    notes: '',
  });

  const loadData = useCallback(async () => {
    if (!getAccessToken() || !activeBusiness?.business_id) return;
    try {
      const [recRes, batRes] = await Promise.all([
        apiRequest('/daily/recipes'),
        apiRequest('/daily/production'),
      ]);
      setSchemaReady(recRes.schemaReady !== false && batRes.schemaReady !== false);
      setProducts(recRes.products || []);
      setRawMaterials(recRes.rawMaterials || []);
      setRecipes(recRes.recipes || []);
      setBatches(batRes.batches || []);
      if (!selectedProductId && recRes.products?.[0]?.id) {
        setSelectedProductId(recRes.products[0].id);
        setProdBatchForm((prev) => ({ ...prev, productId: recRes.products[0].id }));
      }
    } catch (err) {
      showNotice?.(err?.message || 'Unable to load recipes & batches.', 'error');
    }
  }, [activeBusiness?.business_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Prefill recipe form when switching product
  const handleSelectRecipeProduct = (pid) => {
    setSelectedProductId(pid);
    const existing = recipes.find((r) => r.product_id === pid);
    if (existing) {
      setBatchSize(String(existing.batch_size || 1));
      setIngredients(
        (existing.ingredients || []).map((ing) => ({
          material_id: ing.material_id || '',
          quantity: String(ing.quantity || ''),
          unit: ing.unit || 'grams',
        }))
      );
    } else {
      setBatchSize('20');
      setIngredients([{ material_id: rawMaterials[0]?.material_id || '', quantity: '', unit: 'grams' }]);
    }
  };

  const handleSaveRecipe = async (e) => {
    e.preventDefault();
    const valid = ingredients.filter((i) => i.material_id && Number(i.quantity) > 0);
    if (!selectedProductId || valid.length === 0) {
      showNotice?.('Select a product and add at least one raw material with quantity.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest('/daily/recipes', {
        method: 'POST',
        body: JSON.stringify({
          productId: selectedProductId,
          batchSize: Number(batchSize) || 1,
          ingredients: valid.map((i) => ({
            material_id: i.material_id,
            quantity: Number(i.quantity),
            unit: i.unit,
          })),
        }),
      });
      showNotice?.(
        `Recipe saved! Unit production cost: ₹${res.recipe.unit_production_cost}/unit.`
      );
      await loadData();
      await onBatchCreated?.();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to save recipe.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordBatch = async (e) => {
    e.preventDefault();
    if (!prodBatchForm.productId || Number(prodBatchForm.quantityProduced) <= 0) {
      showNotice?.('Select a product and enter quantity produced.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest('/daily/production', {
        method: 'POST',
        body: JSON.stringify({
          productId: prodBatchForm.productId,
          quantityProduced: Number(prodBatchForm.quantityProduced),
          transactionDate: prodBatchForm.transactionDate,
          notes: prodBatchForm.notes,
        }),
      });
      showNotice?.(
        `Batch recorded! Cost ₹${res.batch.unit_cost}/unit • Finished stock now ${res.newFinishedStock}.`
      );
      setProdBatchForm((prev) => ({ ...prev, notes: '' }));
      await loadData();
      await onBatchCreated?.();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to record production batch.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!activeBusiness) return null;

  return (
    <div className="space-y-5">
      {!schemaReady && (
        <MigrationNotice missingTables={['product_recipes', 'production_batches']} />
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Define Recipe */}
        <form
          onSubmit={handleSaveRecipe}
          className="space-y-3 rounded-xl border border-[#DCE4DD] bg-white p-5"
        >
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-[#315C49]" />
            <h2 className="text-base font-semibold text-[#24332B]">
              {t('daily.recipeTitle', 'Product Recipe & Unit Cost')}
            </h2>
          </div>
          <p className="text-xs text-[#5B6B62]">
            Link raw materials (supports kg/grams, litres/ml, packets, pieces). Costs auto-update when purchase prices change.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              value={selectedProductId}
              onChange={(e) => handleSelectRecipeProduct(e.target.value)}
              className={inputCls}
            >
              <option value="">Select finished product...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.product_name} (₹{p.price})
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              step="1"
              value={batchSize}
              onChange={(e) => setBatchSize(e.target.value)}
              placeholder="Units produced per batch"
              className={inputCls}
            />
          </div>

          <div className="space-y-2">
            {ingredients.map((ing, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  value={ing.material_id}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, material_id: e.target.value } : row))
                    )
                  }
                  className={`${inputCls} col-span-5`}
                >
                  <option value="">Raw material...</option>
                  {rawMaterials.map((m) => (
                    <option key={m.material_id} value={m.material_id}>
                      {m.material_name} (₹{m.avg_unit_cost}/{m.unit})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={ing.quantity}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, quantity: e.target.value } : row))
                    )
                  }
                  placeholder="Qty"
                  className={`${inputCls} col-span-3`}
                />
                <select
                  value={ing.unit}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, unit: e.target.value } : row))
                    )
                  }
                  className={`${inputCls} col-span-3`}
                >
                  {RECIPE_UNITS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setIngredients((prev) =>
                      prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                    )
                  }
                  className="col-span-1 flex justify-center text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                setIngredients((prev) => [
                  ...prev,
                  { material_id: rawMaterials[0]?.material_id || '', quantity: '', unit: 'grams' },
                ])
              }
              className={secondaryBtn}
            >
              <Plus className="h-3.5 w-3.5" /> Add Ingredient
            </button>
            <button type="submit" disabled={saving || !schemaReady} className={primaryBtn}>
              <Save className="h-4 w-4" /> Save Recipe & Calculate
            </button>
          </div>
        </form>

        {/* Record Production Batch */}
        <form
          onSubmit={handleRecordBatch}
          className="space-y-3 rounded-xl border border-[#DCE4DD] bg-white p-5"
        >
          <div className="flex items-center gap-2">
            <ChefHat className="h-4 w-4 text-[#315C49]" />
            <h2 className="text-base font-semibold text-[#24332B]">
              {t('daily.productionTitle', 'Record Production Batch')}
            </h2>
          </div>
          <p className="text-xs text-[#5B6B62]">
            Automatically deducts raw materials from stock, adds finished units to Inventory, and preserves this batch&apos;s exact historical cost.
          </p>

          <select
            value={prodBatchForm.productId}
            onChange={(e) => setProdBatchForm({ ...prodBatchForm, productId: e.target.value })}
            className={inputCls}
          >
            <option value="">Select product to produce...</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.product_name}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min="1"
              step="1"
              value={prodBatchForm.quantityProduced}
              onChange={(e) =>
                setProdBatchForm({ ...prodBatchForm, quantityProduced: e.target.value })
              }
              placeholder="Quantity produced"
              className={inputCls}
            />
            <input
              type="date"
              value={prodBatchForm.transactionDate}
              onChange={(e) =>
                setProdBatchForm({ ...prodBatchForm, transactionDate: e.target.value })
              }
              className={inputCls}
            />
          </div>

          <input
            type="text"
            value={prodBatchForm.notes}
            onChange={(e) => setProdBatchForm({ ...prodBatchForm, notes: e.target.value })}
            placeholder="Batch notes (optional)"
            className={inputCls}
          />

          <button type="submit" disabled={saving || !schemaReady} className={`${primaryBtn} w-full`}>
            <Plus className="h-4 w-4" /> Record Production Batch
          </button>

          {/* Saved Recipe Unit Cost Cards */}
          {recipes.length > 0 && (
            <div className="mt-3 space-y-2 border-t border-[#EDF1EE] pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B6B62]">
                Current Unit Production Cost vs Selling Price
              </p>
              {recipes.map((r) => (
                <div
                  key={r.recipe_id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FAF8F2] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#24332B]">{r.product_name}</p>
                    <p className="text-[#5B6B62]">
                      Batch {r.batch_size}: {formatINR(r.live_total_cost)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-[#183D32]">
                      Cost: {formatINR(r.live_unit_cost)}/unit
                    </p>
                    {r.profit_per_unit !== null && (
                      <p
                        className={`text-[11px] font-medium ${
                          r.profit_per_unit >= 0 ? 'text-[#315C49]' : 'text-rose-700'
                        }`}
                      >
                        Profit before overhead: {formatINR(r.profit_per_unit)}/unit
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </form>
      </div>

      {/* Historical Production Batches */}
      {batches.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-[#DCE4DD] bg-white">
          <div className="border-b border-[#E5ECE6] px-4 py-3">
            <h3 className="text-sm font-semibold text-[#24332B]">
              Historical Production Batches (Cost Snapshots Preserved)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5ECE6] bg-[#FAF8F2] text-[11px] uppercase text-[#5B6B62]">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5 text-right">Produced</th>
                  <th className="px-4 py-2.5 text-right">Batch Cost</th>
                  <th className="px-4 py-2.5 text-right">Unit Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE]">
                {batches.map((b) => (
                  <tr key={b.batch_id}>
                    <td className="px-4 py-2.5 text-xs text-[#5B6B62]">{b.transaction_date}</td>
                    <td className="px-4 py-2.5 font-medium text-[#24332B]">{b.product_name}</td>
                    <td className="px-4 py-2.5 text-right">
                      {b.quantity_produced} {b.unit}
                    </td>
                    <td className="px-4 py-2.5 text-right">{formatINR(b.total_cost)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-[#183D32]">
                      {formatINR(b.unit_cost)}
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

// =============================================================================
// 3. QUICK DAILY EXPENSE ENTRY (Mobile-friendly Petrol, Delivery, Immediate Packaging)
// =============================================================================
export function QuickDailyExpenseSection({
  activeBusiness,
  expenses = [],
  onExpenseAdded,
  showNotice,
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    expenseName: '',
    category: 'petrol',
    amount: '',
    date: todayISO(),
    description: '',
    paymentMethod: 'Cash',
  });
  const [saving, setSaving] = useState(false);

  const today = todayISO();
  const todaysAdditional = useMemo(
    () =>
      (expenses || []).filter(
        (e) =>
          String(e.expense_date || e.date || '').slice(0, 10) === today &&
          (e.source_type === 'quick_daily' || e.frequency === 'daily') &&
          e.category_slug !== 'raw_materials'
      ),
    [expenses, today]
  );
  const todaysAdditionalTotal = todaysAdditional.reduce(
    (sum, e) => sum + (Number(e.amount) || 0),
    0
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.expenseName.trim() || Number(form.amount) <= 0) {
      showNotice?.('Enter an expense name and amount.', 'error');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/daily/expenses/quick', {
        method: 'POST',
        body: JSON.stringify({
          expenseName: form.expenseName.trim(),
          category: form.category,
          amount: Number(form.amount),
          date: form.date,
          description: form.description.trim(),
          paymentMethod: form.paymentMethod,
        }),
      });
      setForm({
        expenseName: '',
        category: 'petrol',
        amount: '',
        date: todayISO(),
        description: '',
        paymentMethod: 'Cash',
      });
      showNotice?.('Quick daily expense saved.');
      await onExpenseAdded?.();
    } catch (err) {
      showNotice?.(err?.message || 'Unable to save daily expense.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!activeBusiness) return null;

  return (
    <div className="mb-5 space-y-3 rounded-xl border border-[#DCE4DD] bg-[#FAF8F2] p-4">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Fuel className="h-4 w-4 text-[#315C49]" />
            <h2 className="text-sm font-semibold text-[#183D32]">
              {t('daily.quickExpenseTitle', 'Quick Daily Expense Entry')}
            </h2>
          </div>
          <span className="text-[11px] font-medium text-[#5B6B62]">
            Today&apos;s additional total: <strong className="text-[#183D32]">{formatINR(todaysAdditionalTotal)}</strong>
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-6">
          <input
            type="text"
            required
            value={form.expenseName}
            onChange={(e) => setForm({ ...form, expenseName: e.target.value })}
            placeholder="Expense name (e.g. Petrol)"
            className={`${inputCls} sm:col-span-2`}
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className={inputCls}
          >
            {QUICK_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
          <input
            type="number"
            min="1"
            step="0.01"
            required
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            placeholder="Amount (₹)"
            className={inputCls}
          />
          <select
            value={form.paymentMethod}
            onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
            className={inputCls}
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <button type="submit" disabled={saving} className={primaryBtn}>
            <Plus className="h-4 w-4" />
            {saving ? 'Saving...' : 'Add'}
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
          <input
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            className={inputCls}
          />
          <input
            type="text"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Short description / note (optional)"
            className={`${inputCls} sm:col-span-3`}
          />
        </div>
      </form>

      {todaysAdditional.length > 0 && (
        <div className="border-t border-[#E5ECE6] pt-3">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#5B6B62]">
            Today&apos;s Additional Expenses ({todaysAdditional.length})
          </p>
          <div className="space-y-1.5">
            {todaysAdditional.map((item) => (
              <div
                key={item.id || item.expense_id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5ECE6] bg-white px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[#183D32]">{item.expense_name || item.description}</span>
                  <span className="ml-2 text-[#5B6B62]">{item.category}</span>
                  {item.payment_method && (
                    <span className="ml-2 rounded bg-[#E8EFE9] px-1.5 py-0.5 text-[10px] font-medium text-[#315C49]">
                      {item.payment_method}
                    </span>
                  )}
                </div>
                <span className="font-semibold text-[#24332B]">{formatINR(item.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
