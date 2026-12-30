import { sandbox } from "./sandbox";
export const preview = process.env.NEXT_PUBLIC_SANDBOX === "yes";
export const asset = (name: string) =>
  preview
    ? ((globalThis as { lumaImages?: Record<string, string> }).lumaImages?.[
        name
      ] ?? "./images/" + name)
    : "/images/" + name;
export const productLink = (sku: string) =>
  preview ? "#item/" + sku : "/products/" + sku;
export type Product = {
  sku: string;
  slug: string;
  name: string;
  category: string;
  price: number;
  image: number;
  material: string;
  available: number;
  color: string;
  size: string;
  care: string;
  room: string;
};
export type Line = {
  sku: string;
  price: number;
  qty: number;
  snapshot?: Product;
};
export type Order = {
  id: number;
  state: string;
  payment: string;
  items: Line[];
  method: string;
  address: string;
  name: string;
  email: string;
  created: string;
  expires: string;
  guest_until: string;
  total: number;
  shipping: number;
};
export type Item = {
  category: string;
  sku: string;
  name: string;
  color: string;
  on_hand: number;
  reserved: number;
};
export type Log = {
  id: string;
  at: string;
  actor: string;
  reason: string;
  sku: string;
  order_id: number;
  delta: number;
  held: number;
};
export type Desk = {
  metrics: Record<string, number>;
  chart: { day: string; sales: number }[];
  count: number;
  timeline: Log[];
  orders: Order[];
  stock: Item[];
  log: Log[];
};
export const usd = (n: number) =>
  "$" +
  (n / 100).toLocaleString("en-US", { minimumFractionDigits: n % 100 ? 2 : 0 });
export const stamp = (t: string) =>
  new Date(+t).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export const no = (id: number) => "LM-" + String(id).padStart(5, "0");
export const picture = (p: Product, i = 0) =>
  asset(p.image + (p.sku.endsWith("-2") ? "-alt-" : "-") + i + ".webp");
export const cats = ["Chairs", "Tables", "Armchairs", "Lighting"];
export const finishes: Record<string, string> = {
  Honey: "#bf8a53",
  Ink: "#2c2c29",
  Cognac: "#a35b34",
  Ivory: "#eee6d7",
  Olive: "#747448",
  Walnut: "#74482e",
  Chrome: "#c3c3bf",
  Sand: "#d4b99a",
  Moss: "#727147",
  Flax: "#c8b593",
  Rust: "#9b4c31",
  Brass: "#c79d58",
  Opal: "#fff5df",
  Clay: "#c37852",
  Bronze: "#86582d",
  Oat: "#d7c7af",
  Natural: "#d9b580",
  "Smoked oak": "#895236",
  Espresso: "#482c1e",
};
export const paths = {
  bag: "M4 7h16l1 14H3L4 7ZM8 9V6a4 4 0 0 1 8 0v3",
  heart: "M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6Z",
  menu: "M2 6h20M2 12h20M2 18h20",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  plus: "M4 12h16M12 4v16",
  close: "M5 5l14 14M19 5 5 19",
  search: "M17 17l5 5M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0",
};
export function Icon({
  i,
  on = false,
}: {
  i: keyof typeof paths;
  on?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill={on ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[i]} />
    </svg>
  );
}
export async function api(path: string, data?: object, token?: string) {
  if (preview) return sandbox(path, data, token);
  const r = await fetch(path, {
    method: data ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });
  const json = await r.json();
  if (!r.ok) throw Object.assign(Error(json.error), { status: r.status });
  return json;
}
export function read(k: string) {
  try {
    return JSON.parse(localStorage.getItem("luma-" + k) || "[]");
  } catch {
    return [];
  }
}
export function write(k: string, v: unknown) {
  localStorage.setItem("luma-" + k, JSON.stringify(v));
}
export function go(s: string) {
  location.hash = s;
}
export function Link({ to, label }: { to: string; label: string }) {
  return (
    <a className="cta" href={"#" + to}>
      {label} <Icon i="arrow" />
    </a>
  );
}
