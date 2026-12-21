import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  STORAGE_KEYS,
  createEmptyData,
  generateId,
  loadFromStorage,
  saveToStorage,
  todayISO
} from './founderData.js';

import {
  LANGUAGE_STORAGE_KEY,
  LANGUAGES,
  translateKey,
  translateWithGoogleAPI
} from './founderI18n.js';

const FounderContext = createContext(null);

export function FounderProvider({ children }) {
  const emptyState = useMemo(() => createEmptyData(), []);

  const [language, setLanguageState] = useState(() => {
    const saved = loadFromStorage(LANGUAGE_STORAGE_KEY, 'en');
    return LANGUAGES.some((l) => l.code === saved) ? saved : 'en';
  });
  const [business, setBusiness] = useState(() => loadFromStorage(STORAGE_KEYS.business, emptyState.business));
  const [products, setProducts] = useState(() => loadFromStorage(STORAGE_KEYS.products, emptyState.products));
  const [movements, setMovements] = useState(() => loadFromStorage(STORAGE_KEYS.movements, emptyState.movements));
  const [sales, setSales] = useState(() => loadFromStorage(STORAGE_KEYS.sales, emptyState.sales));
  const [expenses, setExpenses] = useState(() => loadFromStorage(STORAGE_KEYS.expenses, emptyState.expenses));
  const [customers, setCustomers] = useState(() => loadFromStorage(STORAGE_KEYS.customers, emptyState.customers));
  const [notice, setNotice] = useState(null);
  const noticeTimerRef = useRef(null);

  useEffect(() => saveToStorage(STORAGE_KEYS.business, business), [business]);
  useEffect(() => saveToStorage(STORAGE_KEYS.products, products), [products]);
  useEffect(() => saveToStorage(STORAGE_KEYS.movements, movements), [movements]);
  useEffect(() => saveToStorage(STORAGE_KEYS.sales, sales), [sales]);
  useEffect(() => saveToStorage(STORAGE_KEYS.expenses, expenses), [expenses]);
  useEffect(() => saveToStorage(STORAGE_KEYS.customers, customers), [customers]);
  useEffect(() => {
    saveToStorage(LANGUAGE_STORAGE_KEY, language);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const setLanguage = useCallback((nextLang) => {
    if (LANGUAGES.some((l) => l.code === nextLang)) {
      setLanguageState(nextLang);
    }
  }, []);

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

  const updateBusiness = useCallback(
    (nextProfile) => {
      setBusiness({ ...nextProfile });
      showNotice('Business profile saved.');
    },
    [showNotice]
  );

  // INVENTORY CRUD
  const addProduct = useCallback(
    (productInput) => {
      const qty = Math.max(0, Number(productInput.quantity) || 0);
      const newProduct = {
        id: generateId('prod'),
        name: productInput.name.trim(),
        category: productInput.category.trim(),
        sellingPrice: Number(productInput.sellingPrice) || 0,
        quantity: qty,
        minStockLevel: Math.max(0, Number(productInput.minStockLevel) || 0)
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
      return newProduct;
    },
    [showNotice]
  );

  const updateProduct = useCallback(
    (productId, updates) => {
      const existing = products.find((p) => p.id === productId);
      if (!existing) return;

      const trimmedName = updates.name.trim();
      const nextQty = Math.max(0, Number(updates.quantity) || 0);
      const diff = nextQty - existing.quantity;

      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId
            ? {
                ...p,
                name: trimmedName,
                category: updates.category.trim(),
                sellingPrice: Number(updates.sellingPrice) || 0,
                quantity: nextQty,
                minStockLevel: Math.max(0, Number(updates.minStockLevel) || 0)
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
    },
    [products, showNotice]
  );

  const deleteProduct = useCallback(
    (productId) => {
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      showNotice('Product deleted from inventory.');
    },
    [showNotice]
  );

  // STOCK MOVEMENT (automatically updates product quantity)
  const recordStockMovement = useCallback(
    ({ productId, type, quantity, date, note }) => {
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
        // adjusted can be positive or negative
        if (target.quantity + rawQty < 0) {
          return { ok: false, error: `Adjustment would reduce stock below zero (${target.quantity} available).` };
        }
        delta = rawQty;
        storedQty = rawQty;
      }

      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, quantity: p.quantity + delta } : p))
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
      return { ok: true };
    },
    [products, showNotice]
  );

  // SALES (automatically deducts inventory, logs stock movement, and updates/creates customer)
  const addSale = useCallback(
    (saleInput) => {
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
      let resolvedCustomerId = null;

      if (trimmedName || trimmedMobile) {
        const existingCustomer = customers.find(
          (c) =>
            (trimmedMobile && c.mobile && c.mobile.replace(/\D/g, '') === trimmedMobile.replace(/\D/g, '')) ||
            (trimmedName && c.name.toLowerCase() === trimmedName.toLowerCase())
        );

        if (existingCustomer) {
          resolvedCustomerId = existingCustomer.id;
        } else {
          const newCust = {
            id: generateId('cust'),
            name: trimmedName || `Customer (${trimmedMobile})`,
            mobile: trimmedMobile || '—'
          };
          resolvedCustomerId = newCust.id;
          setCustomers((prev) => [newCust, ...prev]);
        }
      }

      const sale = {
        id: generateId('sale'),
        productId: product.id,
        productName: product.name,
        quantity: qty,
        sellingPrice: price,
        total: qty * price,
        date: saleInput.date || todayISO(),
        saleType: saleInput.saleType === 'distributor' ? 'distributor' : 'direct',
        customerId: resolvedCustomerId,
        customerName: trimmedName || 'Walk-in Customer',
        customerMobile: trimmedMobile || ''
      };

      setSales((prev) => [sale, ...prev]);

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
          date: sale.date,
          note: `${sale.saleType === 'distributor' ? 'Distributor order' : 'Direct sale'}${trimmedName ? ` – ${trimmedName}` : ''}`
        },
        ...prev
      ]);

      showNotice(`Sale recorded & ${qty} unit(s) deducted from "${product.name}".`);
      return { ok: true, sale };
    },
    [products, customers, showNotice]
  );

  const deleteSale = useCallback(
    (saleId) => {
      const target = sales.find((s) => s.id === saleId);
      if (!target) return;

      setSales((prev) => prev.filter((s) => s.id !== saleId));

      // Restore stock if the product still exists
      const prodExists = products.some((p) => p.id === target.productId);
      if (prodExists) {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === target.productId ? { ...p, quantity: p.quantity + target.quantity } : p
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
      }

      showNotice('Sale removed and stock restored.');
    },
    [sales, products, showNotice]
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
    setBusiness(fresh.business);
    setProducts(fresh.products);
    setMovements(fresh.movements);
    setSales(fresh.sales);
    setExpenses(fresh.expenses);
    setCustomers(fresh.customers);
    showNotice('All local data cleared.');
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

  const value = {
    business,
    products,
    movements,
    sales,
    expenses,
    customers,
    summary,
    notice,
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
