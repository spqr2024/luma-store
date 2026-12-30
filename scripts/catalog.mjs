import { collection, care } from "../db/products.mjs";
import fs from "node:fs";
const rows = collection.flatMap(
  ([name, material, color, size, price, alt], i) =>
    [color, alt].filter(Boolean).map((c, j) => ({
      slug: name.toLowerCase(),
      name:
        name + " " + ["Chair", "Table", "Armchair", "Lamp"][Math.floor(i / 6)],
      category: ["Chairs", "Tables", "Armchairs", "Lighting"][
        Math.floor(i / 6)
      ],
      room: [2, 4, 9, 20].includes(i)
        ? "Workspace"
        : [13, 16, 19, 21, 22].includes(i)
          ? "Bedroom"
          : i < 7 || i === 11
            ? "Dining room"
            : "Living room",
      material,
      size,
      image: i,
      care: care(material),
      color: c,
      sku: name.toUpperCase() + "-" + (j + 1),
      price: (price + j * (i === 0 ? 0 : 15)) * 100,
      available: i === 1 && j ? 0 : i === 5 ? 1 : 12 - (i % 6),
    })),
);
fs.writeFileSync("app/catalog.json", JSON.stringify(rows, null, 2) + "\n");
