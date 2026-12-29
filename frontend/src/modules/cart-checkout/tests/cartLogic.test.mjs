import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addressToForm, canOrder, checkoutPath, chosenSummary, chosenVariants, COURT, couponRefusal, normalizePhone, onlyVariant, parseQuantity, pickSuggestions, paymentWording, savedAddress, serverFieldErrors, shuttleFlight, starterPicks, stringOptions, totals, validateDelivery,
} from "../services/cartLogic.ts";

test("shipping is charged below 1.000.000₫, free from there, and zero for an empty cart", () => {
  assert.equal(totals(0).total, 0);
  assert.equal(totals(999_999).shipping_fee, 30_000);
  assert.equal(totals(1_000_000).shipping_fee, 0);
  assert.equal(totals(560_000).free_shipping_remaining, 440_000);
});
test("only the selected lines are priced, and one that can be fixed blocks ordering", () => {
  const line = (line_total, issue = null, quantity = 1) => ({ line_total, issue, quantity });
  assert.equal(chosenSummary([line(300_000), line(200_000, null, 2)]).total, 530_000);
  assert.equal(chosenSummary([line(300_000), line(200_000, null, 2)]).item_count, 3);
  assert.equal(chosenSummary([]).total, 0);
  assert.equal(chosenSummary([line(300_000, "insufficient_stock")]).has_issues, true);
  assert.deepEqual(["unavailable", "out_of_stock", "insufficient_stock", null].map((issue) => canOrder(line(1, issue))), [false, false, true, true]);
});
test("the checkout address carries the selected lines and the code", () => {
  assert.equal(checkoutPath(), "/checkout");
  assert.equal(checkoutPath([12, 7], "GIO VANG"), "/checkout?items=12-7&coupon=GIO+VANG");
  assert.deepEqual(chosenVariants("12-7"), [12, 7]);
  for (const nonsense of [null, "", "abc", "-", "0"]) assert.equal(chosenVariants(nonsense), undefined);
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
  assert.ok(shuttleFlight(999_999, 1_000_000).x < 160);
  assert.ok(shuttleFlight(1_000_000, 1_000_000).x > 250);
});
const item = (id, kind, brand = "yonex", more = {}) => ({
  id, name: `P${id}`, category: { slug: kind }, brand: { slug: brand }, variants: [{ id: id * 10, inventory: { quantity: 5 } }], ...more,
});
const SHOP = [
  item(1, "vot-cau-long", "yonex", { is_featured: true }), item(2, "giay-cau-long"), item(3, "phu-kien"), item(4, "qua-cau-long", "victor"),
  item(5, "qua-cau-long"), item(6, "balo-tui-vot", "victor"), item(7, "ao-quan-the-thao"),
];
const addOns = (...cart) => pickSuggestions(SHOP, cart).accessories.map(({ product, goesWith }) => [product.id, goesWith]);
test("add-ons depend on what is in the cart, preferring the same brand", () => {
  assert.deepEqual(addOns(SHOP[0]), [[3, "P1"], [5, "P1"]]); // racket: grip, then shuttles of its brand
  assert.deepEqual(addOns(SHOP[1]), [[7, "P2"], [6, "P2"]]); // shoes: clothes, then a bag, never a racket grip
  assert.deepEqual(addOns(item(9, "vot-cau-long", "victor")), [[3, "P9"], [4, "P9"]]);
  assert.deepEqual(addOns(SHOP[0], SHOP[1]), [[3, "P1"], [7, "P2"]]); // one for each
});
test("suggestions skip kinds already in the cart, products in the cart and sold-out ones", () => {
  assert.deepEqual(addOns(SHOP[0], SHOP[2]).map(([id]) => id), [5, 6]);
  assert.ok(!pickSuggestions(SHOP, [SHOP[0]]).others.some((p) => p.id === 1));
  assert.deepEqual(pickSuggestions([item(3, "phu-kien", "yonex", { variants: [{ id: 30, inventory: { quantity: 0 } }] })], [SHOP[0]]), { accessories: [], others: [] });
});
test("the other suggestions cover different kinds of products", () => {
  const { others } = pickSuggestions([1, 2, 3, 4, 5].map((id) => item(id, id < 5 ? "vot-cau-long" : "giay-cau-long")), []);
  assert.deepEqual(others.map((p) => p.id), [1, 5, 2, 3]);
});
test("an empty cart suggests one product of each kind and still fills four cards", () => {
  assert.deepEqual(starterPicks(SHOP).map((p) => p.id), [1, 2, 4, 3]);
  assert.equal(starterPicks([item(1, "vot-cau-long"), item(2, "vot-cau-long")]).length, 2);
});
test("an untouched saved address is reused, an edited one is sent as new", () => {
  const book = [{ id: 8, receiver_name: "An", phone: "0901234567", line1: "1 Lê Lợi", line2: COURT, ward: "Bến Thành", district: null, city: "TP. Hồ Chí Minh" }];
  const { court, ...fields } = addressToForm(book[0]);
  const form = { ...fields, customer_email: "" };
  assert.equal(court, true);
  assert.equal(savedAddress({ ...form, customer_phone: "+84 901 234 567" }, true, book).id, 8);
  assert.equal(savedAddress(form, false, book), undefined);
  assert.equal(savedAddress({ ...form, line1: "2 Lê Lợi" }, true, book), undefined);
});
test("a card adds straight to the cart only when there is nothing to choose", () => {
  assert.equal(onlyVariant({ variants: [{ id: 7 }] }).id, 7);
  assert.equal(onlyVariant({ variants: [{ id: 7 }, { id: 8 }] }), null);
});
test("the confirmation never claims an order is already paid", () => {
  for (const method of ["cod", "bank_transfer", "stripe"]) {
    const { status, total, message } = paymentWording(method);
    assert.doesNotMatch([status, total, message("1đ")].join(" "), /đã thanh toán|thành công/i);
  }
  assert.match(paymentWording("bank_transfer").message("1.000đ"), /1\.000đ/);
});

test("strings for a racket: only strings in stock that need no further choice, its brand first", () => {
  const string = (id, name, brand, more) => item(id, "phu-kien", brand, { name, ...more });
  const products = [
    string(1, "Cước Li-Ning L67", "lining"), string(2, "Cước Yonex BG65", "yonex"), string(3, "Quấn cán Yonex AC102EX", "yonex"),
    string(4, "Cước Yonex BG80", "yonex", { variants: [{ id: 40, inventory: { quantity: 0 } }] }),
    string(5, "Cước Yonex Exbolt", "yonex", { variants: [{ id: 50, inventory: { quantity: 1 } }, { id: 51, inventory: { quantity: 1 } }] }),
  ];
  assert.deepEqual(stringOptions(products, item(9, "vot-cau-long", "yonex")).map((p) => p.id), [2, 1]);
});
