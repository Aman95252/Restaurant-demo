import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { price } from "../lib/cart.mjs";
import { valid } from "../lib/signature.mjs";
const items = [{ id: 1, name: "Paneer", price_paise: 29900 }],
  line = { id: 1, qty: 2, heat: "Mild", extra: "Extra cheese" };
test("paise, add-ons and coupon", () =>
  assert.equal(price(items, [line], "EMBER10").total, 68040));
test("client prices ignored", () =>
  assert.equal(price(items, [{ ...line, unit: 1 }]).total, 75600));
test("invalid lines rejected", () => {
  for (const change of [
    { id: 2 },
    { qty: 0 },
    { qty: 2.1 },
    { qty: 21 },
    { extra: "constructor" },
    { heat: "no" },
  ])
    assert.throws(() => price(items, [{ ...line, ...change }]));
});
test("cannot add cheese to vegan dish", () =>
  assert.throws(() => price([{ ...items[0], diet: "Vegan" }], [line])));
test("raw body signature and tampering", () => {
  const sig = createHmac("sha256", "test").update("order|pay").digest("hex");
  assert(valid("order|pay", sig, "test"));
  assert(!valid("order|other", sig, "test"));
  assert(!valid("order|pay", sig, ""));
  assert(!valid("order|pay", "bad", "test"));
});
