import {
  pool,
  checkout,
  admin,
  manage,
  order,
  simulate,
  tick,
} from "../db/store.mjs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const t = Date.now(),
  clock = () => t;
const data = {
  key: randomUUID(),
  name: "Race",
  email: "race@example.org",
  address: "Oak House",
  method: "Saturday",
  items: [{ sku: "BLOCK-1", qty: 1, price: 28000 }],
};
try {
  const results = await Promise.allSettled(
    Array.from({ length: 100 }, () =>
      checkout({ ...data, key: randomUUID() }, clock),
    ),
  );
  const elapsed = Date.now() - t;
  const ok = results.filter((r) => r.status === "fulfilled");
  assert.equal(ok.length, 1);
  assert.equal(results.filter((x) => x.reason?.status === 409).length, 99);
  const o = ok[0].value;
  await simulate(o.id, o.token, "success", clock);
  await manage({ id: o.id, state: "cancelled" });
  console.log(
    "PASS 100 concurrent calls, pool 10, 1 reservation, 99 conflicts, ms",
    elapsed,
  );
  const same = await Promise.all(
    Array.from({ length: 20 }, () => checkout(data)),
  );
  assert.equal(new Set(same.map((x) => x.id)).size, 1);
  await pool.query("update variant set active=false where sku='BLOCK-1'");
  try {
    const item = (await order(same[0].id, same[0].token)).items[0];
    assert.equal(item.snapshot.name, "Block Chair");
    assert.equal(item.price, 28000);
  } finally {
    await pool.query("update variant set active=true where sku='BLOCK-1'");
  }
  await tick(() => Date.now() + 901000);
  const adj = {
    sku: "BLOCK-1",
    operation: randomUUID(),
    delta: 2,
    reason: "Receiving",
  };
  const a = await Promise.all(Array.from({ length: 10 }, () => manage(adj)));
  assert.equal(a.filter((r) => r.duplicate).length, 9);
  await assert.rejects(manage({ ...adj, delta: 3 }), (e) => e.status === 409);
  assert.equal((await admin()).stock.find((x) => x.sku === adj.sku).on_hand, 3);
  await manage({ ...adj, delta: -2, operation: randomUUID() });
  console.log(
    "PASS replayed checkout and adjustment, key mismatch, archived snapshot",
  );
} finally {
  await pool.end();
}
