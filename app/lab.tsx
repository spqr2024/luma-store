"use client";
import { useState } from "react";
import { asset } from "./shared";
type Stage =
  | "Ready"
  | "Reserved"
  | "Declined"
  | "Paid"
  | "Expired"
  | "Review"
  | "Refunded";
export function InventoryLab() {
  const [states, set] = useState<Record<string, Stage>>({}),
    [log, events] = useState<string[]>([]);
  const held = Object.values(states).some(
      (x) => x === "Reserved" || x === "Declined",
    ),
    sold = Object.values(states).includes("Paid"),
    free = !held && !sold;
  function record(text: string) {
    events((l) => [text, ...l]);
  }
  function reserve(who: string) {
    if (!free) {
      record(who + " · Not enough stock. No charge.");
      return;
    }
    set({ ...states, [who]: "Reserved" });
    record(who + " · One chair held for 15 minutes.");
  }

  return (
    <section className="lab">
      <div className="row heading">
        <div>
          <small>Interactive walkthrough · Browser simulation</small>
          <h1>Live Inventory Demo</h1>
        </div>
        <button
          className="under"
          onClick={() => {
            set({});
            events([]);
          }}
        >
          Reset demo
        </button>
      </div>
      <p>
        Two shoppers. One chair. Choose who reserves it first and follow each
        stock change. This sandbox never touches the store database.
      </p>
      <div className="ledger">
        <img alt="Block Chair" src={asset("5-0.webp")} />
        <div>
          <small>BLOCK-1 / Walnut</small>
          <h3>Block Chair</h3>
        </div>
        {[
          ["On hand", +!sold],
          ["Reserved", +held],
          ["Available", +free],
        ].map(([k, n]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      <div className="duo">
        {["Buyer A", "Buyer B"].map((who) => {
          const state = states[who] || "Ready",
            holding = state === "Reserved" || state === "Declined";
          function act(next: Stage, text: string) {
            set({ ...states, [who]: next });
            record(who + " \u00b7 " + text);
          }
          return (
            <aside
              key={who}
              className={holding || state === "Paid" ? "owner" : ""}
            >
              <div className="row">
                <h2>{who}</h2>
                <span className="pill">
                  {state === "Ready" && !free ? "Unavailable" : state}
                </span>
              </div>
              {["Ready", "Expired", "Refunded"].includes(state) ? (
                <button className="cta" onClick={() => reserve(who)}>
                  Reserve last chair
                </button>
              ) : null}
              {holding && (
                <>
                  <button
                    className="cta"
                    onClick={() =>
                      act("Paid", "Payment confirmed. One unit deducted.")
                    }
                  >
                    {state === "Declined"
                      ? "Retry payment"
                      : "Pay successfully"}
                  </button>
                  <button
                    className="outline cta"
                    onClick={() =>
                      act("Declined", "Decline. The reservation stays active.")
                    }
                  >
                    Decline payment
                  </button>
                  <button
                    className="outline cta"
                    onClick={() =>
                      act(
                        "Expired",
                        "15 minutes elapsed. The hold was released.",
                      )
                    }
                  >
                    Advance 15 minutes
                  </button>
                </>
              )}
              {state === "Expired" && (
                <button
                  className="cta outline"
                  onClick={() =>
                    act(
                      "Review",
                      "Late payment. Review required. No shipment or stock deduction.",
                    )
                  }
                >
                  Send late success
                </button>
              )}
              {state === "Paid" && (
                <>
                  <button
                    className="cta"
                    onClick={() =>
                      record(
                        who +
                          " · Duplicate event ignored. No second deduction.",
                      )
                    }
                  >
                    Replay success event
                  </button>
                  <button
                    className="cta outline"
                    onClick={() =>
                      act("Refunded", "Order cancelled. Stock restored once.")
                    }
                  >
                    Cancel & refund
                  </button>
                </>
              )}
              {state === "Review" && (
                <button
                  className="cta"
                  onClick={() =>
                    act(
                      "Refunded",
                      "Late charge refunded without a stock change.",
                    )
                  }
                >
                  Resolve & refund
                </button>
              )}
            </aside>
          );
        })}
      </div>
      <section className="feed">
        <h3>Event log</h3>
        <div aria-live="polite">
          {log.length ? (
            log.map((l, i) => (
              <div key={log.length - i} className="entry">
                <small>{String(log.length - i).padStart(2, "0")}</small>
                {l}
              </div>
            ))
          ) : (
            <p>Start with either buyer, then try reserving with the other.</p>
          )}
        </div>
      </section>
    </section>
  );
}
