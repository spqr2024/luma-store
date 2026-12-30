import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
if (fs.existsSync(".env")) process.loadEnvFile();
const url = "http://127.0.0.1:" + (process.env.PORT || 3180) + "/";
fs.mkdirSync("portfolio", { recursive: true });
const errors = [];
const navigate = async (p, path) => {
  await p.goto(url + "#" + path);
  await p.waitForTimeout(250);
};
const check = async (p) => {
  await p.evaluate(() => document.fonts.ready);
  assert.ok(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "Overflow " + p.url().split("/")[3].split("?")[0],
  );
};
const launch = async (engine) =>
  engine.launch(
    engine === chromium
      ? { channel: process.env.BROWSER_CHANNEL || "msedge" }
      : {},
  );
for (const engine of [chromium, webkit]) {
  const b = await launch(engine);
  try {
    const p = await b.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(9000);
    for (const width of [1440, 768, 360]) {
      await p.setViewportSize({ width, height: width === 1440 ? 810 : 844 });
      await navigate(p, "home");
      await p.locator(".hero").waitFor();
      await p.evaluate(() =>
        Promise.all(
          [...document.images].map((i) => {
            i.loading = "eager";
            return i.decode();
          }),
        ),
      );
      await check(p);
      if (engine === chromium)
        await p.screenshot({
          path:
            "portfolio/" +
            (width === 1440 ? "cover" : "home-" + width) +
            ".jpg",
          quality: 94,
        });
      if (width < 851) {
        await p.click('[aria-label="Menu"]');
        await p.click("nav a:first-child");
      } else await p.click(".hero .cta");
      await p.waitForSelector("article");
      assert.equal(await p.locator("article").count(), 24);
      await check(p);
      await p.locator(".filters select").first().selectOption("Oak");
      await p.waitForURL(/material=Oak/);
      await p.reload();
      await p.waitForFunction(
        () => document.querySelector(".filters select")?.value === "Oak",
      );
      assert.equal(
        await p.locator(".filters select").first().inputValue(),
        "Oak",
      );
      await p.locator(".filters select").nth(2).selectOption("100");
      await p.waitForSelector(".empty");
      await check(p);
      await p.click(".filters a");
      await p.waitForSelector("article");
      await p.locator("article .love").first().click();
      await p.click("header [aria-label=Saved]");
      await p.waitForSelector("text=Move to bag");
      await p.click(".love");
      await p.waitForSelector(".empty");
      await navigate(p, "item/SOREN-2");
      await p.waitForSelector(".buy");
      assert.ok(await p.isDisabled(".buy .cta"));
      await check(p);
    }
    await p.keyboard.press("Tab");
    assert.ok(await p.evaluate(() => document.activeElement !== document.body));
    console.log(
      "PASS",
      engine.name(),
      "1440 / 768 / 360, navigation, filters, empty, URL, favorites, sold out, keyboard",
    );
    if (engine !== chromium) continue;
    await navigate(p, "item/ALDER-2");
    await p.click(".buy .cta");
    await p.click("header [aria-label=Bag]");
    await p.click("[aria-label=Increase]");
    await p.reload();
    await p.waitForSelector(".qty");
    assert.match(await p.innerText(".qty"), /2/);
    await navigate(p, "item/HALO-1");
    await p.click(".buy .cta");
    await p.click("header [aria-label=Bag]");
    await p.waitForSelector('main aside a[href="#checkout"]');
    assert.match(await p.innerText("main aside"), /350/);
    await check(p);
    await p.click('main aside a[href="#checkout"]');
    await p.waitForSelector("#checkout");
    await check(p);
    await p.click("button[form=checkout]");
    await p.waitForSelector("text=Simulate decline");
    await check(p);
    await p.click("text=Simulate decline");
    await p.waitForSelector("text=Payment declined.");
    await p.click("text=Simulate success");
    await p.waitForSelector("text=Order confirmed");
    const order = (await p.innerText(".split h3")).match(/LM-\d+/)[0];
    const guest = p.url().split("track/")[1].split("/");
    assert.equal((await fetch(url + "orders/" + guest[0])).status, 403);
    assert.equal((await fetch(url + "admin")).status, 401);
    assert.equal(
      (
        await fetch(url + "payments/demo/events", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        })
      ).status,
      403,
    );
    console.log(
      "PASS mobile checkout, $350, decline and retry, guest and admin gates",
    );
    const m = await b.newPage({ viewport: { width: 1440, height: 900 } });
    m.on("pageerror", (e) => errors.push(e.message));
    m.setDefaultTimeout(9000);
    await navigate(m, "manager");
    await m.fill("[name=password]", process.env.MANAGER_KEY);
    await m.click(".login button");
    await m.fill("[aria-label=Search]", order);
    await m.click("text=Mark packing");
    await m.waitForSelector("text=Mark shipped");
    await check(m);
    await m.evaluate(() => scrollTo(0, 0));
    await m.waitForTimeout(3100);
    await m.screenshot({ path: "portfolio/manager.jpg", quality: 92 });
    await m.click("text=Mark shipped");
    await m.click("text=Mark delivered");
    await p.waitForSelector("text=Fulfilment · Delivered");
    await m.click("text=Inventory");
    await m.fill("[aria-label=Search]", "ALDER-2");
    await m.waitForFunction(
      () => document.querySelectorAll(".inventory").length === 1,
    );
    await m.fill("[name=delta]", "2");
    await m.fill("[name=reason]", "Showroom delivery");
    await m.click("text=Adjust");
    await m.click("text=Confirm change");
    await m.waitForSelector("text=Adjustment recorded");
    await m.click("text=History");
    await m.locator("text=Showroom delivery").first().waitFor();
    await check(m);
    console.log(
      "PASS manager lookup, packing, shipping, delivery, adjustment and history",
    );
  } finally {
    await b.close();
  }
}
assert.deepEqual(errors, []);
for (const f of fs.readdirSync(".next/static", { recursive: true })) {
  const path = ".next/static/" + f;
  if (fs.statSync(path).isFile())
    for (const k of ["MANAGER_KEY", "GUEST_KEY", "PGPASSWORD", "PAYMENT_KEY"])
      assert.ok(
        !fs.readFileSync(path).includes(process.env[k]),
        "Client secret detected",
      );
}
console.log("PASS client secret scan");
