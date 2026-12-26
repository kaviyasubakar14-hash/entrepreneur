# Udhyora Mentor Connect & Distributor Connect — Integration Guide

Self-contained module location: `src/modules/network/` (9 source files).  
Uses Tailwind arbitrary color tokens (`#315C49`, `#789783`, `#E8EFE9`, `#F7F8F5`, `#FFFFFF`, `#24332B`) so it does **not** require modifying the host application's global CSS or `tailwind.config.js`.

> **Backward compatibility:** Visible branding uses **Udhyora**, **Udhyora Mentor Connect**, and **Udhyora Distributor Connect**. Existing internal identifiers (`ORDER_SYNC_EVENT = 'udyora:order-status-changed'` and `STORAGE_KEY = 'udyora_network_v1'`) are preserved so teammate listeners do not break.

## 1. Required Dependencies

- `react` (`^18.3.1`)
- `react-dom` (`^18.3.1`)
- `react-router-dom` (`^6.28.0`)
- `lucide-react` (`^0.460.0`)
- Tailwind CSS (`^3.4.x`)

## 2. Module Exports (`src/modules/network/index.jsx`)

- `NetworkModule` — route bundle for all 9 reserved routes (creates **no** extra `BrowserRouter`)
- `useNetworkState` — state & guarded mutation hook
- `NETWORK_ROUTES` — array of reserved absolute paths
- `ORDER_SYNC_EVENT` — `'udyora:order-status-changed'`

## 3. Route Mapping (for Kaviya)

Mount `NetworkModule` inside the main application's existing `<BrowserRouter>` **after** your own routes:

```jsx
import { Route, Routes } from 'react-router-dom';
import { NetworkModule } from './modules/network';

<Routes>
  {/* Kaviya's routes */}
  <Route path="/" element={<Home />} />
  {/* Udhyora Mentor Connect & Distributor Connect */}
  <Route
    path="/*"
    element={
      <NetworkModule
        currentUser={authUser}
        onOrderStatusChange={handleInventorySync}
        demoMode={false}
        withFallback={false}
      />
    }
  />
</Routes>
```

> **React Router v6 note:** Do **not** nest `<NetworkModule />` under `path="/mentor/*"` or `path="/distributor/*"`, because nested `<Routes>` strip the parent prefix. Mount at `path="/*"` (or as a sibling inside `<BrowserRouter>` with `withFallback={false}`).

Do **not** copy or overwrite the main application's `App.jsx`, `main.jsx`, `index.css`, or `package.json` from this standalone preview harness.

### Reserved routes

