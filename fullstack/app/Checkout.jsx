import { useState } from "react";
import { getSupabase } from "../lib/supabase";
export async function api(path, body) {
  const token = (await getSupabase().auth.getSession()).data.session
    ?.access_token;
  const r = await fetch("/api/" + path, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Request failed");
  return data;
}
export default function Checkout({ user, lines, total, code, login, done }) {
  const [mode, M] = useState("takeaway"),
    [busy, B] = useState(false),
    [message, S] = useState("");
  async function pay(e) {
    e.preventDefault();
    B(true);
    S("");
    const details = Object.fromEntries(new FormData(e.target));
    try {
      const order = await api("checkout", {
        lines,
        total,
        code,
        mode,
        details,
      });
      if (!window.Razorpay)
        await new Promise((ok, no) => {
          const s = document.createElement("script");
          s.src = "https://checkout.razorpay.com/v1/checkout.js";
          s.onload = ok;
          s.onerror = () => no(Error("Checkout unavailable"));
          document.head.append(s);
        });
      new window.Razorpay({
        ...order,
        name: "Ember & Leaf · Test",
        modal: { ondismiss: () => B(false) },
        handler: async (result) => {
          try {
            await api("verify", { ...result, id: order.receipt });
            done();
          } catch (e) {
            S(e.message + " Check order history before retrying.");
          } finally {
            B(false);
          }
        },
      }).open();
    } catch (e) {
      S(e.message);
      B(false);
    }
  }
  return (
    <form onSubmit={pay}>
      <select
        aria-label="Order type"
        value={mode}
        onChange={(e) => M(e.target.value)}
      >
        <option value="takeaway">Takeaway</option>
        <option value="delivery">Delivery</option>
        <option value="dine_in">Dine in</option>
      </select>
      {mode === "delivery" && (
        <>
          <input
            required
            name="address"
            placeholder="Address, city and PIN"
            minLength={12}
            maxLength={240}
          />
          <input
            required
            name="phone"
            placeholder="Mobile number"
            pattern="[6-9][0-9]{9}"
          />
          <label>
            <input type="checkbox" name="optIn" /> Send order updates on
            WhatsApp
          </label>
        </>
      )}
      {mode === "dine_in" && (
        <input required name="table" placeholder="Table label, e.g. T01" />
      )}
      <p>Test checkout only. No meals will be fulfilled.</p>
      {user ? (
        <button disabled={busy}>Pay with Razorpay · Test</button>
      ) : (
        <button type="button" onClick={login}>
          Sign in to order
        </button>
      )}
      <p role="status">{message}</p>
    </form>
  );
}
