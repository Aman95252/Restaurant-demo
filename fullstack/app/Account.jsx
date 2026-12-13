import { useEffect, useState } from "react";
import { getSupabase } from "../lib/supabase";
import { money } from "../lib/cart.mjs";
export default function Account({ user, close }) {
  const s = getSupabase(),
    [msg, M] = useState(""),
    [name, N] = useState(""),
    [orders, O] = useState([]),
    [bookings, B] = useState([]),
    [busy, W] = useState(false);
  useEffect(() => {
    if (!user) return;
    let active = true;
    s.from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (active) N(data?.display_name || "");
      });
    async function load() {
      const [a, b] = await Promise.all([
        s
          .from("orders")
          .select("*,order_items(*),payments(status)")
          .order("created_at", { ascending: false }),
        s
          .from("reservations")
          .select("*,restaurant_tables(label)")
          .order("starts_at", { ascending: false }),
      ]);
      if (active) {
        O(a.data || []);
        B(b.data || []);
        if (a.error || b.error) M("Unable to load history");
      }
    }
    load();
    let timer = setInterval(load, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user?.id]);
  async function submit(e) {
    e.preventDefault();
    W(true);
    const f = new FormData(e.target),
      signup = e.nativeEvent.submitter.value === "register",
      credentials = { email: f.get("email"), password: f.get("password") };
    const { error } = user
      ? await s
          .from("profiles")
          .upsert({ id: user.id, display_name: name.trim() })
      : signup
        ? await s.auth.signUp({
            ...credentials,
            options: { emailRedirectTo: location.origin },
          })
        : await s.auth.signInWithPassword(credentials);
    M(
      error?.message ||
        (user
          ? "Profile saved"
          : signup
            ? "Check your inbox for confirmation."
            : "Signed in"),
    );
    W(false);
  }
  return (
    <>
      <h2>{user ? "My account" : "Welcome"}</h2>
      <form onSubmit={submit}>
        {user ? (
          <>
            <p>{user.email}</p>
            <input
              placeholder="Display name"
              aria-label="Display name"
              value={name}
              maxLength={70}
              onChange={(e) => N(e.target.value)}
            />
            <button disabled={busy}>Save profile</button>
            <button
              type="button"
              className="outline"
              onClick={async () => {
                await s.auth.signOut();
                close();
              }}
            >
              Sign out
            </button>
          </>
        ) : (
          <>
            <input placeholder="Email" name="email" type="email" required />
            <input
              name="password"
              placeholder="Password · 8+ characters"
              type="password"
              required
              minLength={8}
            />
            <button disabled={busy}>Sign in</button>
            <button disabled={busy} className="outline" value="register">
              Register
            </button>
          </>
        )}
      </form>
      <p role="status">{msg}</p>
      {user && (
        <>
          <h3>Reservations</h3>
          {!bookings.length && "No bookings yet."}
          {bookings.map((b) => (
            <article key={b.id}>
              {b.restaurant_tables?.label} ·{" "}
              {new Date(b.starts_at).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
              })}{" "}
              IST · {b.status}
              {["confirmed", "pending"].includes(b.status) &&
                Date.parse(b.starts_at) > Date.now() && (
                  <button
                    onClick={async () => {
                      const { data, error } = await s.rpc(
                        "cancel_reservation",
                        { p_id: b.id },
                      );
                      M(
                        error?.message ||
                          (data ? "Cancelled" : "Cannot cancel"),
                      );
                      if (data)
                        B(
                          bookings.map((x) =>
                            x.id === b.id ? { ...b, status: "cancelled" } : x,
                          ),
                        );
                    }}
                  >
                    Cancel booking
                  </button>
                )}
            </article>
          ))}
          <h3>Order history</h3>
          <p>
            {orders
              .filter(
                (o) =>
                  o.status === "completed" &&
                  o.payments.some((p) => p.status === "paid"),
              )
              .reduce((n, o) => n + Math.floor(o.total_paise / 10000), 0)}{" "}
            loyalty points · 1 per ₹100 on completed paid orders
          </p>
          {orders.map((o) => (
            <article key={o.id}>
              {o.id.slice(0, 8)} · {o.fulfillment} · {o.status} ·{" "}
              {money(o.total_paise)}
              <p>
                {o.order_items
                  .map((i) => i.quantity + " × " + i.dish_name)
                  .join(", ")}
              </p>
            </article>
          ))}
        </>
      )}
    </>
  );
}
