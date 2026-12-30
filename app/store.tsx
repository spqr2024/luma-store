"use client";
import { useState, useEffect, useRef } from "react";
import {
  api,
  asset,
  productLink,
  preview,
  read,
  write,
  go,
  Icon,
  Link,
  no,
  usd,
  stamp,
  picture,
  cats,
  finishes,
  type Product,
  type Order,
  type Line,
} from "./shared";
import { Manager } from "./manager";
import { InventoryLab } from "./lab";
import { Detail } from "./detail";
import initial from "./catalog.json";
export default function Store({
  initialRoute = "home",
}: {
  initialRoute?: string;
}) {
  const [ready, hydrated] = useState(false);
  const [url, setUrl] = useState(initialRoute),
    [all, setAll] = useState<Product[]>(initial),
    [bag, setBag] = useState<Line[]>([]),
    [saved, setSaved] = useState<string[]>([]);
  const [menu, setMenu] = useState(false),
    [toast, setToast] = useState(""),
    [error, setError] = useState(""),
    [view, setView] = useState(0),
    [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<Order>(),
    [time, setTime] = useState(0),
    [last, setLast] = useState("");
  const [route, qstr] = url.split("?"),
    params = new URLSearchParams(qstr),
    get = (k: string) => params.get(k) || "";
  const [screen, id, key] = route.split("/");
  const [recover, setRecover] = useState(false);
  async function restoreCheckout(retry = false) {
    const pending = JSON.parse(sessionStorage.getItem("checkout") || "null");
    if (!pending) return;
    try {
      const r = await api(retry ? "/orders" : "/orders/recover", {
        ...JSON.parse(pending.body),
        key: pending.key,
      });
      const path = "track/" + r.id + "/" + r.token;
      sessionStorage.setItem("last", path);
      sessionStorage.removeItem("checkout");
      update([]);
      setRecover(false);
      setError("");
      go(path);
    } catch (e) {
      const status = (e as Error & { status?: number }).status;
      if (status === 409 || status === 422) {
        setRecover(false);
        sessionStorage.removeItem("checkout");
        await refresh();
        throw e;
      }
      setRecover(true);
      if (status !== 404)
        throw Error(
          "Connection interrupted. Check your previous order before continuing.",
        );
    }
  }
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function note(text: string) {
    setToast(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 3000);
  }
  function fail(e: Error) {
    setError(e.message);
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      fail(e as Error);
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    setAll(await api("/catalog"));
  }
  useEffect(() => {
    function navigate() {
      hydrated(true);
      const dest =
        location.hash.slice(1) ||
        (location.pathname.startsWith("/products/")
          ? "item/" + location.pathname.split("/")[2]
          : location.pathname === "/shop"
            ? "shop" + location.search
            : "home");
      if (dest.startsWith("item/")) {
        const sku = dest.split("/")[1];
        write(
          "recent",
          [sku, ...read("recent").filter((s: string) => s !== sku)].slice(0, 8),
        );
      }

      setUrl(dest);
      setMenu(false);
      setView(0);
      setError("");
      setToast("");
      setOrder(undefined);
      setBag(read("bag"));
      setSaved(read("saved"));
      setLast(sessionStorage.getItem("last") || "");
      refresh().catch(fail);
      if (
        (dest === "checkout" || dest === "bag") &&
        sessionStorage.getItem("checkout")
      ) {
        setRecover(true);
        restoreCheckout().catch(fail);
      }
      window.scrollTo(0, 0);
      if (dest !== "home")
        document.getElementById("content")?.focus({ preventScroll: true });
    }
    navigate();
    window.addEventListener("hashchange", navigate);
    window.addEventListener("storage", navigate);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("storage", navigate);
    };
  }, []);
  useEffect(() => {
    if (screen !== "track") return;
    let alive = true;
    const load = () =>
      api("/orders/" + id, undefined, key)
        .then((o) => {
          if (alive) {
            setOrder(o);
            setTime(Date.now());
          }
        })
        .catch((e) => {
          if (alive) {
            setOrder(undefined);
            fail(e);
          }
        });
    load();
    const t = setInterval(load, 3000),
      clock = setInterval(() => setTime(Date.now()), 1000);
    return () => {
      alive = false;
      clearInterval(t);
      clearInterval(clock);
    };
  }, [url]);
  const sku = (s: string) => all.find((x) => x.sku === s)!;
  const products = all.filter((p, i) => !i || all[i - 1].slug !== p.slug);
  function update(lines: Line[]) {
    setBag(lines);
    write("bag", lines);
    if (!lines.length && !recover) sessionStorage.removeItem("checkout");
  }
  function favorite(s: string) {
    const next = saved.includes(s)
      ? saved.filter((v) => v !== s)
      : [...saved, s];
    setSaved(next);
    write("saved", next);
  }
  function add(p: Product, n = 1) {
    if (sessionStorage.getItem("checkout")) {
      go("checkout");
      return;
    }
    const old = bag.find((l) => l.sku === p.sku);
    if (old && old.price !== p.price) {
      go("bag");
      return;
    }
    if ((old?.qty || 0) + n > Math.min(99, p.available)) {
      note("No more available in this finish");
      return;
    }
    update(
      old
        ? bag.map((l) => (l === old ? { ...l, qty: l.qty + n } : l))
        : [...bag, { sku: p.sku, qty: n, price: p.price }],
    );
    if (screen === "saved") favorite(p.sku);
    note(p.name + " added to bag");
  }
  const count = bag.reduce((s, l) => s + l.qty, 0);
  const invalid = bag.some(
    (l) =>
      !sku(l.sku) ||
      sku(l.sku).available < l.qty ||
      sku(l.sku).price !== l.price,
  );
  const subtotal = bag.reduce(
      (s, l) => s + (sku(l.sku)?.price || 0) * l.qty,
      0,
    ),
    fee = subtotal >= 50000 ? 0 : 2500;
  const love = (p: Product) => (
    <button
      className="love"
      aria-label={"Save " + p.name + " " + p.color}
      aria-pressed={saved.includes(p.sku)}
      onClick={() => favorite(p.sku)}
    >
      <Icon i="heart" on={saved.includes(p.sku)} />
    </button>
  );
  function cards(items: Product[]) {
    return (
      <div className="grid">
        {items.map((p) => (
          <article key={p.sku}>
            <div className="photo">
              <a href={productLink(p.sku)}>
                <img
                  loading="lazy"
                  src={picture(p)}
                  alt={p.name + " in " + p.color}
                />
              </a>
              {love(p)}
              {p.available <= 1 && (
                <small className="tag">
                  {p.available ? "Last one" : "Sold out"}
                </small>
              )}
            </div>
            <div className="row caption">
              <div>
                <a className="name" href={productLink(p.sku)}>
                  {p.name}
                </a>
                <small>
                  {p.material} · {p.color}
                </small>
              </div>
              <strong>{usd(p.price)}</strong>
            </div>
            <div className="row">
              <button
                className="quick"
                disabled={!p.available}
                onClick={() => add(p)}
              >
                <Icon i="plus" />
                {screen === "saved" ? "Move to bag" : "Add to bag"}
              </button>
              <div className="dots">
                {all
                  .filter((x) => x.slug === p.slug)
                  .map((x) => (
                    <a
                      key={x.sku}
                      aria-label={x.color + " " + x.name}
                      title={x.color}
                      href={productLink(x.sku)}
                      style={{ background: finishes[x.color] }}
                    />
                  ))}
              </div>
            </div>
          </article>
        ))}
      </div>
    );
  }
  function heading(title: string, sub: string) {
    return (
      <div className="row heading">
        <div>
          <small>{sub}</small>
          <h1>{title}</h1>
        </div>
        {screen !== "shop" && (
          <a href="#shop" className="under">
            All pieces ↗
          </a>
        )}
      </div>
    );
  }
  function empty(text: string) {
    return (
      <div className="empty">
        <h2>{text}</h2>
        <Link to="shop" label="Browse all pieces" />
      </div>
    );
  }
  function home() {
    return (
      <>
        <section className="hero">
          <img
            fetchPriority="high"
            srcSet={
              preview
                ? undefined
                : "/images/home-small.webp 840w, /images/home.webp 1600w"
            }
            sizes="100vw"
            src={asset("home.webp")}
            alt="Moss armchair and walnut table in a sunlit room"
          />
          <div className="heroText">
            <small>01 &nbsp; / &nbsp; The living edit</small>
            <h1>
              Room to
              <br />
              <em>slow down.</em>
            </h1>
            <p>
              Considered furniture and lighting for the rhythms of everyday
              life.
            </p>
            <Link to="shop" label="Shop the collection" />
          </div>
          <a
            href={productLink("MORA-1")}
            className="spot"
            aria-label={"Mora Armchair \u00b7 $720"}
          >
            <Icon i="plus" />
            <span>Mora Armchair · $720</span>
          </a>
          <a
            className="spot tableSpot"
            href={productLink("ISLE-1")}
            aria-label={"Isle Table \u00b7 $460"}
          >
            <Icon i="plus" />
            <span>Isle Table · $460</span>
          </a>
          <a href="#shop?room=Living+room" className="roomLink">
            Shop this room <Icon i="arrow" />
          </a>
        </section>
        <section className="wrap">
          <div className="row heading">
            <div>
              <small>Our collection</small>
              <h2>Everyday favourites</h2>
            </div>
            <a className="under" href="#shop">
              View all 24 ↗
            </a>
          </div>
          {cards(
            [0, 18, 12, 7]
              .map((i) => products.find((x) => x.image === i)!)
              .filter(Boolean),
          )}
          <div className="row heading">
            <div>
              <small>Find your space</small>
              <h2>Shop by room</h2>
            </div>
          </div>
          <div className="grid rooms">
            {["Dining room", "Living room", "Workspace", "Bedroom"].map(
              (room, i) => (
                <a key={room} href={"#shop?room=" + encodeURIComponent(room)}>
                  <img
                    loading="lazy"
                    alt=""
                    src={picture(
                      products.find((x) => x.image === [6, 12, 20, 21][i]) ||
                        products[0],
                      2,
                    )}
                  />
                  <span>
                    {room}
                    <Icon i="arrow" />
                  </span>
                </a>
              ),
            )}
          </div>
          <div className="editorial">
            <img
              loading="lazy"
              src={asset("dining.webp")}
              alt="Fluted oak dining table with spindle chairs"
            />
            <aside>
              <small>02 / The dining edit</small>
              <h2>Gather around.</h2>
              <p>Rounded edges, sculpted oak and seats to linger in.</p>
              <Link to="shop?room=Dining+room" label="Explore dining" />
            </aside>
          </div>
          <h2 className="heading">Material library</h2>
          <div className="grid rooms">
            {["Oak", "Leather", "Bouclé", "Brass"].map((m) => {
              const x = products.find((y) => y.material === m);
              return x ? (
                <a key={m} href={"#shop?material=" + encodeURIComponent(m)}>
                  <img loading="lazy" alt="" src={picture(x, 2)} />
                  <span>{m} ↗</span>
                </a>
              ) : null;
            })}
          </div>
          {recent()}
        </section>
      </>
    );
  }
  function shop() {
    const opts = (k: string, label: string, v: string[]) => (
      <label>
        {label}
        <select value={get(k)} onChange={(e) => filter(k, e.target.value)}>
          <option value="">All</option>
          {v.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    );
    function filter(k: string, v: string) {
      if (v) params.set(k, v);
      else params.delete(k);
      go("shop" + (params.size ? "?" + params : ""));
    }
    const matches = all.filter(
      (p) =>
        (!get("q") ||
          [p.name, p.material, p.color, p.sku]
            .join(" ")
            .toLowerCase()
            .includes(get("q").toLowerCase())) &&
        (!get("type") || p.category === get("type")) &&
        (!get("material") || get("material") === p.material) &&
        (!get("room") || get("room") === p.room) &&
        (!get("stock") || p.available > 0) &&
        (!get("budget") || p.price <= +get("budget") * 100) &&
        (!get("width") || parseInt(p.size) <= +get("width")),
    );
    const list = matches.filter(
      (p, i) => matches.findIndex((x) => p.slug === x.slug) === i,
    );
    if (get("sort"))
      list.sort((a, b) =>
        get("sort") === "Name"
          ? a.name.localeCompare(b.name)
          : (a.price - b.price) * (get("sort") === "Highest price" ? -1 : 1),
      );
    return (
      <>
        {heading("The collection", list.length + " pieces")}
        <form
          className="finder"
          key={get("q")}
          onSubmit={(e) => {
            e.preventDefault();
            filter("q", String(new FormData(e.currentTarget).get("q")).trim());
          }}
        >
          <input
            type="search"
            name="q"
            aria-label="Search collection"
            placeholder="Search by name, finish or material"
            defaultValue={get("q")}
          />
          <button aria-label="Search" className="cta">
            <Icon i="search" />
          </button>
        </form>
        <div className="tabs">
          {["", ...cats].map((c) => (
            <button
              key={c}
              className={get("type") === c ? "active" : ""}
              onClick={() => filter("type", c)}
            >
              {c || "Shop all"}
            </button>
          ))}
        </div>
        <div className="filters">
          {opts(
            "material",
            "Material",
            [...new Set(products.map((p) => p.material))].sort(),
          )}
          {opts("room", "Room", [...new Set(products.map((p) => p.room))])}
          {opts("budget", "Max USD", [
            "100",
            "150",
            "250",
            "500",
            "750",
            "1000",
          ])}
          {opts("width", "Max width (cm)", ["40", "50", "80", "100", "150"])}
          {opts("stock", "Availability", ["In stock"])}
          {opts("sort", "Sort by", ["Lowest price", "Highest price", "Name"])}
          <a className="under" href="#shop">
            Reset
          </a>
        </div>
        {list.length ? cards(list) : empty("No pieces match these filters.")}
      </>
    );
  }
  function item(p: Product) {
    if (!p) return empty("Piece unavailable");
    return (
      <>
        <Detail key={p.sku} p={p} all={all} add={add} love={love(p)} />
        <h2 className="heading">You might also like</h2>
        {cards(
          products
            .filter((x) => x.category === p.category && x.slug !== p.slug)
            .slice(0, 4),
        )}
        {recent(p.sku)}
      </>
    );
  }
  function recent(current = "") {
    if (!ready) return null;
    const items = read("recent")
      .filter((x: string) => x !== current)
      .map(sku)
      .filter(Boolean)
      .slice(0, 4);
    return items.length ? (
      <>
        <h2 className="heading">Recently viewed</h2>
        {cards(items)}
      </>
    ) : null;
  }
  function lines(items: Line[], edit = false) {
    return items.map((l) => {
      const p = l.snapshot ? { ...l.snapshot, sku: l.sku } : sku(l.sku);
      const remove = () => update(bag.filter((x) => x.sku !== l.sku));
      if (!p)
        return (
          <div key={l.sku}>
            {l.sku} unavailable{" "}
            {edit && <button onClick={remove}>Remove</button>}
          </div>
        );
      const change = (qty: number) =>
        update(bag.map((x) => (x.sku === l.sku ? { ...x, qty } : x)));
      return (
        <div className="line" key={l.sku}>
          <img loading="lazy" src={picture(p)} alt="" />
          <div>
            <a className="name" href={productLink(p.sku)}>
              {p.name}
            </a>
            <small>
              {p.color} · {p.sku}
            </small>
            {edit ? (
              <>
                <div className="qty">
                  <button
                    aria-label="Decrease"
                    onClick={() => change(l.qty - 1)}
                    disabled={l.qty <= 1}
                  >
                    −
                  </button>
                  {l.qty}
                  <button
                    aria-label="Increase"
                    disabled={l.qty >= Math.min(99, p.available)}
                    onClick={() => change(l.qty + 1)}
                  >
                    +
                  </button>
                </div>{" "}
                <button className="under" onClick={remove}>
                  Remove
                </button>
                {l.qty > p.available && (
                  <p className="warn">
                    Only {p.available} available. Adjust your bag.
                  </p>
                )}
                {p.price !== l.price && (
                  <button
                    className="warn under"
                    onClick={() =>
                      update(
                        bag.map((x) =>
                          x.sku === p.sku ? { ...x, price: p.price } : x,
                        ),
                      )
                    }
                  >
                    Price changed from {usd(l.price)}. Accept {usd(p.price)}
                  </button>
                )}
              </>
            ) : (
              <small>
                Qty {l.qty} × {usd(l.price)}
              </small>
            )}
          </div>
          <strong>{usd(l.qty * (edit ? p.price : l.price))}</strong>
        </div>
      );
    });
  }
  const totals = (n: number, f: number) => (
    <>
      <p className="row">
        Subtotal <span>{usd(n - f)}</span>
      </p>
      <p className="row">
        Delivery <span>{f ? usd(f) : "Free"}</span>
      </p>
      <hr />
      <h3 className="row">
        Total <span>{usd(n)}</span>
      </h3>
    </>
  );
  function cart(checkout = false) {
    if (recover)
      return (
        <aside className="recover">
          <h2>Recover checkout</h2>
          <p>
            We kept the original order reference. Check it or retry with the
            same details. Your items will only be reserved once.
          </p>
          <button
            className="cta"
            disabled={busy}
            onClick={() => run(() => restoreCheckout())}
          >
            Check existing order
          </button>
          <button
            className="cta outline"
            disabled={busy}
            onClick={() => run(() => restoreCheckout(true))}
          >
            Retry same checkout
          </button>
        </aside>
      );
    if (!bag.length) return empty("Your bag is empty.");
    return (
      <>
        {heading(checkout ? "Guest checkout" : "Your bag", count + " items")}
        <div className="split">
          <div>
            {checkout ? (
              <form
                id="checkout"
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  run(async () => {
                    const body = JSON.stringify({ ...form, items: bag });
                    let saved = JSON.parse(
                      sessionStorage.getItem("checkout") || "{}",
                    );
                    if (saved.body !== body) {
                      saved = { body, key: crypto.randomUUID() };
                      sessionStorage.setItem("checkout", JSON.stringify(saved));
                    }
                    await restoreCheckout(true);
                  });
                }}
              >
                <h2>Delivery details</h2>
                <p>Fictional data only. No emails are sent.</p>
                <label>
                  Demo name
                  <input
                    required
                    name="name"
                    maxLength={50}
                    autoComplete="off"
                    defaultValue="Alex Reed"
                  />
                </label>
                <label>
                  Test email
                  <input
                    required
                    type="email"
                    name="email"
                    autoComplete="off"
                    defaultValue="alex@example.org"
                  />
                </label>
                <label>
                  Demo address
                  <select name="address">
                    <option>Oak House</option>
                    <option>Elm Studio</option>
                    <option>Birch Loft</option>
                  </select>
                </label>
                <label>
                  Delivery window
                  <select name="method">
                    <option>Weekday</option>
                    <option>Saturday</option>
                  </select>
                </label>
                <a className="under" href="#bag">
                  Edit bag
                </a>
              </form>
            ) : (
              lines(bag, true)
            )}
          </div>
          <aside>
            <h3>Order summary</h3>
            {checkout && lines(bag)}
            {totals(subtotal + fee, fee)}
            {invalid ? (
              <a href="#bag" className="warn">
                Review stock and prices in your bag
              </a>
            ) : checkout ? (
              <button className="cta" form="checkout" disabled={busy}>
                Reserve & continue <Icon i="arrow" />
              </button>
            ) : (
              <Link to="checkout" label="Checkout" />
            )}
            <p>
              {checkout
                ? "We hold your items for 15 minutes. No card details required."
                : "Items are not reserved until checkout. Free delivery from $500."}
            </p>
          </aside>
        </div>
      </>
    );
  }
  function summary(o: Order) {
    return (
      <>
        <h3 className="row">
          {no(o.id)} <span className="pill">{o.state}</span>
        </h3>
        <p>
          {o.name} · {o.address} · {o.method}
        </p>
        {lines(o.items)}
        {totals(o.total, o.shipping)}
        <p>
          Payment · <strong>{o.payment}</strong>
        </p>
        <p>
          Fulfilment ·{" "}
          {
            (
              {
                reserved: "Awaiting payment",
                paid: "Awaiting packing",
                packing: "Packing",
                review: "On hold for manual review",
                expired: "Hold released",
                cancelled: "Cancelled",
                shipped: "Shipped",
                delivered: "Delivered",
              } as Record<string, string>
            )[o.state]
          }
        </p>
      </>
    );
  }
  function track(o: Order) {
    const sec = Math.max(0, Math.ceil((+o.expires - time) / 1000));
    return (
      <>
        {heading(
          o.state === "reserved"
            ? "Test payment"
            : o.state === "review"
              ? "Payment review"
              : o.state === "paid"
                ? "Order confirmed"
                : "Order status",
          "Guest order",
        )}
        <div className="split">
          <div>{summary(o)}</div>
          <aside>
            {o.state === "reserved" ? (
              <>
                <h2>
                  Held for {Math.floor(sec / 60)}:
                  {String(sec % 60).padStart(2, "0")}
                </h2>
                <p>
                  {o.payment === "processing"
                    ? "Waiting for a simulated response. This takes about 12 seconds."
                    : o.payment === "declined"
                      ? "Payment declined. Your reservation is still active. Try again."
                      : "Choose a simulated outcome. No money will move."}
                </p>
                {["success", "decline", "delay"].map((mode, i) => (
                  <button
                    key={mode}
                    className={"cta " + (i ? "outline" : "")}
                    disabled={busy || !sec || o.payment === "processing"}
                    onClick={() =>
                      run(async () => {
                        await api("/orders/" + id + "/simulate", { mode }, key);
                        setOrder(await api("/orders/" + id, undefined, key));
                      })
                    }
                  >
                    {
                      [
                        "Simulate success",
                        "Simulate decline",
                        "Delay response",
                      ][i]
                    }
                  </button>
                ))}
              </>
            ) : (
              <>
                <h2>
                  {o.state === "review"
                    ? "Manual check required"
                    : "Your order"}
                </h2>
                <p>
                  {o.state === "review"
                    ? "Payment arrived after expiry. Nothing will ship automatically."
                    : "The latest status appears here automatically."}
                </p>
              </>
            )}
            <hr />
            {preview ? (
              <p>
                Return to this tab to track the demo order. Only this session
                has access.
              </p>
            ) : (
              <>
                <button
                  className="under"
                  onClick={() =>
                    run(async () => {
                      await navigator.clipboard.writeText(location.href);
                      note("Private guest link copied");
                    })
                  }
                >
                  Copy private guest link
                </button>
                <p>Keep this link private. Expires {stamp(o.guest_until)}.</p>
              </>
            )}
          </aside>
        </div>
      </>
    );
  }
  function content() {
    if (screen === "home") return home();
    if (screen === "shop") return shop();
    if (screen === "item") return item(sku(id));
    if (screen === "saved")
      return (
        <>
          {heading("Saved pieces", "Your shortlist")}
          {saved.some(sku)
            ? cards(saved.map(sku).filter(Boolean))
            : empty("Save pieces with the heart icon.")}
        </>
      );
    if (screen === "bag" || screen === "checkout")
      return cart(screen === "checkout");
    if (screen === "track") return order ? track(order) : <p>Private order</p>;
    if (screen === "manager") return <Manager summary={summary} note={note} />;
    if (screen === "live") return <InventoryLab />;
    return empty("Page not found");
  }
  return (
    <>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("content")?.focus();
        }}
      >
        Skip to content
      </a>
      <div className="demo">
        Demo store · No real payments{preview ? " · Browser sandbox" : ""}
      </div>
      <header>
        <button
          className="mobile"
          aria-label="Menu"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <Icon i={menu ? "close" : "menu"} />
        </button>
        <a className="logo" href="#home" onClick={() => setMenu(false)}>
          luma<span>.</span>
        </a>
        <nav className={menu ? "show" : ""} onClick={() => setMenu(false)}>
          <a href={preview ? "#shop" : "/shop"}>Shop all</a>
          {cats.map((c) => (
            <a key={c} href={"#shop?type=" + c}>
              {c}
            </a>
          ))}
          <a className="labLink" href="#live">
            Live demo
          </a>
          <a className="mobile" href="#manager">
            Manager
          </a>
        </nav>
        <div className="tools" onClick={() => setMenu(false)}>
          <a aria-label="Saved" href="#saved">
            <Icon i="heart" on={!!saved.length} />
          </a>
          <a aria-label="Bag" href="#bag">
            <Icon i="bag" />
            <span>{count}</span>
          </a>
        </div>
      </header>
      {error && (
        <div role="alert" className="alert">
          {error} <button onClick={() => setError("")}>Dismiss</button>
        </div>
      )}
      <main
        id="content"
        tabIndex={-1}
        className={screen === "home" ? "" : "wrap"}
      >
        {all.length ? content() : <p className="empty">Loading collection…</p>}
      </main>
      <footer>
        <a className="logo" href="#home">
          luma.
        </a>
        {preview && (
          <button
            onClick={() => {
              sessionStorage.removeItem("sandbox11");
              sessionStorage.removeItem("stock-job");
              sessionStorage.removeItem("last");
              sessionStorage.removeItem("checkout");
              write("bag", []);
              write("saved", []);
              write("recent", []);
              location.hash = "home";
              location.reload();
            }}
          >
            Reset demo
          </button>
        )}
        <span>Furniture & lighting · USD</span>
        <a href="#live">Live Inventory Demo</a>
        <a href="#shop">Collection</a>
        {last && <a href={"#" + last}>Last order</a>}
        <a href="#manager">Manager</a>
      </footer>
      {toast.includes("added to bag") && (
        <aside className="mini">
          <div className="row">
            <h3>Your bag · {count}</h3>
            <button aria-label="Close bag preview" onClick={() => setToast("")}>
              <Icon i="close" />
            </button>
          </div>
          {lines(bag.slice(-2))}
          <Link to="bag" label={"View bag · " + usd(subtotal)} />
        </aside>
      )}
      {toast && !toast.includes("added to bag") && (
        <div className="toast" role="status">
          {toast} {toast.includes("bag") && <a href="#bag">View bag ↗</a>}
        </div>
      )}
    </>
  );
}
