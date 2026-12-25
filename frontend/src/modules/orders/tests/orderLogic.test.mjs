import assert from "node:assert/strict";
import { test } from "node:test";
import { addressText, buyAgainProblem, dateTime, FILTERS, matchesOrder, STATUS_LABELS, statusLabel, toQuery, trackStep } from "../services/orderLogic.ts";

test("an unpaid Stripe order reads as waiting for payment, not for confirmation", () => {
  assert.equal(statusLabel({ status: "pending", awaiting_payment: true }), "Chờ thanh toán");
  assert.equal(statusLabel({ status: "pending", awaiting_payment: false }), "Chờ xác nhận");
});
test("every filter has a Vietnamese label", () => {
  for (const id of FILTERS) assert.ok(STATUS_LABELS[id]);
});
test("cancelled orders leave the delivery track and old 'processing' orders stay on it", () => {
  assert.deepEqual(["pending", "confirmed", "processing", "shipping", "completed", "cancelled"].map(trackStep), [0, 1, 1, 2, 3, -1]);
});
test("addresses skip missing parts", () => {
  assert.equal(addressText({ line1: "12 Lê Lợi", ward: "", city: "Huế" }), "12 Lê Lợi, Huế");
  assert.equal(addressText(null), "");
});
test("times are shown in shop time", () => {
  assert.match(dateTime("2026-12-20T18:30:00Z"), /01:30.*21\/12\/2026/);
});
test("empty filters are left out of the query", () => {
  assert.equal(toQuery({ status: "", q: "a b", page: undefined, from: null }), "q=a+b");
});
test("buying again says what was added and why the rest was not", () => {
  const gone = { name: "Vợt A", reason: "Sản phẩm đã ngừng bán." };
  assert.equal(buyAgainProblem([], 2), null);
  assert.equal(buyAgainProblem([gone], 2), "Đã thêm 1/2 sản phẩm vào giỏ. Vợt A: Sản phẩm đã ngừng bán.");
  assert.equal(buyAgainProblem([gone], 1), "Chưa thêm được sản phẩm nào vào giỏ. Vợt A: Sản phẩm đã ngừng bán.");
});
test("orders are found by code or product name, accents or not", () => {
  const order = { code: "BS-1234", items: [{ product_name: "Vợt Yonex Astrox" }, { product_name: "Ống cầu Đỏ" }] };
  for (const text of ["", "bs-12", "vot yonex", "ỐNG CẦU", "do"]) assert.equal(matchesOrder(order, text), true, text);
  assert.equal(matchesOrder(order, "victor"), false);
});
