"use client";
import { useEffect, useState, useRef } from "react";
import {
  api,
  stamp,
  usd,
  no,
  cats,
  preview,
  type Desk,
  type Order,
  type Log,
} from "./shared";
const actions: Record<string, string[]> = {
  paid: ["packing", "cancelled"],
  packing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  review: ["cancelled"],
};
const defaults = {
  query: "",
  state: "",
  stock: "",
  category: "",
  sku: "",
  low: "",
  from: "",
  to: "",
  page: "1",
};
const journal = (logs: Log[]) =>
  logs.map((l) => (
    <div key={l.id} className="entry">
      <div>
        <strong>{l.reason}</strong>
        <small>
          {stamp(l.at)} · {l.actor} {l.order_id ? no(l.order_id) : ""}
        </small>
      </div>
      {l.sku && (
        <div>
          {l.sku}
          <small>
            Stock {l.delta > 0 ? "+" : ""}
            {l.delta} · Held {l.held}
          </small>
        </div>
      )}
    </div>
  ));
type Pending = {
  sku: string;
  delta: number;
  reason: string;
  operation: string;
};
export function Manager({
  summary,
  note,
}: {
  summary: (o: Order) => React.ReactNode;
  note: (s: string) => void;
}) {
  const [desk, set] = useState<Desk>(),
    [filters, change] = useState(defaults),
    [tab, tabTo] = useState("Orders"),
    [chosen, choose] = useState(0),
    [error, fail] = useState(""),
    [busy, lock] = useState(false),
    [revision, reload] = useState(0),
    [pending, prepare] = useState<Pending>(),
    [uncertain, flag] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  function filter(data: Partial<typeof defaults>) {
    change((f) => ({ ...f, page: "1", ...data }));
  }
  function open(x: string, opts: Partial<typeof defaults> = {}) {
    tabTo(x);
    change({ ...defaults, from: filters.from, to: filters.to, ...opts });
    choose(0);
  }
  async function work(fn: () => Promise<void>) {
    if (busy) return;
    lock(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      const err = e as Error & { status: number };
      if (err.status === 401) set(undefined);
      fail(err.message);
    } finally {
      lock(false);
    }
  }
  const endpoint = "/admin?" + new URLSearchParams(filters);
  useEffect(() => {
    let fresh = true;
    const timer = setTimeout(
      () =>
        api(endpoint)
          .then((d) => {
            if (fresh) {
              set(d);
              fail("");
            }
          })
          .catch((e) => {
            if (fresh) {
              if (e.status === 401) set(undefined);
              else fail(e.message);
            }
          }),
      100,
    );
    return () => {
      fresh = false;
      clearTimeout(timer);
    };
  }, [endpoint, revision]);
  useEffect(() => {
    if (desk) {
      const saved = sessionStorage.getItem("stock-job");
      if (saved) {
        prepare(JSON.parse(saved));
        flag(true);
      }
    }
  }, [!!desk]);
  useEffect(() => {
    if (pending && desk && !modal.current?.open) modal.current?.showModal();
  }, [pending, !!desk]);
  function clear() {
    sessionStorage.removeItem("stock-job");
    prepare(undefined);
    flag(false);
    modal.current?.close();
  }
  const msg = error && (
    <p role="alert" className="warn">
      {error}
    </p>
  );
  if (!desk)
    return (
      <form
        className="login"
        onSubmit={(e) => {
          e.preventDefault();
          const password = new FormData(e.currentTarget).get("password");
          work(async () => {
            await api("/admin/login", { password });
            reload((n) => n + 1);
          });
        }}
      >
        <small>Private workspace</small>
        <h1>Manager sign-in</h1>
        {msg}
        <label>
          Manager password
          <input
            type="password"
            autoComplete="current-password"
            name="password"
            required
          />
        </label>
        <button className="cta" disabled={busy}>
          Sign in
        </button>
      </form>
    );
  const m = desk.metrics;
  const visible = desk.orders.filter(
    (o) =>
      (!filters.state || o.state === filters.state) &&
      (no(o.id) + " " + o.name)
        .toLowerCase()
        .includes(filters.query.toLowerCase()),
  );
  const active = visible.find((o) => o.id === chosen) || visible[0];
  const pages =
    tab === "History"
      ? desk.log.length === 12
      : desk.count > +filters.page * 12;
  const pager = (
    <div className="row pager">
      <button
        disabled={+filters.page <= 1}
        onClick={() => filter({ page: String(+filters.page - 1) })}
      >
        ← Previous
      </button>
      Page {filters.page}
      <button
        disabled={!pages}
        onClick={() => filter({ page: String(+filters.page + 1) })}
      >
        Next →
      </button>
    </div>
  );
  function exportCsv() {
    work(async () => {
      const data: Desk = await api(endpoint + "&export=yes");
      const rows = [
        ["Order", "Name", "Created", "State", "Payment", "USD"],
        ...data.orders.map((o) => [
          no(o.id),
          o.name,
          new Date(+o.created).toISOString(),
          o.state,
          o.payment,
          (o.total / 100).toFixed(2),
        ]),
      ];
      const csv = rows
        .map((r) =>
          r
            .map(
              (x) =>
                '"' +
                x.replace(/^[\s]*[=+@-]/, "'$&").replaceAll('"', '""') +
                '"',
            )
            .join(","),
        )
        .join("\r\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      );
      a.download = "luma-orders.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      note("Exported " + data.orders.length + " orders (up to 5,000)");
    });
  }
  return (
    <div className="ops">
      <div className="row heading deskTitle">
        <div>
          <small>Operations / Single warehouse</small>
          <h1>Store desk</h1>
        </div>
        <div>
          <button className="under" onClick={() => reload((n) => n + 1)}>
            Refresh
          </button>
          　
          {!preview && (
            <button
              className="under"
              onClick={() =>
                work(async () => {
                  await api("/admin/logout", {});
                  set(undefined);
                })
              }
            >
              Sign out
            </button>
          )}
        </div>
      </div>
      {preview && (
        <p>
          Browser sandbox · orders from this tab only. Reloading keeps this
          tab’s changes.
        </p>
      )}
      {!pending && msg}
      <div className="tabs">
        {["Overview", "Orders", "Review", "Inventory", "History"].map((x) => (
          <button
            key={x}
            className={tab === x ? "active" : ""}
            onClick={() => open(x, x === "Review" ? { state: "review" } : {})}
          >
            {x}
            {x === "Review" ? " · " + m.review : ""}
          </button>
        ))}
      </div>
      {!["History", "Inventory"].includes(tab) && (
        <div className="filters period">
          {(["from", "to"] as const).map((x) => (
            <label key={x}>
              {x === "from" ? "From" : "To"} (UTC)
              <input
                type="date"
                value={filters[x]}
                onChange={(e) => filter({ [x]: e.target.value })}
              />
            </label>
          ))}
          <button
            className="under"
            onClick={() => filter({ from: "", to: "" })}
          >
            All dates
          </button>
        </div>
      )}
      {tab === "Overview" ? (
        <>
          <div className="metrics">
            {[
              ["Orders", m.orders],
              ["Net sales", usd(m.sales)],
              ["Paid orders", m.paid],
              [
                "Mean paid order",
                usd(m.paid ? Math.round(m.sales / m.paid) : 0),
              ],
              ["Cancelled", m.cancelled],
              ["Ready to pack", m.packing],
              ["Review", m.review],
              ["Held now", m.held],
            ].map(([label, n]) => (
              <div key={label}>
                <small>{label}</small>
                <strong>{n}</strong>
              </div>
            ))}
          </div>
          <div className="split">
            <aside>
              <h3>Sales by order date</h3>
              <small>Latest 14 selling days · paid, excluding refunds</small>
              {!desk.chart.length && <p>No paid orders in this period.</p>}
              {desk.chart.map((d) => (
                <div className="bar" key={d.day}>
                  {d.day}
                  <b
                    style={{
                      width:
                        (d.sales /
                          Math.max(...desk.chart.map((x) => x.sales))) *
                          100 +
                        "%",
                    }}
                  />
                  {usd(d.sales)}
                </div>
              ))}
            </aside>
            <div>
              <h3>Stock watch · {m.low}</h3>
              <p>Two or fewer available now</p>
              {desk.stock
                .filter((x) => x.on_hand - x.reserved <= 2)
                .map((x) => (
                  <button
                    key={x.sku}
                    className="entry"
                    onClick={() => open("Inventory", { stock: x.sku })}
                  >
                    {x.name} · {x.color}
                    <span>{x.on_hand - x.reserved} left →</span>
                  </button>
                ))}
              <button
                className="cta"
                onClick={() => open("Review", { state: "review" })}
              >
                Review late payments · {m.review}
              </button>
            </div>
          </div>
        </>
      ) : tab === "History" ? (
        <>
          <h3>{filters.sku || "All operations"}</h3>
          {filters.sku && (
            <button className="under" onClick={() => filter({ sku: "" })}>
              All SKUs
            </button>
          )}
          {journal(desk.log)}
          {pager}
        </>
      ) : tab === "Inventory" ? (
        <>
          <div className="filters">
            <input
              aria-label="Search"
              placeholder="SKU or product"
              value={filters.stock}
              onChange={(e) => filter({ stock: e.target.value })}
            />
            <select
              aria-label="Category"
              value={filters.category}
              onChange={(e) => filter({ category: e.target.value })}
            >
              <option value="">All categories</option>
              {cats.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <button
              className="under"
              onClick={() => filter({ low: filters.low ? "" : "yes" })}
            >
              {filters.low ? "All stock" : "Low stock only"}
            </button>
          </div>
          {!desk.stock.length && <p>No matching products.</p>}
          {desk.stock
            .filter(
              (x) =>
                (x.sku + " " + x.name)
                  .toLowerCase()
                  .includes(filters.stock.toLowerCase()) &&
                (!filters.category || x.category === filters.category) &&
                (!filters.low || x.on_hand - x.reserved <= 2),
            )
            .map((x) => (
              <form
                key={x.sku + "-" + revision}
                className="inventory"
                onSubmit={(e) => {
                  e.preventDefault();
                  const d = new FormData(e.currentTarget);
                  prepare({
                    sku: x.sku,
                    delta: Number(d.get("delta")),
                    reason: String(d.get("reason")),
                    operation: crypto.randomUUID(),
                  });
                }}
              >
                <div>
                  <strong>
                    {x.name} · {x.color}
                  </strong>
                  <small>{x.sku}</small>
                  <button
                    type="button"
                    className="under"
                    onClick={() => open("History", { sku: x.sku })}
                  >
                    History
                  </button>
                </div>
                <span className={x.on_hand - x.reserved <= 2 ? "warn" : ""}>
                  {x.on_hand - x.reserved} available
                  <small>
                    {x.on_hand} on hand · {x.reserved} held
                  </small>
                </span>
                <input
                  name="delta"
                  type="number"
                  min="-1000"
                  max="1000"
                  placeholder="+/−"
                  aria-label="Stock change"
                  required
                />
                <input
                  name="reason"
                  placeholder="Reason"
                  aria-label="Reason"
                  required
                  minLength={3}
                  maxLength={120}
                />
                <button className="cta" disabled={busy}>
                  Adjust
                </button>
              </form>
            ))}
        </>
      ) : (
        <>
          <div className="filters">
            <input
              aria-label="Search"
              placeholder="Order number, name or email"
              value={filters.query}
              onChange={(e) => filter({ query: e.target.value })}
            />
            {tab === "Orders" && (
              <select
                aria-label="Order status"
                value={filters.state}
                onChange={(e) => filter({ state: e.target.value })}
              >
                <option value="">All statuses</option>
                {[
                  "reserved",
                  "paid",
                  "packing",
                  "shipped",
                  "delivered",
                  "expired",
                  "review",
                  "cancelled",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            )}
            <button className="under" onClick={exportCsv}>
              Export CSV
            </button>
          </div>
          <div className="split desk">
            <div>
              {!active && <p>No matching orders.</p>}
              {visible.map((o) => (
                <button
                  key={o.id}
                  className={"entry " + (o.id === active?.id ? "selected" : "")}
                  onClick={() => choose(o.id)}
                >
                  <span>
                    {no(o.id)} · {o.name}
                    <small>{stamp(o.created)}</small>
                  </span>
                  <span className={"pill " + o.state}>{o.state}</span>
                  {usd(o.total)}
                </button>
              ))}
              {pager}
            </div>
            {active && (
              <aside>
                <div className="ticket">{summary(active)}</div>
                {actions[active.state]?.map((state) => (
                  <button
                    key={state}
                    disabled={busy}
                    className={
                      "cta " + (state === "cancelled" ? "outline" : "")
                    }
                    onClick={() => {
                      if (
                        state === "cancelled" &&
                        !confirm("Cancel this order and simulate a refund?")
                      )
                        return;
                      work(async () => {
                        await api("/admin", { id: active.id, state });
                        reload((n) => n + 1);
                        note("Order updated");
                      });
                    }}
                  >
                    {state === "cancelled"
                      ? "Cancel & refund"
                      : "Mark " + state}
                  </button>
                ))}
                <h4>Order timeline</h4>
                <div className="timeline">
                  {journal(
                    desk.timeline.filter((l) => l.order_id === active.id),
                  )}
                </div>
              </aside>
            )}
          </div>
        </>
      )}
      <dialog
        ref={modal}
        onCancel={(e) => {
          if (uncertain || busy) e.preventDefault();
          else clear();
        }}
      >
        {pending && (
          <>
            <h2>{uncertain ? "Check adjustment" : "Confirm adjustment"}</h2>
            <p>
              {pending.sku} · {pending.delta > 0 ? "+" : ""}
              {pending.delta} units · {pending.reason}
            </p>
            {msg}
            {uncertain && (
              <p>
                The response was interrupted. Repeat the same operation safely
                to confirm the result.
              </p>
            )}
            <button
              className="cta"
              disabled={busy}
              onClick={() =>
                work(async () => {
                  sessionStorage.setItem("stock-job", JSON.stringify(pending));
                  try {
                    await api("/admin", pending);
                  } catch (e) {
                    const code = (e as Error & { status: number }).status;
                    if (code === 409 || code === 422) {
                      flag(false);
                      sessionStorage.removeItem("stock-job");
                    } else flag(true);
                    throw e;
                  }
                  clear();
                  reload((n) => n + 1);
                  note("Adjustment recorded");
                })
              }
            >
              {uncertain ? "Check and retry" : "Confirm change"}
            </button>{" "}
            {!uncertain && (
              <button disabled={busy} className="under" onClick={clear}>
                Back
              </button>
            )}
          </>
        )}
      </dialog>
    </div>
  );
}
