import type { Product, Order, Log } from "./shared";
import initial from "./catalog.json";
type Row = Order & { key: string; token: string; due: number };
type State = {
  items: Product[];
  orders: Row[];
  log: Log[];
  adjusted: string[];
};
function load(): State {
  const raw = sessionStorage.getItem("sandbox11");
  if (raw) return JSON.parse(raw);
  return { items: structuredClone(initial), orders: [], log: [], adjusted: [] };
}
function reject(message: string, status = 409): never {
  throw Object.assign(Error(message), { status });
}
export async function sandbox(path: string, data?: any, token?: string) {
  const db = load(),
    t = Date.now(),
    items = db.items;
  const get = (s: string) => items.find((x) => x.sku === s)!;
  const log = (id: number, reason: string, sku = "", delta = 0, held = 0) =>
    db.log.unshift({
      id: String(db.log.length + 1),
      actor: "Sandbox",
      at: String(t),
      order_id: id,
      reason,
      sku,
      delta,
      held,
    });
  function save() {
    sessionStorage.setItem("sandbox11", JSON.stringify(db));
  }
  function settle(o: Row) {
    o.due = 0;
    if (o.state === "expired") {
      o.state = "review";
      o.payment = "late success";
    } else {
      o.state = "paid";
      o.payment = "paid";
      for (const l of o.items) log(o.id, "Sale", l.sku, -l.qty, -l.qty);
    }
    log(o.id, o.payment);
  }
  for (const o of db.orders) {
    if (o.state === "reserved" && +o.expires <= t) {
      o.state = o.payment = "expired";
      for (const l of o.items) {
        get(l.sku).available += l.qty;
        log(o.id, "Expired", l.sku, 0, -l.qty);
      }
      log(o.id, "Hold released");
    }
    if (o.due && o.due <= t) settle(o);
  }
  save();
  if (path === "/catalog") return items;
  if (path === "/orders" || path === "/orders/recover") {
    const prior = db.orders.find((o) => o.key === data.key);
    if (prior) return { id: prior.id, token: prior.token };
    if (path.endsWith("recover")) reject("Not found", 404);
    if (!/^[a-z0-9._+-]+@example\.(org|com|net)$/i.test(data.email))
      reject("Use a fictional example.org address", 422);
    let sub = 0;
    for (const l of data.items) {
      const p = get(l.sku);
      if (!p || p.price !== l.price || p.available < l.qty || l.qty < 1)
        reject("Check your bag");
      l.snapshot = { ...p };
      sub += l.qty * p.price;
      p.available -= l.qty;
      log(db.orders.length + 1, "Reserved", p.sku, 0, l.qty);
    }
    const shipping = sub >= 50000 ? 0 : 2500;
    const o = {
      ...data,
      id: db.orders.length + 1,
      created: t,
      token: crypto.randomUUID(),
      expires: t + 900000,
      guest_until: t + 604800000,
      total: sub + shipping,
      shipping,
      state: "reserved",
      payment: "pending",
    };
    db.orders.unshift(o);
    save();
    return { id: o.id, token: o.token };
  }
  if (path.startsWith("/orders/")) {
    const o = db.orders.find(
      (x) => x.id === Number(path.split("/")[2]) && x.token === token,
    );
    if (!o || +o.guest_until <= t) reject("Private to this sandbox tab", 403);
    if (data) {
      if (o.state !== "reserved" || o.payment === "processing")
        reject("Already processed");
      if (data.mode === "delay") {
        o.payment = "processing";
        o.due = t + 12000;
      } else if (data.mode === "decline") {
        o.payment = "declined";
        log(o.id, "Declined");
      } else settle(o);
      save();
    }
    return o;
  }
  if (path.startsWith("/admin") && data) {
    if (data.sku) {
      if (db.adjusted.includes(data.operation)) return {};
      const p = get(data.sku);
      if (!p || !data.delta || p.available + data.delta < 0)
        reject("Insufficient stock");
      p.available += data.delta;
      db.adjusted.push(data.operation);
      log(0, data.reason, p.sku, data.delta);
    } else {
      const o = db.orders.find((x) => x.id === data.id);
      if (!o) reject("Order not found");
      if (data.state === "cancelled") {
        if (["paid", "packing"].includes(o.state))
          for (const l of o.items) {
            get(l.sku).available += l.qty;
            log(o.id, "Restocked", l.sku, l.qty);
          }
        o.payment = "refunded";
      }
      o.state = data.state;
      log(o.id, o.state);
    }
    save();
    return {};
  }
  const params = new URLSearchParams(path.split("?")[1]),
    f = (k: string) => params.get(k) || "";
  const rows = db.orders.filter(
    (o) =>
      (!f("from") || +o.created >= Date.parse(f("from"))) &&
      (!f("to") || +o.created < Date.parse(f("to")) + 86400000),
  );
  const paid = rows.filter((o) => o.payment === "paid");
  const orders = rows.filter(
    (o) =>
      (!f("state") || o.state === f("state")) &&
      (o.name + " " + o.email + " LM-" + String(o.id).padStart(5, "0"))
        .toLowerCase()
        .includes(f("query").toLowerCase()),
  );
  const inventory = items.map((p) => {
    const reserved = db.orders
      .filter((o) => o.state === "reserved")
      .flatMap((o) => o.items)
      .filter((l) => l.sku === p.sku)
      .reduce((n, l) => n + l.qty, 0);
    return { ...p, reserved, on_hand: reserved + p.available };
  });
  const start = (Number(f("page") || 1) - 1) * 12;
  const chart: Record<string, number> = {};
  for (const o of paid) {
    const day = new Date(+o.created).toISOString().slice(0, 10);
    chart[day] = (chart[day] || 0) + o.total;
  }
  return {
    orders: f("export") ? orders : orders.slice(start, start + 12),
    count: orders.length,
    log: db.log
      .filter((l) => !f("sku") || l.sku === f("sku"))
      .slice(start, start + 12),
    timeline: db.log,
    stock: inventory.filter(
      (x) =>
        (!f("category") || x.category === f("category")) &&
        (!f("low") || x.available <= 2) &&
        (x.name + " " + x.sku).toLowerCase().includes(f("stock").toLowerCase()),
    ),
    metrics: {
      orders: rows.length,
      packing: rows.filter((o) => o.state === "paid").length,
      paid: paid.length,
      sales: paid.reduce((n, o) => n + o.total, 0),
      cancelled: rows.filter((o) => o.state === "cancelled").length,
      review: rows.filter((o) => o.state === "review").length,
      held: inventory.reduce((n, x) => n + x.reserved, 0),
      low: items.filter((p) => p.available <= 2).length,
    },
    chart: Object.entries(chart).map(([day, sales]) => ({ day, sales })),
  };
}
