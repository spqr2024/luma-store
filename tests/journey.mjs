import { chromium } from "playwright";
import { pool, admin, manage } from "../db/store.mjs";
import { strict as assert } from "node:assert";
const base = "http://127.0.0.1:" + (process.env.PORT || 3180);
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.setDefaultTimeout(12000);
try {
  await page.goto(base + "/#shop");
  await page.waitForSelector("article");
  await page.locator(".filters select").last().selectOption("Lowest price");
  await page.waitForURL(/sort=/);
  assert.ok(
    (await page.locator("article").first().innerText()).includes("Halo Lamp"),
  );
  await page.locator(".filters select").last().selectOption("Name");
  await page.waitForURL(/sort=Name/);
  assert.ok(
    (await page.locator("article").first().innerText()).includes("Alder Chair"),
  );
  await page.locator("article").first().locator(".love").click();
  await page.reload();
  await page.click("header [aria-label=Saved]");
  await page.click("text=Move to bag");
  await page.waitForSelector(".empty");
  await page.click("header [aria-label=Bag]");
  await page.click("text=Remove");
  await page.waitForSelector(".empty");
  await page.evaluate(() =>
    localStorage.setItem(
      "luma-bag",
      JSON.stringify([{ sku: "FENN-1", qty: 20, price: 10000 }]),
    ),
  );
  await page.reload();
  await page.waitForSelector("text=Price changed");
  await page.click("text=Price changed");
  await page.waitForSelector("text=Adjust your bag");
  assert.equal(await page.locator("aside .cta").count(), 0);
  await page.click("text=Remove");
  console.log(
    "PASS sorting, saved persistence and transfer, price reconfirmation, shortage and removal",
  );
  await page.goto(base + "/#item/FENN-1");
  await page.click(".buy .cta");
  await page.click("header [aria-label=Bag]");
  await page.click('main aside a[href="#checkout"]');
  await page.click("[form=checkout]");
  await page.click("text=Delay response");
  await page.waitForSelector("text=Waiting for a simulated response");
  await page.reload();
  await page.waitForSelector("text=Order confirmed", { timeout: 25000 });
  const id = +page.url().split("track/")[1].split("/")[0];
  const d = await admin();
  assert.equal(d.orders.find((x) => x.id === id).state, "paid");
  await manage({ id, state: "cancelled" });
  await page.waitForSelector("text=refunded");
  console.log(
    "PASS persisted delayed payment, automatic settlement and refund status refresh",
  );
} finally {
  await browser.close();
  await pool.end();
}
