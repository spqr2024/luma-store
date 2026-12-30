import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as pause } from "node:timers/promises";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
if (fs.existsSync(".env")) process.loadEnvFile();
assert.equal(process.env.LUMA_DEMO, "yes");
const base = "http://127.0.0.1:3193";
let server;
async function start() {
  server = spawn(process.execPath, ["server.mjs"], {
    env: { ...process.env, PORT: "3193" },
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((yes, no) => {
    const timer = setTimeout(() => no(Error("Startup timed out")), 25000);
    server.stdout.on("data", (line) => {
      if (line.toString().includes("Luma Store ready")) {
        clearTimeout(timer);
        yes();
      }
    });
    server.once("exit", () => {
      clearTimeout(timer);
      no(Error("Startup failed"));
    });
  });
}
async function stop() {
  if (server && server.exitCode === null && !server.killed) {
    const done = once(server, "exit");
    server.kill();
    await done;
  }
}
async function request(path, data, headers = {}) {
  const res = await fetch(base + path, {
    method: data ? "POST" : "GET",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(data),
  });
  assert.ok(res.ok, path + " " + res.status);
  return res;
}
try {
  await start();
  const cookie = (
    await request("/admin/login", { password: process.env.MANAGER_KEY })
  ).headers
    .get("set-cookie")
    .split(";")[0];
  const o = await (
    await request("/orders", {
      key: randomUUID(),
      name: "Restart",
      email: "restart@example.org",
      address: "Elm Studio",
      method: "Saturday",
      items: [{ sku: "ALDER-1", qty: 1, price: 12000 }],
    })
  ).json();
  const auth = { authorization: "Bearer " + o.token },
    path = "/orders/" + o.id;
  await request(path + "/simulate", { mode: "delay" }, auth);
  await stop();
  await pause(12500);
  await start();
  assert.equal(
    (await (await request(path, undefined, auth)).json()).state,
    "paid",
  );
  await request("/admin", undefined, { cookie });
  await request("/admin/logout", {}, { cookie });
  assert.equal(
    (await fetch(base + "/admin", { headers: { cookie } })).status,
    401,
  );
  console.log(
    "PASS delayed payment recovered on server restart, manager session retained and revoked",
  );
} finally {
  await stop();
}
