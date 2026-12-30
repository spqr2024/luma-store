import { chromium } from "playwright";
import lighthouse from "lighthouse";
import fs from "node:fs";
if (fs.existsSync(".env")) process.loadEnvFile();
const port = 19867;
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
  args: [
    "--remote-debugging-port=" + port,
    "--remote-debugging-address=127.0.0.1",
  ],
});
try {
  const { lhr } = await lighthouse(
    "http://127.0.0.1:" + (process.env.PORT || 3180) + "/",
    {
      port,
      output: "json",
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      logLevel: "error",
    },
  );
  const metrics = {
    version: lhr.lighthouseVersion,
    mode: lhr.configSettings.formFactor,
    scores: Object.fromEntries(
      Object.entries(lhr.categories).map(([k, v]) => [
        k,
        Math.round(100 * v.score),
      ]),
    ),
    audits: Object.entries(lhr.audits)
      .filter(([k, a]) => a.score !== null && a.score < 0.9)
      .map(([k]) => k),
  };
  console.log(metrics);
  fs.writeFileSync(
    "docs/lighthouse.json",
    JSON.stringify(metrics, null, 2) + "\n",
  );
} finally {
  await b.close();
}
