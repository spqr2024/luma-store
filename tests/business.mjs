import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  pool,
  checkout,
  catalog,
  order,
  shipping,
  event,
  simulate,
  tick,
  manage,
  admin,
} from "../db/store.mjs";
const item = (sku = "ALDER-1", qty = 1, price = 12000) => ({ sku, qty, price });
const body = (items = [item()]) => ({
  items,
  key: randomUUID(),
  name: "Sample",
  email: "sample@example.org",
  address: "Elm Studio",
  method: "Saturday",
});
const stock = async (sku) => (await admin()).stock.find((x) => x.sku === sku);
let t = Date.now();
const clock = () => t;
const read = (o) => order(o.id, o.token, clock),
  pay = (o, mode) => simulate(o.id, o.token, mode, clock);
const change = (o, state) => manage({ id: o.id, state }, clock);
const rejects = (fn, status) => assert.rejects(fn, (e) => e.status === status);
try {
  const list = await catalog();
  assert.equal(new Set(list.map((x) => x.slug)).size, 24);
  assert.ok(list.length >= 32);
  assert.equal(shipping(49999), 2500);
  assert.equal(shipping(50000), 0);
  for (const n of [0, 1.5, -1, 100, "2"])
    await rejects(checkout(body([item("ALDER-1", n)])), 422);
  await rejects(checkout(body([item(), item()])), 422);
  await rejects(checkout(body([item("ALDER-1", 1, 1)])), 409);
  await rejects(checkout({ ...body(), email: "fake@invalid.test" }), 422);
  const before = await stock("ALDER-1");
  await rejects(checkout(body([item(), item("SOREN-2", 1, 17000)])), 409);
  assert.deepEqual(await stock("ALDER-1"), before);
  console.log(
    "PASS inventory rollback, cents, quantities, stale price, test email",
  );
  const last = await Promise.allSettled(
    [1, 2].map(() => checkout(body([item("BLOCK-1", 1, 28000)]), clock)),
  );
  assert.equal(last.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(last.find((x) => x.status === "rejected").reason.status, 409);
  const b = body([item("ALDER-1", 2), item("HALO-1", 1, 8500)]);
  const [o, replay] = await Promise.all([
    checkout(b, clock),
    checkout(b, clock),
  ]);
  assert.deepEqual(o, replay);
  await rejects(checkout({ ...b, name: "Different" }), 409);
  const initial = await read(o);
  assert.equal(initial.total, 35000);
  assert.equal(+initial.expires - t, 900000);
  await rejects(
    order(o.id, last.find((x) => x.status === "fulfilled").value.token),
    403,
  );
  await rejects(change(o, "shipped"), 409);
  await pay(o, "decline");
  assert.equal((await read(o)).payment, "declined");
  const { attempt } = await pay(o, "delay");
  const e = {
    id: o.id,
    amount: 35000,
    currency: "USD",
    event: randomUUID(),
    attempt,
    result: "success",
  };
  for (const invalid of [
    { amount: 1 },
    { currency: "EUR" },
    { attempt: randomUUID() },
  ])
    await rejects(event({ ...e, ...invalid }, clock), 422);
  await event(e, clock);
  assert.ok((await event(e, clock)).duplicate);
  assert.equal((await stock("ALDER-1")).on_hand, before.on_hand - 2);
  assert.equal(
    (await admin()).log.filter(
      (x) => x.order_id === o.id && x.sku === "ALDER-1" && x.delta < 0,
    ).length,
    1,
  );
  await change(o, "packing");
  await change(o, "cancelled");
  await rejects(change(o, "cancelled"), 409);
  assert.equal((await read(o)).payment, "refunded");
  assert.deepEqual(await stock("ALDER-1"), before);
  console.log(
    "PASS race, duplicate checkout, $350, access control, decline, event validation, deduplication and refund",
  );
  const paid = await checkout(body(), clock);
  await pay(paid, "success");
  await rejects(change(paid, "shipped"), 409);
  await change(paid, "packing");
  await change(paid, "shipped");
  await rejects(change(paid, "cancelled"), 409);
  await change(paid, "delivered");
  const late = await checkout(body(), clock);
  t += 895000;
  await pay(late, "delay");
  t += 5000;
  await tick(clock);
  assert.equal((await read(late)).state, "expired");
  t += 7000;
  await tick(clock);
  assert.equal((await read(late)).state, "review");
  await rejects(change(late, "shipped"), 409);
  await change(late, "cancelled");
  assert.equal((await stock("ALDER-1")).on_hand, before.on_hand - 1);
  const adjustment = {
    operation: randomUUID(),
    sku: "ALDER-1",
    delta: 1,
    reason: "Demo replenishment",
  };
  await rejects(manage({ ...adjustment, reason: "" }), 422);
  await manage(adjustment);
  assert.equal((await admin()).log[0].reason, adjustment.reason);
  assert.deepEqual(await stock("ALDER-1"), before);
  await rejects(
    order(o.id, o.token, () => t + 7 * 86400000),
    403,
  );
  console.log(
    "PASS fulfilment, expiry, late success, reconciliation, stock audit, guest link expiry",
  );
} finally {
  await pool.end();
}
