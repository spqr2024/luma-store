import pg from "pg";
import { existsSync } from "node:fs";
import { createHmac, createHash, randomUUID } from "node:crypto";
if (existsSync(".env")) process.loadEnvFile();
const env = process.env;
if (
  env.LUMA_DEMO !== "yes" ||
  ["MANAGER_KEY", "PAYMENT_KEY", "GUEST_KEY", "PGPASSWORD"].some(
    (k) => !env[k] || env[k].length < 20,
  )
)
  throw Error("Run pnpm run setup for the private demo");
export const pool = new pg.Pool({ options: "-c search_path=luma", max: 10 });
// Only retry transactions PostgreSQL rolled back. No network effects inside fn.
export async function tx(fn, tries = 3) {
  let released = false;
  const c = await pool.connect();
  try {
    await c.query("BEGIN");

    const result = await fn(
      async (sql, args) => (await c.query(sql, args)).rows,
    );
    await c.query("COMMIT");
    return result;
  } catch (e) {
    await c.query("ROLLBACK");
    if (tries > 0 && ["40001", "40P01"].includes(e.code)) {
      released = true;
      c.release();
      return tx(fn, tries - 1);
    }
    throw e;
  } finally {
    if (!released) c.release();
  }
}
export function check(ok, message = "Invalid request", status = 422) {
  if (!ok) throw Object.assign(Error(message), { status });
}
export const shipping = (n) => (n >= 50000 ? 0 : 2500);
const guest = (o) =>
  createHmac("sha256", env.GUEST_KEY)
    .update([o.id, o.checkout_key, o.guest_until].join("/"))
    .digest("hex");
const validId = (x) =>
  typeof x === "string" &&
  /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(x);
const audit = (
  q,
  t,
  actor,
  reason,
  id = null,
  sku = null,
  delta = 0,
  held = 0,
) =>
  q(
    "insert into audit(at,actor,reason,order_id,sku,delta,held) values($1,$2,$3,$4,$5,$6,$7)",
    [t, actor, reason, id, sku, delta, held],
  );
async function move(q, t, actor, reason, id, sku, delta, held = 0) {
  const changed = await q(
    "update inventory set on_hand=on_hand+$2,reserved=reserved+$3 where sku=$1 and reserved+$3 between 0 and on_hand+$2 returning sku",
    [sku, delta, held],
  );
  check(changed.length, "Not enough available stock for " + sku, 409);
  await audit(q, t, actor, reason, id, sku, delta, held);
}
async function release(q, id, t, sale) {
  for (const x of await q(
    "with removed as (delete from reservation where order_id=$1 returning *) select * from removed order by sku",
    [id],
  ))
    await move(
      q,
      t,
      "system",
      sale ? "Sale" : "Hold expired",
      id,
      x.sku,
      sale ? -x.qty : 0,
      -x.qty,
    );
}
const getOrder = async (q, id) =>
  (await q("select * from orders where id=$1 for update", [id]))[0];
