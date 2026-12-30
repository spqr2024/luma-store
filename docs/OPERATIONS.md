# API and inventory model

The demo uses same-origin JSON requests. Monetary fields are integer USD cents. API errors return a JSON error string. The browser uses hash routes for the catalogue filters and guest view. The signed guest token stays in the fragment and is sent to the API in the Authorization bearer header.

| Method and path | Access | Purpose |
|---|---|---|
| GET /health | Local | Check service and database availability |
| GET /catalog | Public | Flattened active SKU records with material, dimensions, price and available count |
| POST /orders | Guest | UUID key, name, email, address, method and items with sku, qty and last displayed price |
| POST /orders/recover | Guest | Original UUID and identical checkout data. Retrieve a receipt without creating an order |
| GET /orders/{id} | Guest token | Seven-day read access for the matching order |
| POST /orders/{id}/simulate | Guest token | Choose success, decline or delay via the mode field |
| POST /payments/demo/events | Simulator bearer only | Submit event UUID, attempt UUID, numeric order id, amount, USD currency and result |
| POST /admin/login | Manager password | Start an HTTP-only session with strict same-site policy |
| GET /admin | Manager session | Orders, stock and operational log |
| POST /admin | Manager session | Order id and state, or operation UUID, sku, nonzero delta and reason |
| POST /admin/logout | Manager session | Revoke the current session |

## Transaction boundaries

Available units equal on_hand minus reserved. Checkout serializes retries by key and locks affected SKUs in a stable order. The settlement worker uses a separate advisory lock. Deadlocks and serialization failures have bounded transaction retries. Requests with stale prices return a conflict. Duplicate checkout keys replay the receipt only for identical input. Order lines preserve sale details separately from the active catalogue. Stock adjustments require a unique operation ID and matching data on retries. One invalid item rolls back the entire hold.

A successful payment consumes the hold exactly once. A decline leaves it active. The delayed simulator stores the due attempt in PostgreSQL for 12 seconds. Expiry runs before delayed settlement at startup, on requests and in a two-second worker. Late success goes to review. The manager can close it with a simulated refund without restoring extra stock. A paid or packing order can be cancelled once. Shipped orders can only advance to delivered. Neither a customer return nor a real refund is implemented.

Inventory and operational history are visible to a single demo manager. Manager session digests live in PostgreSQL for one hour or until logout, including across a server restart. Anyone with the guest link can read that order until expiry. Do not expose private links or the test server. A production deployment needs isolated shop data, individual staff identities, external authentication, TLS, retention rules, rate controls and a verified provider integration. Orders and history use 12-row pages. Order export returns up to 5,000 matching records from the first page. Inventory and product listings are sized for this catalogue. Date filters use UTC creation time. The sales chart shows paid totals by order date. Current stock is independent of date filters.
