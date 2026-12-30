# Luma Store 1.1.0 · Local release report

**Scope** · Independent English-language portfolio demonstration. One warehouse, USD, fictional customers and simulated payments. The public Pages site serves the browser sandbox only. [Inventory of files](MANIFEST.txt) · [Test output](docs/test-results.txt) · [Lighthouse sample](docs/lighthouse.json).

## Acceptance evidence

Windows x64, Node 24.24.0, pnpm 11.25.0, Next.js 16.5.3, PostgreSQL 17.12. The clean working copy used a frozen offline install from the local package cache, a separate data directory and credentials, and a production build. The verification run included a guarded reset and startup. The restart test used the other isolated local demo with its normal service stopped.

| Scenario | Observed result |
|---|---|
| Lost checkout receipt | Playwright let the last-unit order commit and dropped the response. Reload recovered the same checkout and payment succeeded. |
| Archived item | The guest and manager still saw Block Chair in Walnut after deactivation. The order carries a line snapshot. |
| Lost stock receipt | The browser dropped a successful adjustment response. A retry after reload produced one audit record and one quantity change. |
| Last unit | 100 concurrent function calls through a ten-connection pool obtained one hold and 99 conflicts. Identical checkout requests reused one order. This measures contention in the local database layer, not HTTP throughput. |
| Business rules | Rejected invalid quantities, stale prices, bad events, forbidden transitions and expired guest links. Verified atomic rollback, integer cents, shipping threshold, decline, retry, duplicate success, expiry, late review and cancellation. |
| Recovery | Delayed settlement survived browser reload and a separate server stop/start. Manager session survived a restart and logout revoked access. |
| Storefront | 24 products, 36 SKU routes, four categories, separate galleries, filters, saved items, bag persistence, $350 mobile checkout, sold-out finish and price reconfirmation. Checked JSON-LD on ALDER-2 and 38 sitemap entries. |
| Manager | Tested fulfilment, history, confirmation, metrics, two pages, email search, date filtering and CSV download. The dashboard screenshot uses generated transactions over seven days. |
| Interaction | Two-buyer simulator verified decline, replay, expiry, late refund during another buyer’s hold and reset. Keyboard activation covered gallery, bag, checkout and manager in the sandbox. |
| Browser coverage | Edge Chromium and Playwright WebKit exercised navigation and collection flows at 360, 768 and 1440 px. Checkout, manager and network fault tests used Chromium. The static folder and single HTML file passed their own browser flows. |
| Accessibility | axe-core on five desktop sandbox views reported zero violations for the selected wcag2a, wcag2aa and wcag21aa tags. No document overflow at the three tested widths. This is partial automated coverage. |
| Performance | One mobile Lighthouse run against the local production home page scored 93 performance, 100 accessibility, 100 best practices and 100 SEO. A prior run scored 47 performance. The measurement is environment dependent. |
| Release | Verified health response, client secret scan and YAML parsing. Media includes a 90-second video and 18-second GIF. |

## Remaining validation

GitHub Actions built the Compose stack and passed the database and contention suites on Linux. [Latest workflow results](https://github.com/spqr2024/luma-store/actions/workflows/verify.yml) cover subsequent changes. The [hosted sandbox](https://spqr2024.github.io/luma-store/) passed the two-buyer, keyboard checkout and manager scenarios, plus the five-view accessibility and layout checks. Physical devices, a screen reader review and sustained production traffic remain untested. Review the remaining Lighthouse diagnostics on the intended host. The static build uses a browser simulation and offers no cross-device order sharing. The full service needs production authentication, transport, monitoring, payment integration and privacy controls before handling real customers. See [operations](docs/OPERATIONS.md).

## Code map

- app and public/images contain the storefront, product metadata, manager tools, interactive inventory exercise and sandbox.
- db and server.mjs implement the ledger, sessions, order and payment state transitions, API and worker.
- scripts and tests provide initialization, showcase generation, recording and verification.
- portfolio contains English presentation materials and a machine-readable project record.
