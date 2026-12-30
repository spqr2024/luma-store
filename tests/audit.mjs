import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const url = process.env.AUDIT_URL || "http://127.0.0.1:3181/";
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(7000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  for (const path of ["home", "shop", "item/ALDER-2", "live", "manager"]) {
    await p.goto(url + "#" + path);
    const screens = { home: ".hero", shop: "article", "item/ALDER-2": ".buy", live: ".duo", manager: ".ops" };
    await p.waitForSelector(screens[path]);
    await p.evaluate(()=>document.fonts.ready);
    await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    const results = await p.evaluate(async () =>
      (
        await axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        })
      ).violations.map((v) => [
        v.id,
        v.nodes.length,
        v.nodes[0]?.target,
        v.nodes[0]?.failureSummary.slice(0, 175),
      ]),
    );
    console.log(path, JSON.stringify(results));
    assert.equal(results.length, 0);
    for (const width of [1440, 768, 360]) {
      await p.setViewportSize({ width, height: width === 1440 ? 960 : 840 });
      const delta = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      assert.ok(delta <= 1, path + " " + width + " overflow " + delta);
      if (width === 1440 || width === 360)
        await p.screenshot({
          path: ".local/" + path.replace("/", "-") + "-" + width + ".jpg",
          quality: 88,
        });
    }
    await p.setViewportSize({ width: 1440, height: 960 });
  }
  console.log("errors", errors);
  assert.equal(errors.length, 0);
} finally {
  await b.close();
}
