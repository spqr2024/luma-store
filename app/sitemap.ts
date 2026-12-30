import catalog from "./catalog.json";
export default function sitemap() {
  return ["/", "/shop", ...catalog.map((x) => "/products/" + x.sku)].map(
    (path) => ({
      url: new URL(path, process.env.SITE_URL || "http://127.0.0.1:3180").href,
    }),
  );
}