async function authorized(q, id, token, t) {
  const o = await getOrder(q, id);
  check(
    o && guest(o) === token && +o.guest_until > t,
    "Invalid or expired guest link",
    403,
  );
  return o;
}
export function checkout(b, now = Date.now, lookupOnly = false) {
  return tx(async (q) => {
    const t = now();
    check(
      validId(b.key) &&
        typeof b.name === "string" &&
        b.name.trim().length > 0 &&
        b.name.length <= 50 &&
        typeof b.email === "string" &&
        /^[a-z0-9._+-]{1,50}@example\.(org|com|net)$/i.test(b.email) &&
        ["Oak House", "Elm Studio", "Birch Loft"].includes(b.address) &&
        ["Weekday", "Saturday"].includes(b.method),
      "Use a demo name, example.org email and a listed address",
    );
    check(Array.isArray(b.items) && b.items.length > 0 && b.items.length <= 50);
    const seen = new Set();
    for (const x of b.items) {
      check(
        x &&
          typeof x.sku === "string" &&
          !seen.has(x.sku) &&
          Number.isInteger(x.qty) &&
          x.qty >= 1 &&
          x.qty <= 99,
        "Use unique SKUs and whole quantities from 1 to 99",
      );
      seen.add(x.sku);
    }
    const fingerprint = createHash("sha256")
      .update(
        JSON.stringify([
          b.name,
          b.email,
          b.address,
          b.method,
          b.items.map((x) => [x.sku, x.qty, x.price]).sort(),
        ]),
      )
      .digest("hex");
    // Serialize only retries of the same checkout, even before an order exists.
    await q("select pg_advisory_xact_lock(hashtextextended($1,0))", [
      b.key.toLowerCase(),
    ]);
    const existing = (
      await q("select * from orders where checkout_key=$1", [b.key])
    )[0];
    if (existing) {
      check(
        existing.fingerprint === fingerprint,
        "Checkout key already used",
        409,
      );
      return { id: existing.id, token: guest(existing) };
    }
    check(!lookupOnly, "Order not found. You can retry safely.", 404);
    const items = [...b.items].sort((a, b) => a.sku.localeCompare(b.sku));
    await q(
      "select sku from inventory where sku=any($1) order by sku for update",
      [items.map((x) => x.sku)],
    );
    let sub = 0;
    for (const x of b.items) {
      const p = (
        await q("select price from variant where sku=$1 and active for share", [
          x.sku,
        ])
      )[0];
      check(
        p && p.price === x.price,
        "Price or availability changed. Review your bag.",
        409,
      );
      sub += p.price * x.qty;
    }
    const fee = shipping(sub),
      until = t + 900000;
    const [o] = await q(
      "insert into orders(checkout_key,fingerprint,name,email,address,method,total,shipping,created,expires,guest_until) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *",
      [
        b.key,
        fingerprint,
        b.name.trim(),
        b.email,
        b.address,
        b.method,
        sub + fee,
        fee,
        t,
        until,
        t + 7 * 86400000,
      ],
    );
    for (const { sku, qty, price } of items) {
      await move(q, t, "guest", "Reserved", o.id, sku, 0, qty);
      await q(
        "insert into order_item(order_id,sku,qty,price,snapshot) select $1,$2,$3,$4,jsonb_build_object('name',p.name,'material',p.material,'image',p.image,'color',v.color,'slug',p.slug) from variant v join product p using(slug) where sku=$2",
        [o.id, sku, qty, price],
      );
      await q("insert into reservation values($1,$2,$3,$4)", [
        o.id,
        sku,
        qty,
        until,
      ]);
    }
    return { id: o.id, token: guest(o) };
  });
}
async function expire(q, t) {
  for (const { id } of await q(
    "update orders set state='expired',payment='expired' where state='reserved' and expires<=$1 returning id",
    [t],
  ))
    await release(q, id, t, false);
}
async function apply(q, e, t) {
  check(
    validId(e.event) &&
      validId(e.attempt) &&
      Number.isInteger(e.id) &&
      ["success", "decline"].includes(e.result),
  );
  const o = await getOrder(q, e.id);
  check(
    o && e.amount === o.total && e.currency === "USD",
    "Event amount or currency mismatch",
  );
  const [a] = await q("select * from attempt where id=$1 and order_id=$2", [
    e.attempt,
    e.id,
  ]);
  check(a, "Attempt does not belong to this order");
  const [prior] = await q("select * from payment_event where external_id=$1", [
    e.event,
  ]);
  if (prior) {
    check(
      prior.attempt_id === e.attempt && prior.result === e.result,
      "Event conflict",
      409,
    );
    return { duplicate: true };
  }
  check(!a.done, "Attempt already settled", 409);
  await q("insert into payment_event values($1,$2,$3,$4,$5,$6,$7)", [
    e.event,
    e.attempt,
    e.id,
    e.amount,
    e.currency,
    e.result,
    t,
  ]);
  await q("update attempt set done=true where id=$1", [e.attempt]);
  let state = o.state,
    payment = o.payment;
  if (e.result === "success" && o.state === "reserved") {
    await release(q, o.id, t, true);
    state = "paid";
    payment = "paid";
  } else if (e.result === "success" && o.state === "expired") {
    state = "review";
    payment = "late success";
  } else if (e.result === "decline" && o.state === "reserved")
    payment = "declined";
  await q("update orders set state=$2,payment=$3 where id=$1", [
    o.id,
    state,
    payment,
  ]);
  await audit(q, t, "simulator", payment, o.id);
  return { state, payment };
}
export function event(e, clock = Date.now) {
  return tx(async (q) => {
    const t = clock();
    await expire(q, t);
    return apply(q, e, t);
  });
}
const success = (o, id, result = "success") => ({
  id: o.id,
  amount: o.total,
  currency: "USD",
  event: randomUUID(),
  attempt: id,
  result,
});
export function tick(clock = Date.now) {
  return tx(async (q) => {
    const t = clock();
    if (
      !(await q("select pg_try_advisory_xact_lock(83205) acquired"))[0].acquired
    )
      return;
    await expire(q, t);
    for (const a of await q(
      "select * from attempt where not done and due<=$1",
      [t],
    )) {
      const o = await getOrder(q, a.order_id);
      if (!(await q("select done from attempt where id=$1", [a.id]))[0].done)
        await apply(q, success(o, a.id), t);
    }
  });
}
export function simulate(id, token, mode, clock = Date.now) {
  return tx(async (q) => {
    const t = clock(),
      o = await authorized(q, id, token, t);
    check(["success", "decline", "delay"].includes(mode));
    check(
      o.state === "reserved" && +o.expires > t && o.payment !== "processing",
      "Refresh to see the latest payment status",
      409,
    );
    const a = randomUUID();
    await q("insert into attempt(id,order_id,due) values($1,$2,$3)", [
      a,
      id,
      mode === "delay" ? t + 12000 : null,
    ]);
    if (mode === "delay") {
      await q("update orders set payment='processing' where id=$1", [id]);
      await audit(q, t, "simulator", "Delayed response", id);
      return { attempt: a };
    }
    return apply(q, success(o, a, mode), t);
  });
}

