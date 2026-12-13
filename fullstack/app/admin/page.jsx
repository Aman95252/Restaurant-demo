"use client";
import { useState } from "react";
import { api } from "../Checkout";
import { money } from "../../lib/cart.mjs";
export default function Admin() {
  const [data, D] = useState(null),
    [msg, M] = useState(""),
    [busy, B] = useState(false);
  async function load(body = {}) {
    B(true);
    M("");
    try {
      D(await api("admin", body));
      M("Updated");
    } catch (e) {
      D(null);
      M(e.message);
    } finally {
      B(false);
    }
  }
  const paid =
    data?.orders.filter((o) => o.payments.some((p) => p.status === "paid")) ||
    [];
  return (
    <section>
      <a href="/">← Ember & Leaf</a>
      <h2>Kitchen dashboard</h2>
      <p>Sign in with a staff account on the homepage first.</p>
      <button disabled={busy} onClick={() => load()}>
        Load dashboard
      </button>
      <p role="status">{msg}</p>
      {data && (
        <>
          <h3>Last {data.orders.length} orders</h3>
          <p>
            {paid.length} paid ·{" "}
            {money(paid.reduce((n, o) => n + o.total_paise, 0))} test revenue
          </p>
          {["delivery", "takeaway", "dine_in"].map((m) => (
            <article key={m}>
              {m} ·{" "}
              {money(
                paid
                  .filter((o) => o.fulfillment === m)
                  .reduce((n, o) => n + o.total_paise, 0),
              )}
            </article>
          ))}
          {paid.map((o) => (
            <article key={o.id}>
              <small>
                {o.id.slice(0, 8)} · {o.fulfillment} · {o.status}
              </small>
              <p>
                {o.details.table} {o.details.address} {o.details.phone}
              </p>
              {o.order_items.map((x) => (
                <p key={x.id}>
                  {x.quantity} × {x.dish_name} · {x.customization.heat}{" "}
                  {x.customization.extra}
                </p>
              ))}
              {o.status === "pending"
                ? "Stock conflict · review manually"
                : o.status !== "completed" && (
                    <button
                      disabled={busy}
                      onClick={() => load({ order: o.id })}
                    >
                      Advance order
                    </button>
                  )}
            </article>
          ))}
          <h2>Menu & inventory</h2>
          <div className="grid">
            {data.items.map((i) => (
              <article key={i.id + "-" + i.available + "-" + i.stock}>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    let f = new FormData(e.target);
                    load({
                      item: {
                        id: i.id,
                        name: f.get("name"),
                        price_paise: Math.round(Number(f.get("price")) * 100),
                        stock:
                          f.get("stock") === "" ? null : Number(f.get("stock")),
                        available: f.has("active"),
                      },
                    });
                  }}
                >
                  <label>
                    Dish
                    <input required name="name" defaultValue={i.name} />
                  </label>
                  <label>
                    Price in ₹
                    <input
                      required
                      name="price"
                      min="1"
                      type="number"
                      step=".01"
                      defaultValue={i.price_paise / 100}
                    />
                  </label>
                  <label>
                    Stock · blank for unlimited
                    <input
                      name="stock"
                      type="number"
                      min="0"
                      defaultValue={i.stock ?? ""}
                    />
                  </label>
                  <label>
                    Available
                    <input
                      type="checkbox"
                      name="active"
                      defaultChecked={i.available}
                    />
                  </label>
                  <button disabled={busy}>Save changes</button>
                </form>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
