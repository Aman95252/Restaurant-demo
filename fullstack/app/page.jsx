"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowDown,
  ShoppingBag,
  Heart,
  UserRound,
  Flame,
  Menu,
  X,
  Plus,
  Leaf,
} from "lucide-react";
import { getSupabase } from "../lib/supabase";
import { price, money, extras } from "../lib/cart.mjs";
import Booking from "./Booking";
import Account from "./Account";
import Pizza from "./Pizza";
import Checkout from "./Checkout";
export default function Home() {
  const [items, I] = useState([]),
    [status, S] = useState("Loading menu…"),
    [user, U] = useState(null),
    [query, Q] = useState(""),
    [diet, D] = useState(""),
    [category, K] = useState(""),
    [saved, H] = useState([]),
    [only, F] = useState(false),
    [cart, C] = useState([]),
    [code, P] = useState(""),
    [panel, A] = useState(""),
    [dish, J] = useState(null),
    [extra, E] = useState(""),
    [heat, T] = useState("Regular"),
    [nav, N] = useState(false);
  const dlg = useRef(),
    hero = useRef();
  useEffect(() => {
    const s = getSupabase();
    s.from("menu_items")
      .select("*,cuisines(name)")
      .order("id")
      .then(({ data, error }) => {
        S(error ? "Menu unavailable. Please reload." : "");
        I(data || []);
        if (data)
          try {
            let c = JSON.parse(localStorage.getItem("cart") || "[]");
            price(data, c);
            C(c);
          } catch {
            S("Your previous bag expired.");
          }
      });
    try {
      let h = JSON.parse(localStorage.getItem("saved"));
      if (Array.isArray(h)) H(h);
    } catch {}
    const {
      data: { subscription },
    } = s.auth.onAuthStateChange((event, session) => U(session?.user || null));
    function scroll() {
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        hero.current.style.transform =
          "translateY(" + Math.min(scrollY * 0.22, 200) + "px)";
    }
    window.addEventListener("scroll", scroll);
    return () => {
      subscription.unsubscribe();
      window.removeEventListener("scroll", scroll);
    };
  }, []);
  function show(p) {
    N(false);
    A(p);
    dlg.current.showModal();
    dlg.current.scrollTop = 0;
  }
  function close() {
    dlg.current.close();
    A("");
  }
  function save(key, value, set) {
    set(value);
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }
  function bag(c) {
    save("cart", c, C);
  }
  function change(i, n) {
    bag(
      cart
        .map((x, j) => (j === i ? { ...x, qty: x.qty + n } : x))
        .filter((x) => x.qty),
    );
  }
  const visible = items.filter(
    (x) =>
      (!category || x.cuisines.name === category) &&
      (!diet || x.diet === diet) &&
      (!only || saved.includes(x.id)) &&
      (x.name + " " + x.description + " " + x.cuisines.name)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const bill = price(items, cart, code),
    count = cart.reduce((s, x) => s + x.qty, 0);
  return (
    <main>
      <header>
        <a className="brand" href="#">
          <span>
            <Flame />
            <Leaf />
          </span>
          Ember & Leaf
        </a>
        <nav className={nav ? "open" : ""} onClick={() => N(false)}>
          <a href="#menu">Menu</a>
          <a href="#reserve">Reservations</a>
          <a href="#house">Our kitchen</a>
          <a href="#contact">Contact</a>
        </nav>
        <div className="icons">
          <button aria-label="Account" onClick={() => show("account")}>
            <UserRound />
          </button>
          <button aria-label={"Bag " + count} onClick={() => show("bag")}>
            <ShoppingBag /> {count}
          </button>
          <button
            className="mobile"
            aria-label="Navigation"
            onClick={() => N(!nav)}
          >
            {nav ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <div className="hero">
        <img
          ref={hero}
          src="/tikka.webp"
          alt="Charred paneer tikka with mint chutney"
        />
        <div className="intro">
          <small>Global kitchen · India</small>
          <h1>
            Ember <i>&</i> Leaf
          </h1>
          <p>
            Paneer over glowing coals. Basil torn by hand.
            <br />
            Discover seven cuisines at one table.
          </p>
          <div className="tools">
            <a className="cta" href="#menu">
              Explore menu <ArrowUpRight />
            </a>
            <a className="outline" href="#reserve">
              Reserve a table
            </a>
          </div>
        </div>
        <div className="caption">
          <a href="#menu">
            <ArrowDown /> Scroll to explore
          </a>
          <span>01　/　Paneer tikka</span>
        </div>
      </div>
      <section id="menu">
        <small>From the kitchen</small>
        <h2>The menu</h2>
        <div className="tools">
          <input
            type="search"
            placeholder="Search dishes or ingredients"
            aria-label="Search"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
          <select
            aria-label="Diet"
            value={diet}
            onChange={(e) => D(e.target.value)}
          >
            <option value="">All diets</option>
            {["Vegan", "Vegetarian", "Non-vegetarian"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button
            className="outline"
            aria-pressed={only}
            onClick={() => F(!only)}
          >
            <Heart /> Saved
          </button>
        </div>
        <div className="tabs">
          {["", ...new Set(items.map((i) => i.cuisines.name))].map((c) => (
            <button key={c} aria-pressed={category === c} onClick={() => K(c)}>
              {c || "All dishes"}
            </button>
          ))}
        </div>
        <p role="status">{status || visible.length + " dishes"}</p>
        <div className="grid">
          {visible.map((x) => (
            <article key={x.id}>
              <div className="row">
                <small>
                  {x.cuisines.name} · {x.diet}
                </small>
                <button
                  className="plain"
                  aria-label={"Save " + x.name}
                  aria-pressed={saved.includes(x.id)}
                  onClick={() =>
                    save(
                      "saved",
                      saved.includes(x.id)
                        ? saved.filter((id) => id !== x.id)
                        : [...saved, x.id],
                      H,
                    )
                  }
                >
                  <Heart />
                </button>
              </div>
              <h3>{x.name}</h3>
              <p>{x.description}</p>
              <div className="row">
                {money(x.price_paise)}
                <button
                  className="outline"
                  disabled={cart.length >= 40}
                  onClick={() => {
                    J(x);
                    E("");
                    T("Regular");
                    show("custom");
                  }}
                >
                  Customise <Plus />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
      <Booking user={user} open={() => show("account")} />
      <section id="house">
        <small>Our kitchen</small>
        <h2>At the chef’s table</h2>
        <div className="grid">
          {[
            [
              "Aarav Mehta",
              "Fire & spice",
              "Smoked paneer, mustard prawns and slow-cooked dal.",
            ],
            [
              "Mira Rao",
              "Pastry",
              "Pistachio kulfi, lemon tart and seasonal fruit sorbet.",
            ],
            [
              "Sunday supper",
              "Events",
              "A shared tasting of the grill menu, Sundays at 6 pm.",
            ],
          ].map(([a, b, c]) => (
            <article key={a}>
              <small>{b}</small>
              <h3>{a}</h3>
              <p>{c}</p>
            </article>
          ))}
        </div>
        <p>Sample chef profiles and event programme.</p>
        <h2>Gallery</h2>
        <div className="grid photos">
          {[
            "/tikka.webp",
            ...["1517248135467-4c7edcad34c4", "1574071318508-1cdbab80d002"].map(
              (id) =>
                "https://images.unsplash.com/photo-" +
                id +
                "?w=800&fit=crop&q=80",
            ),
          ].map((src, i) => (
            <img
              key={src}
              loading="lazy"
              alt={["Paneer tikka", "Dining room", "Pizza"][i]}
              src={src}
            />
          ))}
        </div>
      </section>
      <section id="contact">
        <small>Contact</small>
        <h2>Ember & Leaf</h2>
        <p>Tuesday – Sunday · Noon to 9 pm IST</p>
        {process.env.NEXT_PUBLIC_CONTACT_EMAIL ? (
          <a
            className="cta"
            href={"mailto:" + process.env.NEXT_PUBLIC_CONTACT_EMAIL}
          >
            Email the team
          </a>
        ) : (
          <p>
            Portfolio preview · No physical venue or real food service. Bookings
            are saved for testing. Payments are in test mode only.
          </p>
        )}
        <a href="/admin">Staff sign in</a>
      </section>
      <dialog ref={dlg} onCancel={() => A("")}>
        <button className="plain close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {panel === "account" && (
          <Account key={user?.id} user={user} close={close} />
        )}
        {panel === "custom" && (
          <>
            <small>{dish.cuisines.name}</small>
            <h2>{dish.name}</h2>
            <p>{dish.description}</p>
            {/pizza/i.test(dish.name) && !dish.name.startsWith("Marinara") && (
              <Pizza
                extra={extra}
                mushrooms={dish.name.startsWith("Mushroom")}
              />
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                bag([...cart, { id: dish.id, qty: 1, heat, extra }]);
                show("bag");
              }}
            >
              {!["Desserts", "Beverages"].includes(dish.cuisines.name) && (
                <label>
                  Spice
                  <select value={heat} onChange={(e) => T(e.target.value)}>
                    <option>Regular</option>
                    <option>Mild</option>
                    <option>Hot</option>
                  </select>
                </label>
              )}
              {Object.keys(extras(dish)).length > 0 && (
                <label>
                  Add an ingredient
                  <select value={extra} onChange={(e) => E(e.target.value)}>
                    <option value="">No extras</option>
                    {Object.entries(extras(dish)).map(([k, p]) => (
                      <option key={k} value={k}>
                        {k} + {money(p)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button>
                Add to bag ·{" "}
                {money(dish.price_paise + (extras(dish)[extra] || 0))}
              </button>
            </form>
          </>
        )}
        {panel === "bag" && (
          <>
            <h2>Your bag</h2>
            {!count ? (
              "Your bag is empty."
            ) : (
              <>
                {bill.rows.map((x, i) => (
                  <article key={i}>
                    <strong>{x.name}</strong>
                    <p>{[x.heat, x.extra].filter(Boolean).join(" · ")}</p>
                    <div className="row">
                      {money(x.qty * x.unit)}
                      <div>
                        <button
                          aria-label="Decrease"
                          onClick={() => change(i, -1)}
                        >
                          −
                        </button>{" "}
                        {x.qty}{" "}
                        <button
                          aria-label="Increase"
                          disabled={x.qty >= 20}
                          onClick={() => change(i, 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
                <input
                  placeholder="Coupon · EMBER10"
                  aria-label="Coupon"
                  value={code}
                  onChange={(e) => P(e.target.value.toUpperCase().trim())}
                />
                <p>
                  {code &&
                    (bill.discount
                      ? "Saved " + money(bill.discount)
                      : "Invalid coupon")}
                </p>
                <h3>Total {money(bill.total)}</h3>
                <Checkout
                  user={user}
                  login={() => show("account")}
                  lines={cart}
                  code={code}
                  total={bill.total}
                  done={() => {
                    bag([]);
                    show("account");
                  }}
                />
              </>
            )}
          </>
        )}
      </dialog>
    </main>
  );
}
