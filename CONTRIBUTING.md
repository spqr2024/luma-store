# Development

Use the pinned toolchain and an isolated PostgreSQL demo. Follow [setup and tests](README.md). Keep money in integer cents. Check stock and transitions on the server. Add regression coverage for every change involving retries, refunds or inventory.

When changing the fixture collection, run node scripts/catalog.mjs, compare app/catalog.json with the seed, rebuild both targets and check all corresponding images. Review mobile and desktop layouts and test keyboard navigation. Keep credentials, real contacts, browser traces, logs and generated build directories out of commits. Use fictional data in screenshots.

Document the tested environment and any unverified paths. Do not deploy from a contribution branch.
