import { createClient } from "@supabase/supabase-js";
import { price } from "../../../lib/cart.mjs";
import { valid } from "../../../lib/signature.mjs";
import { randomUUID } from "node:crypto";
const env = process.env;
const json = (body, status = 200) => Response.json(body, { status });
const fail = (error, status = 400) => json({ error }, status);
const key = env.RAZORPAY_KEY_ID,
  secret = env.RAZORPAY_KEY_SECRET;
async function razor(path, body) {
  const response = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization:
        "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error("Gateway unavailable");
  return response.json();
}
async function notify(db, id) {
  const { data: o } = await db
    .from("orders")
    .select("id,status,user_id,details")
    .eq("id", id)
    .single();
  if (!o) return;
  const text =
    "Ember & Leaf test order " +
    id.slice(0, 8) +
    " · " +
    o.status.replaceAll("_", " ");
  async function send(url, token, payload) {
    const r = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) console.warn("Notification failed", r.status);
  }
  if (env.RESEND_API_KEY && env.EMAIL_FROM) {
    const { data } = await db.auth.admin.getUserById(o.user_id);
    if (data.user?.email_confirmed_at)
      await send("https://api.resend.com/emails", env.RESEND_API_KEY, {
        from: env.EMAIL_FROM,
        to: [data.user.email],
        subject: "Your test order",
        text,
      });
  }
  if (
    o.details?.optIn &&
    o.details.phone &&
    env.WHATSAPP_TOKEN &&
    env.WHATSAPP_PHONE_ID &&
    env.WHATSAPP_TEMPLATE &&
    env.META_GRAPH_VERSION
  ) {
    await send(
      "https://graph.facebook.com/" +
        env.META_GRAPH_VERSION +
        "/" +
        env.WHATSAPP_PHONE_ID +
        "/messages",
      env.WHATSAPP_TOKEN,
      {
        messaging_product: "whatsapp",
        to: "91" + o.details.phone,
        type: "template",
        template: {
          name: env.WHATSAPP_TEMPLATE,
          language: { code: "en" },
          components: [{ type: "body", parameters: [{ type: "text", text }] }],
        },
      },
    );
  }
}
async function capture(db, p) {
  if (
    p?.status !== "captured" ||
    p.currency !== "INR" ||
    !p.order_id ||
    !p.id ||
    !Number.isSafeInteger(p.amount)
  )
    return fail("Payment capture pending", 409);
  const { data, error } = await db.rpc("capture_test_payment", {
    p_provider: p.order_id,
    p_payment: p.id,
    p_amount: p.amount,
  });
  if (error) return fail("Payment requires reconciliation", 409);
  if (data) {
    const { data: row } = await db
      .from("payments")
      .select("order_id")
      .eq("provider_order_id", p.order_id)
      .single();
    if (row)
      await notify(db, row.order_id).catch(() =>
        console.warn("Notification unavailable"),
      );
  }
  return json({ ok: true });
}
async function admin(db, b) {
  if (b.item) {
    const { id, name, price_paise, stock, available } = b.item;
    if (
      !Number.isInteger(id) ||
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 100 ||
      !Number.isSafeInteger(price_paise) ||
      price_paise < 100 ||
      typeof available !== "boolean" ||
      (stock !== null && (!Number.isInteger(stock) || stock < 0))
    )
      return fail("Check the item fields");
    const { error } = await db
      .from("menu_items")
      .update({
        name: name.trim(),
        price_paise,
        stock,
        available: available && stock !== 0,
      })
      .eq("id", id)
      .select("id")
      .single();
    if (error) return fail("Menu update failed");
  }
  if (b.order) {
    const { data: o } = await db
      .from("orders")
      .select("id,status,fulfillment,payments(status)")
      .eq("id", b.order)
      .single();
    if (!o || !o.payments.some((p) => p.status === "paid"))
      return fail("Paid order required");
    const next = {
      confirmed: "preparing",
      preparing: "ready",
      ready: o.fulfillment === "delivery" ? "out_for_delivery" : "completed",
      out_for_delivery: "completed",
    }[o.status];
    if (!next) return fail("Cannot advance order");
    const { error } = await db
      .from("orders")
      .update({ status: next })
      .eq("id", o.id)
      .eq("status", o.status)
      .select("id")
      .single();
    if (error) return fail("Reload orders", 409);
    await notify(db, o.id).catch(() =>
      console.warn("Notification unavailable"),
    );
  }
  const [items, orders] = await Promise.all([
    db.from("menu_items").select("*").order("id"),
    db
      .from("orders")
      .select(
        "id,status,details,fulfillment,created_at,total_paise,payments(status),order_items(*)",
      )
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  if (items.error || orders.error) return fail("Cannot load dashboard", 500);
  return json({ items: items.data, orders: orders.data });
}
export async function POST(req, { params }) {
  try {
    const { action } = await params;
    if (!env.SUPABASE_SERVICE_ROLE_KEY)
      return fail("Staff and test orders are not configured yet.", 503);
    const db = createClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const raw = await req.text();
    if (raw.length > 64000) return fail("Request too large", 413);
    if (action === "webhook") {
      if (
        !key?.startsWith("rzp_test_") ||
        !valid(
          raw,
          req.headers.get("x-razorpay-signature"),
          env.RAZORPAY_WEBHOOK_SECRET,
        )
      )
        return fail("Invalid signature", 401);
      const event = JSON.parse(raw);
      if (event.event !== "payment.captured") return json({ ignored: true });
      return await capture(db, event.payload.payment.entity);
    }
    const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
    if (!token) return fail("Sign in required", 401);
    const {
      data: { user },
    } = await db.auth.getUser(token);
    if (!user?.email_confirmed_at) return fail("Confirm your email first", 401);
    const b = JSON.parse(raw);
    if (action === "admin") {
      if (
        !env.ADMIN_USER_IDS?.split(",")
          .map((x) => x.trim())
          .includes(user.id)
      )
        return fail("Staff access required", 403);
      return await admin(db, b);
    }
    if (
      !key?.startsWith("rzp_test_") ||
      !secret ||
      !env.RAZORPAY_WEBHOOK_SECRET
    )
      return fail("Razorpay test keys are missing", 503);
    if (action === "verify") {
      const { data: p } = await db
        .from("payments")
        .select("provider_order_id,amount_paise,orders!inner(user_id)")
        .eq("order_id", b.id)
        .eq("orders.user_id", user.id)
        .single();
      const pid = b.razorpay_payment_id;
      if (
        !p ||
        !/^pay_[a-zA-Z0-9]+$/.test(pid) ||
        p.provider_order_id !== b.razorpay_order_id ||
        !valid(p.provider_order_id + "|" + pid, b.razorpay_signature, secret)
      )
        return fail("Invalid checkout signature", 403);
      const payment = await razor("payments/" + pid);
      if (
        payment.id !== pid ||
        payment.order_id !== p.provider_order_id ||
        payment.amount !== p.amount_paise
      )
        return fail("Payment mismatch", 409);
      return await capture(db, payment);
    }
    if (action !== "checkout") return fail("Unknown action", 404);
    const { mode, lines, code, details = {} } = b;
    if (
      !["delivery", "takeaway", "dine_in"].includes(mode) ||
      !Array.isArray(lines) ||
      !lines.length ||
      lines.length > 40 ||
      !["", "EMBER10"].includes(code)
    )
      return fail("Check your bag and coupon");
    let info = {};
    if (mode === "delivery") {
      if (
        typeof details.address !== "string" ||
        details.address.trim().length < 12 ||
        details.address.length > 240 ||
        !/^[6-9]\d{9}$/.test(details.phone)
      )
        return fail("Invalid delivery details");
      info = {
        address: details.address,
        phone: details.phone,
        optIn: details.optIn === "on",
      };
    }
    if (mode === "dine_in") {
      if (!/^T0[1-8]$/.test(details.table)) return fail("Choose T01 to T08");
      info = { table: details.table };
    }
    const { data: items, error } = await db
      .from("menu_items")
      .select("*,cuisines(name)")
      .eq("available", true);
    if (error) return fail("Menu unavailable", 503);
    let bill;
    try {
      bill = price(items, lines, code);
    } catch {
      return fail("Refresh your bag");
    }
    if (bill.total !== b.total || bill.total < 100 || bill.total > 5000000)
      return fail("Check updated prices or order size");
    for (const item of items)
      if (
        item.stock !== null &&
        lines.filter((l) => l.id === item.id).reduce((a, l) => a + l.qty, 0) >
          item.stock
      )
        return fail("Insufficient stock for " + item.name);
    const receipt = randomUUID(),
      order = await razor("orders", {
        amount: bill.total,
        currency: "INR",
        receipt,
      });
    const saved = await db.rpc("create_test_order", {
      p_id: receipt,
      p_user: user.id,
      p_mode: mode,
      p_details: info,
      p_total: bill.total,
      p_discount: bill.discount,
      p_lines: bill.rows,
      p_provider: order.id,
    });
    if (saved.error)
      return fail("Unable to reserve order. Check stock or retry later.", 409);
    return json({
      key,
      order_id: order.id,
      receipt,
      amount: bill.total,
      currency: "INR",
    });
  } catch {
    return fail("Could not process request", 500);
  }
}