| Route | Component | Access / Behavior |
| :--- | :--- | :--- |
| `/mentor/discover` | `MentorDiscover` | Verified (`approved`) mentors only |
| `/mentor/profile` | `MentorProfile` | Public for verified mentors; edit + slot manager for owning mentor only |
| `/mentor/bookings` | `MentorWorkspace` (`bookings`) | Strict privacy: founder sees own bookings; mentor sees assigned requests |
| `/mentor/sessions` | `MentorWorkspace` (`sessions`) | Upcoming/completed sessions; one review per completed booking by owning founder |
| `/mentor/earnings` | `MentorWorkspace` (`earnings`) | Mentor payout estimate (or founder's own booking summary) |
| `/distributor/discover` | `DistributorDiscover` (`discover`) | Verified (`approved`) distributors & matched products only |
| `/distributor/profile` | `DistributorDiscover` (`profile`) | Edit mode & incoming enquiries restricted to owning distributor |
| `/distributor/orders` | `DistributorOrders` (`orders`) | Strict privacy: founder sees own orders; distributor sees assigned orders |
| `/distributor/order-history` | `DistributorOrders` (`history`) | Private order history with sync event IDs & payment status |

## 4. Required `currentUser` Object & Profile ID Mapping

Pass the authenticated user from Kaviya's auth context:

```js
// Founder
currentUser = {
  id: 'user-founder-101',
  name: 'Founder Name',
  business: 'Brand Name',
  email: 'founder@brand.com',
  role: 'founder',
};

// Mentor (mapped explicitly via mentorProfileId — NOT assumed equal to user.id)
currentUser = {
  id: 'user-mentor-123',
  name: 'Mentor Name',
  role: 'mentor',
  mentorProfileId: 'm1',
};

// Distributor (mapped explicitly via distributorProfileId)
currentUser = {
  id: 'user-dist-456',
  name: 'Contact Name',
  business: 'Company Name',
  role: 'distributor',
  distributorProfileId: 'd1',
};
```

- When `currentUser` is provided, `demoMode` defaults to `false`, hiding the demo role switcher and demo reset button.
- Verification status (`pending` | `approved` | `rejected`) must be approved by Kaviya's Admin/Backend module. Unapproved profiles do **not** appear in public discovery.

## 5. Data Structures

### Booking

```json
{
  "id": "BK-1001",
  "bookingId": "BK-1001",
  "founderId": "user-founder-1",
  "founderName": "Ananya Sundaram",
  "founderBusiness": "Kaveri Naturals",
  "mentorId": "m1",
  "mentorName": "Raghavendra Iyer",
  "date": "2026-12-23",
  "time": "10:00 AM",
  "topic": "Distributor margin planning",
  "notes": "",
  "sessionPrice": 1800,
  "status": "pending",
  "paymentStatus": "awaiting_backend",
  "review": null
}
```

Valid transitions: `pending → confirmed | rejected | cancelled`, `confirmed → completed | cancelled`. Rejected/cancelled bookings release their reserved slot.

### Order

```json
{
  "id": "ORD-2041",
  "orderId": "ORD-2041",
  "founderId": "user-founder-1",
  "founderName": "Ananya Sundaram",
  "founderBusiness": "Kaveri Naturals",
  "distributorId": "d1",
  "distributorName": "Kongu Fresh Distribution Co.",
  "items": [{ "productId": "p1", "sku": "KN-OIL-500", "name": "Cold-Pressed Coconut Oil (500 ml)", "quantity": 24, "unitPrice": 240, "unitLabel": "bottles" }],
  "totalAmount": 9560,
  "deliveryDistrict": "Coimbatore",
  "status": "pending",
  "stockSyncStatus": "awaiting_acceptance",
  "lastStockEventId": null,
  "paymentStatus": "awaiting_backend"
}
```

Valid transitions: `pending → accepted | rejected`, `accepted → dispatched | cancelled`, `dispatched → delivered`.

## 6. Inventory Synchronization Contract (for Madhu)

Event name: `ORDER_SYNC_EVENT` (`'udyora:order-status-changed'`). Also passed to optional prop `onOrderStatusChange(payload)`.

```json
{
  "eventId": "ORD-2042:accepted:RESERVE_OR_DEDUCT",
  "orderId": "ORD-2042",
  "distributorId": "d1",
  "previousStatus": "pending",
  "nextStatus": "accepted",
  "stockAction": "RESERVE_OR_DEDUCT",
  "items": [{ "productId": "p3", "sku": "KN-JAG-1KG", "quantity": 30 }],
  "timestamp": "2026-12-21T15:30:00.000Z",
  "source": "udyora-network-module"
}
```

| Transition | `stockAction` | Expected Inventory Handling |
| :--- | :--- | :--- |
| `pending → accepted` | `RESERVE_OR_DEDUCT` | Reserve/deduct SKU quantities once |
| `pending → rejected` | *(no event emitted)* | Do not deduct stock |
| `accepted → cancelled` | `RELEASE_STOCK` | Release previously reserved stock |
| `accepted → dispatched` | *(no event emitted)* | Do not deduct stock again |
| `dispatched → delivered` | *(no event emitted)* | Do not deduct stock a second time |

Deduplicate using `eventId` (`${orderId}:${nextStatus}:${stockAction}`). The Network module tracks `emittedStockEvents` to avoid re-emitting duplicates.

```js
import { ORDER_SYNC_EVENT } from './modules/network';

window.addEventListener(ORDER_SYNC_EVENT, (event) => {
  const { eventId, orderId, stockAction, items } = event.detail;
  // Ignore if eventId was already processed
});
```

## 7. Payment Integration Status (Razorpay)

Razorpay is **not connected** in this prototype. All bookings and orders remain `awaiting_backend` (`Pending backend integration`).

Required backend endpoints:
- `POST /api/payments/razorpay/create-order`
- `POST /api/payments/razorpay/verify` (HMAC signature verification)
- `POST /api/payments/razorpay/webhook`
- `POST /api/payments/razorpay/refund`

Environment variables reserved for future use: `VITE_RAZORPAY_KEY_ID`, `VITE_API_BASE_URL`.  
No card details or Razorpay secrets are stored in frontend code or `localStorage`.
