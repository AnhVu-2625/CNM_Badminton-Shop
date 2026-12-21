import assert from "node:assert/strict";
import { test } from "node:test";
import { addressText, dateTime, FILTERS, STATUS_LABELS, statusLabel, toQuery, trackStep } from "../services/orderLogic.ts";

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
