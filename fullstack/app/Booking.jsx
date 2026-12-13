import { useEffect, useState } from "react";
import { getSupabase } from "../lib/supabase";
const day = (n) =>
  new Date(Date.now() + n * 86400000 + 19800000).toISOString().slice(0, 10);
export default function Booking({ user, open }) {
  const [date, D] = useState(
      new Date(day(1)).getUTCDay() === 1 ? day(2) : day(1),
    ),
    [time, T] = useState("18:00"),
    [guests, G] = useState(2),
    [tables, A] = useState([]),
    [free, F] = useState([]),
    [chosen, C] = useState(null),
    [msg, M] = useState(""),
    [busy, B] = useState(false),
    [version, V] = useState(0);
  const start = date + "T" + time + ":00+05:30";
  useEffect(() => {
    getSupabase()
      .from("restaurant_tables")
      .select("*")
      .order("id")
      .then(({ data }) => A(data || []));
  }, []);
  useEffect(() => {
    let ok = true;
    F([]);
    C(null);
    if (!user || !date) return;
    async function refresh() {
      const { data, error } = await getSupabase().rpc("available_tables", {
        p_starts_at: start,
        p_guests: guests,
      });
      if (ok) {
        F(data || []);
        if (error) M(error.message);
      }
    }
    refresh();
    const timer = setInterval(refresh, 12000);
    return () => {
      ok = false;
      clearInterval(timer);
    };
  }, [user, start, guests, version]);
  async function book() {
    B(true);
    const { error } = await getSupabase().rpc("book_table", {
      p_table_id: chosen,
      p_starts_at: start,
      p_guests: guests,
    });
    B(false);
    M(
      error
        ? error.code === "23P01"
          ? "Just taken. Choose another table."
          : error.message
        : "Table confirmed. See your account for details.",
    );
    V((v) => v + 1);
  }
  return (
    <section id="reserve">
      <small>Reservations</small>
      <h2>Choose your table</h2>
      <p>
        Tuesday through Sunday · 90 minutes · India time · Book 30 minutes to 30
        days ahead.
      </p>
      <div className="tools">
        <input
          aria-label="Date"
          type="date"
          value={date}
          min={day(0)}
          max={day(30)}
          onChange={(e) => {
            D(e.target.value);
            M("");
          }}
        />
        <select
          aria-label="Arrival"
          value={time}
          onChange={(e) => T(e.target.value)}
        >
          {Array.from({ length: 16 }, (_, i) => (
            <option key={i}>
              {12 + Math.floor(i / 2)}:{i % 2 ? "30" : "00"}
            </option>
          ))}
        </select>
        <select
          aria-label="Guests"
          value={guests}
          onChange={(e) => G(+e.target.value)}
        >
          {Array.from({ length: 8 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1} guests
            </option>
          ))}
        </select>
      </div>
      <div className="floor">
        {tables.map((t) => (
          <button
            key={t.id}
            disabled={!free.some((f) => f.id === t.id)}
            aria-pressed={chosen === t.id}
            onClick={() => C(t.id)}
          >
            {t.label}
            <br />
            {t.capacity} seats
          </button>
        ))}
      </div>
      {user ? (
        <>
          <p>{free.length} available · Refreshes every 12 seconds</p>
          <button
            disabled={busy || !free.some((f) => f.id === chosen)}
            onClick={book}
          >
            Confirm reservation
          </button>
        </>
      ) : (
        <button onClick={open}>Sign in to view availability</button>
      )}
      <p role="status">{msg}</p>
    </section>
  );
}
