export const money = (p) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
  }).format(p / 100);
export function extras(item) {
  const c = item.cuisines?.name;
  if (c === "Desserts") return { "Berry compote": 5900 };
  if (c === "Beverages") return {};
  return {
    "Roasted vegetables": 4900,
    ...(item.diet === "Vegan" ? {} : { "Extra cheese": 7900 }),
  };
}
export function price(items, lines, code = "") {
  if (!Array.isArray(lines) || lines.length > 40)
    throw Error("Limit of 40 lines");
  const rows = lines.map(({ id, qty, extra, heat }) => {
    const item = items.find((i) => i.id === id);
    if (
      !item ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > 20 ||
      !["Regular", "Mild", "Hot"].includes(heat) ||
      typeof extra !== "string" ||
      (extra && !Object.hasOwn(extras(item), extra))
    )
      throw Error("Invalid or unavailable dish");
    return {
      id,
      qty,
      extra,
      heat,
      name: item.name,
      unit: item.price_paise + (extras(item)[extra] || 0),
    };
  });
  const subtotal = rows.reduce((s, r) => s + r.unit * r.qty, 0);
  const discount = code === "EMBER10" ? Math.round(subtotal / 10) : 0;
  return { rows, subtotal, discount, total: subtotal - discount };
}
