<div align="center">

# Luma Store

**Furniture shopping, guest checkout and inventory management**

[![Open storefront](https://img.shields.io/badge/Open_storefront-455235?style=for-the-badge)](https://spqr2024.github.io/luma-store/) [![Try Live Inventory](https://img.shields.io/badge/Try_live_inventory-805233?style=for-the-badge)](https://spqr2024.github.io/luma-store/#live) [![Watch the tour](https://img.shields.io/badge/90_second_tour-252824?style=for-the-badge)](https://github.com/spqr2024/luma-store/releases/download/v1.1.0/Luma-Store-1.1.mp4)

[![Luma Store · Shop the living edit](portfolio/cover.jpg)](https://spqr2024.github.io/luma-store/)

[![Acceptance tests](https://github.com/spqr2024/luma-store/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/spqr2024/luma-store/actions/workflows/verify.yml) · [Case study](portfolio/CASE.md) · [Download offline demo](https://github.com/spqr2024/luma-store/releases/download/v1.1.0/Luma-Store-Demo.html) · [Test evidence](PROJECT_STATUS.md) · [API](docs/OPERATIONS.md)

</div>

## Two shoppers. One chair.

What happens if a payment arrives after the last chair has been reserved by someone else? Luma gives the buyer a clear status and the store manager a record of every stock movement.

[![Watch the inventory walkthrough](portfolio/preview.gif)](https://spqr2024.github.io/luma-store/#live)

### Try it in a minute

1. **[Reserve the last chair](https://spqr2024.github.io/luma-store/#live)** with Buyer A. Try Buyer B and watch the available count.
2. Advance 15 minutes, reserve with B, then send A’s late payment. Resolve the refund. B keeps the reservation.
3. **[Shop the collection](https://spqr2024.github.io/luma-store/#shop)**, choose a finish and try a declined payment followed by a successful retry. Use the fictional details provided.
4. Open **[Manager](https://spqr2024.github.io/luma-store/#manager)** in the same tab to pack the order, record a delivery or export orders.

The public demo runs entirely in the browser. The full application uses **Next.js, TypeScript, Node.js and PostgreSQL**. Payments and fulfilment are simulated in both versions.

| [Collection](portfolio/catalog.jpg) | [Product details](portfolio/product.jpg) |
|:---:|:---:|
| [![Browse furniture](portfolio/catalog.jpg)](portfolio/catalog.jpg) | [![Choose a finish](portfolio/product.jpg)](portfolio/product.jpg) |
| [Order desk](portfolio/manager.jpg) | [Sales and stock](portfolio/overview.jpg) |
| [![Order management](portfolio/manager.jpg)](portfolio/manager.jpg) | [![Inventory and sales](portfolio/overview.jpg)](portfolio/overview.jpg) |

## What the backend protects

| Situation | Verified behaviour |
|---|---|
| Two orders want the same unit | In a local test with 100 concurrent checkout calls, one secured the hold and 99 received a conflict. |
| The checkout response is lost | Reloading recovers the original receipt, even after the last unit becomes unavailable. |
| A finish leaves the catalogue | Past orders retain the original name, finish, quantity and agreed price. |
| A manager retries a stock change | The adjustment has one operation ID and produces one ledger entry. |
| The service restarts during payment | PostgreSQL retains the pending attempt. The worker resumes settlement on startup. |

[Read the transaction model](docs/OPERATIONS.md) · [Inspect the regression tests](tests/regression.mjs) · [See the local results](docs/test-results.txt)

## Run locally

### Browser showcase

With Node 24 and pnpm 11.25.0 installed, run the following commands.

```sh
pnpm install --frozen-lockfile
pnpm run showcase
pnpm run preview
```

Open [Live Inventory Demo](http://127.0.0.1:3181/#live). Reserve with A and try B. Advance time, reserve with B and resolve A’s late charge. Check that B still holds one chair. For a whole purchase, browse the shop, pay in the simulator, then open Manager from the footer in the same tab.

The build also generates **.local/Luma-Store-Demo.html** for offline use. The showcase directory can be served under a static host subpath over HTTPS. Only publish the contents of that directory for a static demo. The browser version uses session storage for orders and stock, local storage for the shortlist, bag and recently viewed items, and no server credentials. Use the footer reset to start over. The Live Inventory exercise has its own independent reset.

### Full application

The local Node service and PostgreSQL implement transactional inventory, manager authentication and a persistent payment worker. All payments are simulated. Only use fictional contact details.

## Try a complete order

1. [Open the local store](http://127.0.0.1:3180/) after setup. Filter by oak and choose the Alder chair in Smoked oak.
2. Put two chairs and one Halo lamp in your bag. The subtotal is $325. Delivery brings the total to $350.
3. Use the prefilled fictional contact and address. Simulate a decline and retry successfully. Copy the private guest link if you want to follow the order in another browser.
4. Sign in through [Manager](http://127.0.0.1:3180/#manager) using the generated MANAGER_KEY from your own .env. Find the order, start packing and either cancel with a simulated refund or ship and deliver. Inspect Inventory and History.


## Quick start on Windows x64

Use a short, writable project path with Node 24.24.0 and pnpm 11.25.0. Run these commands from the project root. Use a separate terminal for each long-running process.

```powershell
pnpm install --frozen-lockfile
pnpm run setup
pnpm run database
```

Leave PostgreSQL running. In a second terminal run the following commands.

```powershell
pnpm run seed
pnpm run build
pnpm start
```

The local database uses port 55441 and stores data in .local/pg. The server listens on 127.0.0.1 port 3180. Stop the server before the database with Ctrl+C. Later starts only need the database and start commands unless the code changes. Never share .env, .local or guest URLs.

## Compose alternative

Use a separate checkout with Docker Compose v2 and Node for the initial secret generation. GitHub Actions exercises Compose on Linux. The native setup above was verified on Windows.

```sh
node scripts/init.mjs
docker compose config -q
docker compose up --build
```

The database stays inside the Compose network. Stop with `docker compose down`. Keep the volume and .env together for subsequent runs.

## Verification and reset

The browser suites replace local portfolio screenshots. The performance test writes a local mobile Lighthouse summary. Use a dedicated demo with no other users. The tests create orders and change inventory. The business suite advances its own clock to test expiry and can expire existing demo orders.

```powershell
# Native database running, schema seeded, server stopped
pnpm test
node tests/load.mjs
pnpm run reset --confirm-demo
# Requires a production build and free port 3193
node tests/restart.mjs
pnpm run reset --confirm-demo
# Start the built server separately before the next commands
pnpm exec playwright install webkit
pnpm run e2e
node tests/journey.mjs
node tests/regression.mjs
node tests/dashboard.mjs
node tests/performance.mjs
# Generate the browser showcase and run its preview in a separate terminal
node tests/demo.mjs
node tests/audit.mjs
```

Edge is used on Windows. Set BROWSER_CHANNEL to chromium and install Playwright Chromium and WebKit on Linux. For Compose use `docker compose exec -T shop node tests/business.mjs` for database checks. Run the browser suite from the host after installing dependencies and building the client for its secret scan.

Reset only a disposable database. The native command above recreates the luma schema in luma_demo. It requires an explicit flag, a demo environment and a local database. Also clear the browser's site data to remove saved items, the bag and guest history. Authentication sessions expire in one hour or on sign-out. Sessions survive a process restart.

## Architecture

```mermaid
flowchart LR
    A[Next.js storefront] --> B[Node API]
    M[Manager session] --> B
    B --> C[(PostgreSQL)]
    B --> D[Payment simulator]
    D --> C
    T[Expiry and delayed event worker] --> C
```

React and TypeScript render the storefront and operator desk. A single Node process serves Next.js and the JSON API, with PostgreSQL handling atomic inventory changes. The included demo uses an English storefront, USD cents, one simulated delivery zone and one warehouse. Product images are original AI-generated illustrations of fictional items. Each finish has its own gallery. Set SITE_URL before building to change the metadata and sitemap origin. Regenerate the static catalogue with node scripts/catalog.mjs after fixture changes.

There is no real payment processing, notification service, courier, customer account or public database. Use fictional names and example.org email addresses only. For public hosting, restrict writes or isolate each demo and reset its data. See [operational boundaries](docs/OPERATIONS.md) before deployment.

[Changes](CHANGELOG.md) / [Security](SECURITY.md) / [Development](CONTRIBUTING.md) / [Assets](THIRD_PARTY.md) / [License](LICENSE)
