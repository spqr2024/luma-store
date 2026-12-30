import { createServer } from "node:http";
import { randomBytes, createHash } from "node:crypto";
import next from "next";
import {
  tick,
  session,
  catalog,
  checkout,
  simulate,
  order,
  admin,
  manage,
  event,
  check,
} from "./db/store.mjs";
const env = process.env;
const app = next({ dev: false });
await app.prepare();
const handle = app.getRequestHandler();
const digest = (s) => createHash("sha256").update(s).digest("hex");
let failures = 0;
setInterval(() => {
  failures = 0;
  session(null, "clean").catch(() => console.error("Session cleanup failed"));
}, 60000).unref();
await tick();
setInterval(
  () => tick().catch(() => console.error("Settlement worker will retry")),
  2000,
).unref();
createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  if (!/^\/(catalog|admin|orders|payments|health)(\/|$)/.test(path))
    return handle(req, res);
  const reply = (data, status = 200) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  try {
    const post = req.method === "POST";
    check(post || req.method === "GET", "Unsupported method", 405);
    let b = {};
    if (post) {
      check(
        !req.headers.origin ||
          req.headers.origin === "http://" + req.headers.host ||
          req.headers.origin === "https://" + req.headers.host,
        "Wrong origin",
        403,
      );
      check(
        req.headers["content-type"]?.startsWith("application/json"),
        "JSON required",
        415,
      );
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        raw += chunk;
        check(raw.length <= 16000, "Body too large", 413);
      }
      try {
        b = JSON.parse(raw);
      } catch {
        check(false);
      }
      check(b && typeof b === "object");
    }
    const token = req.headers.authorization?.replace(/^Bearer /, "");
    if (path === "/payments/demo/events" && post) {
      check(token === env.PAYMENT_KEY, "Simulator only", 403);
      return reply(await event(b));
    }
    if (path === "/admin/login" && post) {
      check(failures < 12, "Try again in a minute", 429);
      if (b.password !== env.MANAGER_KEY) {
        failures++;
        check(false, "Invalid manager password", 401);
      }
      const sid = randomBytes(32).toString("hex");
      await session(digest(sid), "start");
      res.setHeader(
        "Set-Cookie",
        "luma=" +
          sid +
          "; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=3600",
      );
      return reply({ ok: true });
    }
    if (path.startsWith("/admin")) {
      const sid = req.headers.cookie?.match(/(?:^|; )luma=([0-9a-f]+)/)?.[1];
      check(
        sid && (await session(digest(sid))),
        "Manager sign-in required",
        401,
      );
      if (path === "/admin/logout" && post) {
        await session(digest(sid), "stop");
        return reply({ ok: true });
      }
      if (path === "/admin") {
        await tick();
        return reply(
          post
            ? await manage(b)
            : await admin(
                Object.fromEntries(
                  new URL(req.url, "http://localhost").searchParams,
                ),
              ),
        );
      }
    }
    await tick();
    if (path === "/health" && !post) return reply({ status: "ok" });
    if (path === "/catalog" && !post) return reply(await catalog());
    if (path === "/orders/recover" && post)
      return reply(await checkout(b, Date.now, true));
    if (path === "/orders" && post) return reply(await checkout(b), 201);
    const m = path.match(/^\/orders\/(\d{1,9})(\/simulate)?$/);
    if (m && !!m[2] === post)
      return reply(
        post ? await simulate(+m[1], token, b.mode) : await order(+m[1], token),
      );
    reply({ error: "Not found" }, 404);
  } catch (e) {
    if (!e.status) console.error("Database operation failed", e.code);
    reply(
      { error: e.status ? e.message : "Service temporarily unavailable" },
      e.status || 503,
    );
  }
}).listen(+env.PORT || 3180, env.LISTEN_HOST || "127.0.0.1", () =>
  console.log("Luma Store ready"),
);
