import { pool, tx } from "../db/store.mjs";
import { collection, care } from "../db/products.mjs";
import fs from "node:fs";
const e = process.env;
await tx(async (q) => {
  if (process.argv.includes("--reset")) {
    if (
      e.PGDATABASE !== "luma_demo" ||
      e.LUMA_DEMO !== "yes" ||
      !["db", "127.0.0.1"].includes(e.PGHOST) ||
      !process.argv.includes("--confirm-demo") ||
      (await q("select current_database() as db"))[0].db !== "luma_demo"
    )
      throw Error("Reset requires --confirm-demo on isolated demo");
    await q("DROP SCHEMA IF EXISTS luma CASCADE");
  }
  await q(fs.readFileSync("db/schema.sql", "utf8"));
  for (const [
    i,
    [name, material, color, size, price, alt],
  ] of collection.entries()) {
    const category = ["Chairs", "Tables", "Armchairs", "Lighting"][
        Math.floor(i / 6)
      ],
      slug = name.toLowerCase();
    const room = [2, 4, 9, 20].includes(i)
      ? "Workspace"
      : [13, 16, 19, 21, 22].includes(i)
        ? "Bedroom"
        : i < 7 || i === 11
          ? "Dining room"
          : "Living room";
    await q(
      "insert into product values($1,$2,$3,$4,$5,$6,$7,$8) on conflict do nothing",
      [
        slug,
        name + " " + ["Chair", "Table", "Armchair", "Lamp"][Math.floor(i / 6)],
        category,
        room,
        material,
        size,
        i,
        care(material),
      ],
    );
    for (const [j, c] of [color, alt].entries())
      if (c) {
        const sku = slug.toUpperCase() + "-" + (j + 1);
        await q(
          "insert into variant(sku,slug,color,price) values($1,$2,$3,$4) on conflict do nothing",
          [sku, slug, c, (price + j * (i === 0 ? 0 : 15)) * 100],
        );
        await q(
          "insert into inventory(sku,on_hand) values($1,$2) on conflict do nothing",
          [sku, i === 1 && j ? 0 : i === 5 ? 1 : 12 - (i % 6)],
        );
      }
  }
});
console.log("24 products ready");
await pool.end();
