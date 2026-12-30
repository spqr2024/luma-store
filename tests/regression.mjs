import { chromium } from "playwright";
import assert from "node:assert/strict";
import { pool } from "../db/store.mjs";
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const url = "http://127.0.0.1:" + (process.env.PORT || 3180) + "/";
const loss = async (r) => {
  if (r.request().method() === "POST") {
    const res = await r.fetch();
    assert.ok(res.ok());
    await r.abort("failed");
  } else await r.continue();
};
const q = async (sql) => (await pool.query(sql)).rows;
try {
  const p = await b.newPage({ viewport: { width: 360, height: 800 } });
  p.setDefaultTimeout(9000);
  await p.goto(url + "products/BLOCK-1");
  await p.click(".buy .cta");
  await p.click("header [aria-label=Bag]");
  await p.click('main aside a[href="#checkout"]');
  await p.route("**/orders", loss, { times: 1 });
  await p.click("button[form=checkout]");
  await p.waitForSelector(".recover");
  await p.reload();
  await p.waitForSelector("text=Simulate success");
  await p.click("text=Simulate success");
  await p.waitForSelector("text=Order confirmed");
  const number = Number(p.url().split("track/")[1].split("/")[0]);
  assert.equal(
    (await q("select count(*) n from reservation where sku='BLOCK-1'"))[0].n,
    "0",
  );
  console.log(
    "PASS last unit receipt recovered after network failure and reload",
  );
  await q("update variant set active=false where sku='BLOCK-1'");
  try {
    await p.reload();
    await p.waitForSelector("text=Order confirmed");
    assert.match(
      await p.innerText(".split"),
      /Block Chair[\s\S]*Walnut[\s\S]*Qty 1/,
    );
    const m = await b.newPage({ viewport: { width: 1440, height: 960 } });
    m.setDefaultTimeout(9000);
    await m.goto(url + "#manager");
    await m.fill("[name=password]", process.env.MANAGER_KEY);
    await m.click(".login button");
    await m.waitForSelector(".desk");
    assert.match(await m.innerText(".ticket"), /Block Chair[\s\S]*Walnut/);
    console.log("PASS archived SKU in both order views");
    m.on("dialog", (d) => d.accept());
    await m.click("text=Cancel & refund");
    await m.waitForSelector('.ticket .pill:text-is("cancelled")');
    await m.click('.ops button:text-is("Inventory")');
    await m.fill("[aria-label=Search]", "BLOCK-1");
    await m.waitForFunction(
      () => document.querySelectorAll(".inventory").length === 1,
    );
    await m.waitForTimeout(400);
    await m.fill("[name=delta]", "2");
    await m.fill("[name=reason]", "Lost response test");
    await m.click("text=Adjust");
    await m.route("**/admin", loss, { times: 1 });
    await m.click("text=Confirm change");
    await m.waitForSelector("text=Check and retry");
    await m.reload();
    await m.click("text=Check and retry");
    await m.waitForSelector("text=Adjustment recorded");
    assert.equal(
      (await q("select on_hand from inventory where sku='BLOCK-1'"))[0].on_hand,
      3,
    );
    assert.equal(
      (
        await q(
          "select count(*) n from audit where reason='Lost response test'",
        )
      )[0].n,
      "1",
    );
    console.log(
      "PASS stock adjustment survived a lost response and reload with a single movement",
    );
    await m.click("text=Overview");
    await m.waitForSelector(".metrics");
    await m.screenshot({ path: "portfolio/overview.jpg", quality: 92 });
    await m.click('button:text-is("Orders")');
    const download = m.waitForEvent("download");
    await m.click("text=Export CSV");
    assert.equal((await download).suggestedFilename(), "luma-orders.csv");
    console.log("PASS metrics and CSV");
  } finally {
    await q("update variant set active=true where sku='BLOCK-1'");
  }
} finally {
  await b.close();
  await pool.end();
}
