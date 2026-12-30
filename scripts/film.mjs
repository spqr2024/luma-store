import { chromium } from "playwright";
import fs from "node:fs";
if (fs.existsSync(".env")) process.loadEnvFile();
const base = "http://127.0.0.1:" + (process.env.PORT || 3180);
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const size = { width: 1600, height: 900 };
const ctx = await browser.newContext({
  viewport: size,
  recordVideo: { dir: ".local/video", size },
});
const page = await ctx.newPage();
const click = async (s) => page.locator(s).first().click();
const show = async (text, ms = 5100, top = 0) => {
  await page.evaluate(
    ({ text, top }) => {
      window.scrollTo(0, top);
      let el = document.getElementById("caption");
      if (!el) {
        el = document.createElement("div");
        el.id = "caption";
        document.body.append(el);
      }
      el.style.cssText =
        'position:fixed;bottom:23px;left:50%;transform:translateX(-50%);background:#22281f;color:#fffdf3;padding:14px 28px;border-radius:5px;z-index:50;font:500 22px "Manrope Variable",sans-serif;white-space:nowrap;pointer-events:none;box-shadow:0 8px 20px #16160033;border-left:5px solid #c4cd92';
      el.textContent = text;
    },
    { text, top },
  );
  await page.waitForTimeout(ms);
};
page.setDefaultTimeout(9000);
try {
  await page.goto(base);
  await page.waitForSelector(".hero");
  await show(
    "Luma Store    /    Furniture shopping, guest checkout and stock management",
  );
  await click(".labLink");
  await page.waitForSelector(".duo");
  await click("text=Reserve last chair");
  await click("text=Reserve last chair");
  await show("One chair. Buyer A holds it. Buyer B cannot take it.", 4100);
  await click("text=Decline payment");
  await show("A decline keeps the reservation active.", 3300);
  await click("text=Retry payment");
  await click("text=Replay success event");
  await show(
    "Even when the payment event repeats, stock drops only once.",
    4100,
  );
  await click("text=Cancel & refund");
  await show("Refunding the order makes the chair available again.", 3300);
  await page.goto(base + "/#home");
  await click(".hero .cta");
  await page.waitForSelector(".filters");
  await page.locator(".filters select").first().selectOption("Oak");
  await page.waitForURL(/material=Oak/);
  await show(
    "01    Filter the collection by material. Share the filtered URL.",
    5200,
    180,
  );
  await click("article .photo a");
  await click(".gallery > div button:nth-child(3)");
  await show("Inspect the joinery and check the dimensions.", 4200, 100);
  await click('.tabs a:has-text("Smoked oak")');
  await show(
    "Choose a finish. Each SKU has its own price and stock.",
    5100,
    100,
  );
  await click(".buy .cta");
  await click("[aria-label=Bag]");
  await click("[aria-label=Increase]");
  await show("Two Alder chairs at $120 each. A bag does not reserve stock.");
  await click("nav a:nth-child(5)");
  await page.waitForSelector("article");
  await page
    .locator("article")
    .filter({ hasText: "Halo Lamp" })
    .locator("button.quick")
    .click();
  await show("Add the $85 Halo lamp.", 3900, 200);
  await click("[aria-label=Bag]");
  await page.waitForSelector('main aside a[href="#checkout"]');
  await show(
    "02    $325 in goods + $25 delivery = $350. Shipping is free from $500.",
    5600,
    110,
  );
  await click('main aside a[href="#checkout"]');
  await page.waitForSelector("#checkout");
  await show(
    "Use a fictional address and test email. No account or card required.",
    5000,
    155,
  );
  await click("[form=checkout]");
  await page.waitForSelector("text=Simulate decline");
  await show(
    "PostgreSQL holds all three units for 15 minutes in one transaction.",
    5200,
    110,
  );
  await click("text=Simulate decline");
  await page.waitForSelector("text=Payment declined.");
  await show(
    "03    Declined. The reservation remains available for another attempt.",
    4900,
    110,
  );
  await click("text=Simulate success");
  await page.waitForSelector("text=Order confirmed");
  const number = (await page.innerText(".split h3")).match(/LM-\d+/)[0];
  await show(
    "Payment accepted. Each unit is deducted once. The guest link lasts seven days.",
    5900,
    80,
  );
  const auth = await ctx.request.post(base + "/admin/login", {
    data: { password: process.env.MANAGER_KEY },
  });
  if (!auth.ok()) throw Error("Local demo sign-in failed");
  await click("footer a:last-child");
  await page.waitForSelector(".desk");
  await show(
    "04    Manager view    /    Check open work and reservations.",
    4400,
  );
  await page.fill("[aria-label=Search]", number);
  await show("Find the order by number and verify the payment.", 4500, 230);
  await click("text=Mark packing");
  await page.waitForSelector("text=Mark shipped");
  await show(
    "Packing started. Cancellation with a simulated refund is still possible.",
    5200,
    250,
  );
  await click("text=Mark shipped");
  await page.waitForSelector("text=Mark delivered");
  await show("After shipment, cancellation is blocked.", 4200, 250);
  await click('button:text-is("Inventory")');
  await page.fill("[aria-label=Search]", "ALDER-2");
  await show(
    "05    Find the sold finish. Record a delivery of two units.",
    4200,
  );
  await page.fill("[name=delta]", "2");
  await page.fill("[name=reason]", "Studio restock");
  await click("text=Adjust");
  await click("text=Confirm change");
  await page.waitForSelector("text=Adjustment recorded");
  await show("The ledger now includes the delivery.", 4100);
  await click('button:text-is("History")');
  await page.waitForSelector(".entry");
  await show(
    "Every adjustment records the operator, SKU, time and reason.",
    5400,
    235,
  );
  await click('button:text-is("Overview")');
  await page.waitForSelector(".metrics");
  await show(
    "Review sales, outstanding orders and low stock in one place.",
    4300,
  );
} finally {
  await ctx.close();
  await page.video().saveAs(".local/tour.webm");
  await browser.close();
}
