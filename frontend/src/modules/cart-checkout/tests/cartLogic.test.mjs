import assert from "node:assert/strict";
import { test } from "node:test";
import {
  couponRefusal, normalizePhone, parseQuantity, serverFieldErrors, shuttleFlight, totals, validateDelivery,
} from "../services/cartLogic.ts";

test("shipping is charged below 1.000.000₫, free from there, and zero for an empty cart", () => {
  assert.equal(totals(0).total, 0);
  assert.equal(totals(999_999).shipping_fee, 30_000);
  assert.equal(totals(1_000_000).shipping_fee, 0);
  assert.equal(totals(560_000).free_shipping_remaining, 440_000);
});
test("a discount never makes the total negative", () => {
  assert.equal(totals(20_000, 50_000).total, 30_000);
});
test("typed quantities are clamped to stock and nonsense is rejected", () => {
  assert.equal(parseQuantity("0", 5), 1);
  assert.equal(parseQuantity("12", 5), 5);
  assert.equal(parseQuantity("500", 400), 99);
  for (const bad of ["", "-2", "1.5", "abc"]) assert.equal(parseQuantity(bad, 5), null);
});
test("CART-029..034, 040: the quantity box turns 0 into 1 and refuses symbols, blanks and decimals", () => {
  assert.equal(parseQuantity(" 3 ", 5), 3);
  assert.equal(parseQuantity("0", 5), 1);
  for (const bad of ["   ", "#$%", "1e3", "3,5", "+2", "١٢", "<b>2</b>"]) assert.equal(parseQuantity(bad, 5), null, bad);
  assert.equal(parseQuantity("2", 0), 1); // even with no stock left the box never shows 0
});
test("phone numbers are normalised the way the server does it", () => {
  assert.equal(normalizePhone("+84 901.234-567"), "0901234567");
});
const form = { customer_name: "A", customer_phone: "0901234567", customer_email: "", line1: "1", ward: "", city: "Huế" };
test("delivery form reports each missing field", () => {
  assert.deepEqual(validateDelivery(form, false), {});
  const blank = { ...form, customer_name: " ", customer_phone: "123", line1: "", city: "", customer_email: "x" };
  assert.deepEqual(Object.keys(validateDelivery(blank, false)).sort(), ["city", "customer_email", "customer_name", "customer_phone", "line1"]);
  assert.deepEqual(Object.keys(validateDelivery(blank, true)), ["customer_email"]);
});
test("nested Laravel errors land on the matching field", () => {
  assert.deepEqual(serverFieldErrors({ "shipping_address.line1": ["Thiếu"], customer_phone: ["Sai"] }), { line1: "Thiếu", customer_phone: "Sai" });
  assert.deepEqual(serverFieldErrors(undefined), {});
});
test("a coupon works once per account, and new-customer codes only before the first order", () => {
  assert.equal(couponRefusal("A", true, []), null);
  assert.match(couponRefusal("A", false, [{ coupon: "A", status: "pending" }]), /đã dùng mã này/);
  assert.equal(couponRefusal("A", true, [{ coupon: "A", status: "cancelled" }]), null);
  assert.match(couponRefusal("A", true, [{ status: "completed" }]), /khách mới/);
  assert.equal(couponRefusal("A", false, [{ coupon: "B", status: "completed" }]), null);
});
test("the shuttle crosses the net only when shipping is free", () => {
  assert.ok(shuttleFlight(999_999, 1_000_000).x < 236);
  assert.ok(shuttleFlight(1_000_000, 1_000_000).x > 250);
});
