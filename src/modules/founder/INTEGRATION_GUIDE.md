# Udyora Founder Module – Integration Guide (for Kaviya)

Copy the folder `src/modules/founder/` directly into the shared Udyora React + Vite app.  
You do **not** need to replace `App.jsx`, `main.jsx`, `index.css`, or `tailwind.config.js` — all module styles use explicit Tailwind arbitrary hex classes matching the Udyora design system.

## 1. Required Packages

Ensure these packages exist in the shared `package.json`:

- `react` & `react-dom`
- `react-router-dom`
- `lucide-react`
- `recharts`
- `tailwindcss`

## 2. Module Files (`src/modules/founder/`)

8 self-contained screen/state files + i18n helper + logo asset:

1. `FounderDashboard.jsx` — Main entry component (sidebar shell, language switcher, toast notices, nested `<Routes>`)
2. `FounderContext.jsx` — Shared state provider + `useFounder()` hook with `localStorage` persistence & language state
3. `founderData.js` — Constants, empty initial state, `localStorage` helpers, currency/date formatters
4. `founderI18n.js` — Built-in English, Tamil (`ta`), Telugu (`te`), Kannada (`kn`), and Hindi (`hi`) translations + optional Google Translation API helper
5. `FounderUI.jsx` — Shared minimal UI primitives (`PageHeader`, `StatCard`, `StatusBadge`, `EmptyState`, `Modal`, `FormField`)
6. `FounderOverviewAndProfile.jsx` — `FounderOverview`, `BusinessProfile`
7. `InventoryAndStock.jsx` — `InventoryManagement`, `StockMovement`
8. `SalesAndExpenses.jsx` — `SalesManagement`, `ExpenseManagement`
9. `AnalyticsAndCustomers.jsx` — `ProfitAnalytics`, `CustomerRecords`
10. `udyora-icon.png` — Transparent brand icon (`#315C49`) extracted from the official Udyora logo

## 3. Connect in Shared `App.jsx` (Recommended)

Mount `FounderDashboard` once on `/founder/*`:

```jsx
import { Route, Routes } from 'react-router-dom';
import FounderDashboard from './modules/founder/FounderDashboard.jsx';

// Inside your existing <Routes>:
<Route path="/founder/*" element={<FounderDashboard />} />
```

This automatically activates all 8 reserved routes:

| Route | Component | Purpose |
| --- | --- | --- |
| `/founder/dashboard` | `FounderOverview` | KPIs, sales chart, low-stock alerts, recent transactions, quick access |
| `/founder/business` | `BusinessProfile` | View, edit, and save business profile |
| `/founder/inventory` | `InventoryManagement` | Add/edit/delete products, search, filters, low-stock badges |
| `/founder/stock` | `StockMovement` | Record added/sold/adjusted stock with movement history |
| `/founder/sales` | `SalesManagement` | Record direct/distributor sales (auto-deducts stock & logs movement) |
| `/founder/expenses` | `ExpenseManagement` | Add/edit/delete expenses with category filter |
| `/founder/analytics` | `ProfitAnalytics` | Daily/weekly/monthly profit charts & direct vs distributor breakdown |
| `/founder/customers` | `CustomerRecords` | Customer directory, mobile numbers, linked purchase history & totals |

## 4. Storage & Backend Note

- The module starts with a **clean, empty state** (no preloaded sample/demo records). All user-entered data is stored in browser `localStorage` under keys prefixed with `udyora_founder_*_v3`.
- Built as a **common workspace for any entrepreneur** (retail, handmade, food, apparel, wellness, services, B2B, or digital products). Product categories support both universal presets and custom user-entered categories.
- **Multi-language support**: Built-in instant translations for **English**, **Tamil (`தமிழ்`)**, **Telugu (`తెలుగు`)**, **Kannada (`ಕನ್ನಡ`)**, and **Hindi (`हिन्दी`)** saved in `localStorage` (`udyora_founder_lang_v1`). For optional live Google Cloud Translation API calls on dynamic text, set `VITE_GOOGLE_TRANSLATE_API_KEY` in `.env.local` (see `.env.example`).
- **No MySQL or backend API is connected** in this module. To connect a backend later, replace the state updaters inside `FounderContext.jsx` with API calls.
