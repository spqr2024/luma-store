import { chromium } from "playwright";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool, checkout, simulate, catalog, admin } from "../db/store.mjs";
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
try {
  const stamp = Date.now(),
    products = (await catalog()).filter((p) => p.available >= 6);
  for (let i = 0; i < 13; i++) {
    const clock = () => stamp - (6 - Math.floor(i / 2)) * 86400000;
    const { sku, price } = products[i];
    const o = await checkout(
      {
        key: randomUUID(),
        name: "Sample " + (i + 1),
        email: "sample" + i + "@example.org",
        address: "Elm Studio",
        method: "Saturday",
        items: [{ sku, price, qty: i === 2 ? 5 : 1 }],
      },
      clock,
    );
    await simulate(o.id, o.token, "success", clock);
  }
  assert.equal((await admin({ page: 1 })).orders.length, 12);
  assert.ok((await admin({ page: 2 })).orders.length > 0);
  assert.ok((await admin({ query: "sample12@example.org" })).orders.length > 0);
  assert.ok(
    (
      await admin({
        from: new Date(stamp - 86400000).toISOString().slice(0, 10),
      })
    ).chart.length <= 2,
  );
  const p = await b.newPage({ viewport: { width: 1440, height: 1050 } });
  await p.goto("http://127.0.0.1:" + (process.env.PORT || 3180) + "/#manager");
  await p.fill("[name=password]", process.env.MANAGER_KEY);
  await p.click(".login button");
  await p.click('button:text-is("Overview")');
  await p.waitForSelector(".bar");
  await p.waitForTimeout(600);
  await p.screenshot({ path: "portfolio/overview.jpg", quality: 94 });
  console.log(
    "PASS two order pages, email search, UTC period and populated overview",
  );
} finally {
  await b.close();
  await pool.end();
}