export function manage(b, clock = Date.now) {
  return tx(async (q) => {
    const t = clock();
    if (b.sku) {
      check(validId(b.operation), "Operation UUID required");
      check(
        Number.isInteger(b.delta) &&
          Math.abs(b.delta) <= 1000 &&
          b.delta !== 0 &&
          typeof b.reason === "string" &&
          b.reason.trim().length > 2 &&
          b.reason.length <= 120,
        "Enter a nonzero quantity and a reason",
      );
      const [added] = await q(
        "insert into adjustment values($1,$2,$3,$4) on conflict do nothing returning operation_id",
        [b.operation, b.sku, b.delta, b.reason.trim()],
      );
      if (!added) {
        const [prev] = await q(
          "select * from adjustment where operation_id=$1",
          [b.operation],
        );
        check(
          prev.sku === b.sku &&
            prev.delta === b.delta &&
            prev.reason === b.reason.trim(),
          "Adjustment key conflict",
          409,
        );
        return { ok: true, duplicate: true };
      }
      await move(q, t, "manager", b.reason.trim(), null, b.sku, b.delta);
      return { ok: true };
    }
    const o = await getOrder(q, b.id);
    check(o, "Unknown order", 404);
    const next = {
      paid: ["packing", "cancelled"],
      packing: ["shipped", "cancelled"],
      shipped: ["delivered"],
      review: ["cancelled"],
    };
    check(next[o.state]?.includes(b.state), "Transition blocked", 409);
    const refund = b.state === "cancelled";
    if (refund && o.state !== "review")
      for (const x of await q(
        "select * from order_item where order_id=$1 order by sku",
        [o.id],
      ))
        await move(q, t, "manager", "Return to stock", o.id, x.sku, x.qty);
    await q("update orders set state=$1,payment=$2 where id=$3", [
      b.state,
      refund ? "refunded" : o.payment,
      o.id,
    ]);
    await audit(
      q,
      t,
      "manager",
      refund ? "Cancelled · simulated refund" : b.state,
      o.id,
    );
    return { ok: true };
  });
}
export function order(id, token, clock = Date.now) {
  return tx(async (q) => {
    const { checkout_key, fingerprint, ...o } = await authorized(
      q,
      id,
      token,
      clock(),
    );
    return {
      ...o,
      items: await q(
        "select * from order_item where order_id=$1 order by sku",
        [id],
      ),
    };
  });
}
export const catalog = () =>
  tx(async (q) =>
    q(
      "select p.*,v.sku,v.color,v.price,i.on_hand-i.reserved as available from product p join variant v using(slug) join inventory i using(sku) where v.active order by image,sku",
    ),
  );
