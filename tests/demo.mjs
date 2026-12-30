import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const url = process.env.AUDIT_URL || pathToFileURL("showcase/index.html").href;
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url + "#live");
  const click = async (s) => p.getByText(s, { exact: true }).first().click();
  const stock = async (...values) =>
    assert.deepEqual(
      (await p.locator(".ledger strong").allTextContents()).map(Number),
      values,
    );
  await click("Reserve last chair");
  await click("Reserve last chair");
  await stock(1, 1, 0);
  assert.match(await p.innerText(".feed"), /Not enough stock/);
  await p.screenshot({ path: "portfolio/live.jpg", quality: 93 });
  await click("Decline payment");
  await stock(1, 1, 0);
  await click("Retry payment");
  await click("Replay success event");
  await stock(0, 0, 0);
  await click("Cancel & refund");
  await stock(1, 0, 1);
  await click("Reserve last chair");
  await click("Advance 15 minutes");
  await p.locator(".duo aside").last().locator("button").click();
  await click("Send late success");
  await click("Resolve & refund");
  await stock(1, 1, 0);
  await click("Reset demo");
  await stock(1, 0, 1);
  console.log(
    "PASS two buyers, expiry, review during second hold, decline, replay, refund and reset",
  );
  await p.goto(url + "#shop");
  await p.waitForSelector("article");
  await p.waitForTimeout(650);
  await p.screenshot({ path: "portfolio/catalog.jpg", quality: 93 });
  await p.goto(url + "#item/ALDER-2");
  await p.waitForSelector(".buy");
  await p.waitForTimeout(600);
  await p.screenshot({ path: "portfolio/product.jpg", quality: 93 });
  const enter = async (selector) => {
    await p.focus(selector);
    await p.keyboard.press("Enter");
  };
  await enter(".primaryPic");
  await p.waitForSelector("dialog[open]");
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("Escape");
  await enter(".buy .cta");
  await enter("header [aria-label=Bag]");
  await enter('main aside a[href="#checkout"]');
  await enter("button[form=checkout]");
  await enter('button:text-is("Simulate success")');
  await p.waitForSelector("text=Order confirmed");
  await enter("footer a:last-child");
  await p.waitForSelector(".ticket");
  await enter('button:text-is("Mark packing")');
  await p.waitForSelector("text=Mark shipped");
  assert.deepEqual(errors, []);
  console.log(
    "PASS gallery, keyboard activation, sandbox checkout and manager",
  );
} finally {
  await b.close();
}
