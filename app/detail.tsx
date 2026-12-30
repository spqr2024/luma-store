import { useRef, useState, useEffect } from "react";
import {
  picture,
  finishes,
  Icon,
  usd,
  type Product,
  read,
  write,
  productLink,
} from "./shared";
export const copy = [
  "A curved oak rail wraps around a woven seat, leaving room for your shoulders to move.",
  "Slender spindles give the back a light silhouette around a crowded dining table.",
  "A continuous metal frame carries two softly stitched leather panels.",
  "Rounded bouclé pads soften the straight lines of a pale timber frame.",
  "One bent shell follows the curve of your back. The exposed edge reveals its layers.",
  "Broad walnut uprights and a slab seat bring a strong outline to a quiet room.",
  "Vertical fluting catches the light around a single pedestal, keeping the perimeter clear for chairs.",
  "An oval walnut surface sits low on two solid supports, with no sharp corners along the sofa.",
  "The clear top and fine steel rings leave the rug beneath in view.",
  "A slim pair of drawers keeps pencils and notebooks close without crowding the work surface.",
  "Small natural pits give each face of the stone cube a different texture.",
  "A long, dark table with a braced trestle base for shared meals and wide project layouts.",
  "A low, enveloping seat in looped fabric. The rounded arms flow into a continuous back.",
  "An upholstered tub with a compact footprint and a generous curved back.",
  "Warm leather cushions sit inside an open walnut frame with gently angled arms.",
  "Loose linen cushions rest on a clean oak frame with broad, flat arms.",
  "A curved velvet back flows into a deep seat for a reading corner.",
  "The tension of a leather sling meets the polished curves of a tubular frame.",
  "A low dome reflects warm light down onto a desk or bedside table.",
  "A frosted globe rests on a small walnut cylinder, casting light in every direction.",
  "An adjustable arm places a focused pool of light exactly where you read or sketch.",
  "A pleated shade softens the light above a textured ceramic base.",
  "The mirrored dome picks up subtle colours from its surroundings.",
  "A narrow upright and angled shade put a reading light beside a chair without filling the room.",
];
export function Detail({
  p,
  all,
  add,
  love,
}: {
  p: Product;
  all: Product[];
  add: (p: Product, n: number) => void;
  love: React.ReactNode;
}) {
  const [view, show] = useState(0),
    [qty, quantity] = useState(1),
    dialog = useRef<HTMLDialogElement>(null),
    start = useRef(0);
  useEffect(
    () =>
      write(
        "recent",
        [p.sku, ...read("recent").filter((s: string) => s !== p.sku)].slice(
          0,
          8,
        ),
      ),
    [p.sku],
  );
  const [w, d, h] = p.size.split(" × ");
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => {
      start.current = e.touches[0].clientX;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const x = start.current - e.changedTouches[0].clientX;
      if (Math.abs(x) > 42) show((view + (x > 0 ? 1 : 2)) % 3);
    },
  };
  const pic = (
    <img
      src={picture(p, view)}
      alt={
        p.name + " · " + p.color + " · " + ["front", "side", "material"][view]
      }
    />
  );
  return (
    <>
      <p className="crumb">
        <a href="#shop">Shop</a> /{" "}
        <a href={"#shop?type=" + p.category}>{p.category}</a> / {p.name}
      </p>
      <div className="split">
        <div className="gallery">
          <button
            className="primaryPic"
            aria-label="Enlarge photo"
            {...swipe}
            onClick={() => dialog.current?.showModal()}
          >
            {pic}
            <span>＋ Zoom</span>
          </button>
          <div>
            {[0, 1, 2].map((n) => (
              <button key={n} aria-pressed={view === n} onClick={() => show(n)}>
                <img src={picture(p, n)} alt={["Front", "Side", "Detail"][n]} />
              </button>
            ))}
          </div>
          <dialog
            className="zoom"
            ref={dialog}
            {...swipe}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") show((view + 2) % 3);
              if (e.key === "ArrowRight") show((view + 1) % 3);
            }}
          >
            {pic}
            <div>
              <button onClick={() => show((view + 2) % 3)}>← Previous</button>
              <button onClick={() => dialog.current?.close()}>Close</button>
              <button onClick={() => show((view + 1) % 3)}>Next →</button>
            </div>
          </dialog>
        </div>
        <div className="info">
          <small>
            {p.category} / {p.sku}
          </small>
          <h1>{p.name}</h1>
          <h3>{usd(p.price)}</h3>
          <p>{copy[p.image]}</p>
          <p>
            {p.material} · W × D × H &nbsp; {p.size} cm
          </p>
          <hr />
          <strong>Finish</strong>
          <div className="tabs">
            {all
              .filter((x) => x.slug === p.slug)
              .map((x) => (
                <a
                  className={x.sku === p.sku ? "picked" : ""}
                  key={x.sku}
                  href={productLink(x.sku)}
                >
                  <b style={{ background: finishes[x.color] }} />
                  {x.color}
                </a>
              ))}
          </div>
          <small>
            {p.color} ·{" "}
            {p.available === 1
              ? "Last one"
              : p.available
                ? p.available + " available"
                : "Out of stock"}
          </small>
          <div className="row buy">
            <div className="qty">
              <button
                aria-label="One less"
                disabled={qty <= 1}
                onClick={() => quantity(qty - 1)}
              >
                −
              </button>
              {qty}
              <button
                aria-label="One more"
                disabled={qty >= Math.min(99, p.available)}
                onClick={() => quantity(qty + 1)}
              >
                +
              </button>
            </div>
            <button
              className="cta"
              disabled={!p.available}
              onClick={() => add(p, qty)}
            >
              Add to bag · {usd(p.price * qty)}
            </button>
            {love}
          </div>
          <details>
            <summary>Dimensions in cm</summary>
            <svg viewBox="0 0 320 170" role="img" aria-label={p.size + " cm"}>
              <path
                d="M64 55h140v76H64z M64 55l50-30h140l-50 30v76l50-30V25 M64 142h140 M53 55v76"
                stroke="#596247"
                fill="#88976614"
              />
              <text x="100" y="162">
                W {w}
              </text>
              <text x="0" y="100">
                H {h}
              </text>
              <text x="242" y="126">
                D {d}
              </text>
            </svg>
          </details>
          <details open>
            <summary>Care guide</summary>
            <p>{p.care}</p>
          </details>
          <details>
            <summary>Delivery</summary>
            <p>
              One demo zone. $25 below $500, free from $500. Stock is held for
              15 minutes after checkout.
            </p>
          </details>
        </div>
      </div>
    </>
  );
}