export const admin = (filters = {}) =>
  tx(async (q) => {
    const {
      query = "",
      state = "",
      from = "",
      to = "",
      stock = "",
      sku = "",
      category = "",
      low = "",
      orderId = "",
    } = filters;
    const limit = filters.export === "yes" ? 5000 : 12,
      page = Math.min(100000, Math.max(1, parseInt(filters.page) || 1));
    const start = from ? Date.parse(from) : 0,
      end = to ? Date.parse(to) + 86400000 : 8640000000000000;
    check(
      Number.isFinite(start) && Number.isFinite(end) && start < end,
      "Choose a valid UTC date range",
    );
    const values = [
      start,
      end,
      "%" + query.replace(/^LM-0*/i, "") + "%",
      state,
    ];
    const where =
      "created >= $1 and created < $2 and (name ilike $3 or email ilike $3 or id::text ilike $3) and ($4='' or state=$4)";
    const orders = await q(
      "select id,name,email,address,method,state,payment,created,total,shipping,expires,(select json_agg(i order by sku) from order_item i where i.order_id=o.id) items from orders o where " +
        where +
        " order by id desc limit $5 offset $6",
      [...values, limit, (page - 1) * limit],
    );
    const [{ count }] = await q(
      "select count(*)::int count from orders where " + where,
      values,
    );
    const inventory = await q(
      "select i.*,p.name,v.color,p.category from inventory i join variant v using(sku) join product p using(slug) where (p.name ilike $1 or i.sku ilike $1) and ($2='' or p.category=$2) and ($3=false or i.on_hand-i.reserved<=2) order by p.image,i.sku",
      ["%" + stock + "%", category, low === "yes"],
    );
    const log = await q(
      "select * from audit where ($1='' or sku=$1) and ($2=0 or order_id=$2) order by id desc limit $3 offset $4",
      [sku, Number(orderId) || 0, limit, (page - 1) * limit],
    );
    const timeline = orders.length
      ? await q("select * from audit where order_id=any($1) order by id desc", [
          orders.map((o) => o.id),
        ])
      : [];
    const [metrics] = await q(
      `select count(*)::int as orders,count(*) filter(where state='paid')::int packing,count(*) filter(where payment='paid')::int paid,count(*) filter(where state='cancelled')::int cancelled,count(*) filter(where state='review')::int review,coalesce(sum(total) filter(where payment='paid'),0)::int sales,(select sum(reserved)::int from inventory) held,(select count(*)::int from inventory where on_hand-reserved<=2) low from orders where created >= $1 and created < $2`,
      [start, end],
    );
    const chart = await q(
      "select (to_timestamp(created/1000) at time zone 'UTC')::date::text AS day,sum(total)::int sales from orders where created >= $1 and created < $2 and payment='paid' group by 1 order by 1 desc limit 14",
      [start, end],
    );
    return {
      orders,
      stock: inventory,
      log,
      timeline,
      chart: chart.reverse(),
      metrics,
      count,
      page,
    };
  });
export const session = (hash, mode) =>
  tx(async (q) => {
    if (mode === "start")
      return q(
        "insert into manager_session values($1,now()+interval '1 hour')",
        [hash],
      );
    if (mode === "stop")
      return q("delete from manager_session where digest=$1", [hash]);
    if (mode === "clean")
      return q("delete from manager_session where expires<=now()");
    return (
      (
        await q(
          "select 1 from manager_session where digest=$1 and expires>now()",
          [hash],
        )
      ).length === 1
    );
  });
