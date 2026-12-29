import assert from "node:assert/strict";
import { test } from "node:test";
import { billTotal, cashSuggestions, parseMoney, quantityOf, refreshBill, setLine } from "../services/counterLogic.ts";

const product = (variant_id, price, available) => ({ variant_id, sku: `S${variant_id}`, name: `P${variant_id}`, variant: null, thumbnail: null, category: null, price, available });
const racket = product(1, 4_200_000, 2), grip = product(2, 50_000, 500);

test("a bill never holds more than the stock or the limit per line", () => {
  let bill = setLine(setLine([], racket, 1), racket, 5);
  assert.equal(quantityOf(bill, 1), 2);
  bill = setLine(bill, grip, 200);
  assert.equal(quantityOf(bill, 2), 99);
  assert.equal(billTotal(bill), 8_400_000 + 99 * 50_000);
  assert.deepEqual(setLine(bill, racket, 0).map((line) => line.product.variant_id), [2]);
  assert.deepEqual(setLine([], product(3, 1, 0), 1), []);
});
test("a refused sale takes over new prices and stock and names what changed", () => {
  const bill = [{ product: racket, quantity: 2 }, { product: grip, quantity: 1 }];
  const { bill: next, changed } = refreshBill(bill, [product(1, 4_200_000, 1), product(2, 60_000, 500)]);
  assert.deepEqual(next.map((line) => line.quantity), [1, 1]);
  assert.equal(billTotal(next), 4_260_000);
  assert.deepEqual(changed, ["P1", "P2"]);
  assert.deepEqual(refreshBill(bill, [product(1, 4_200_000, 0)]).bill.map((line) => line.product.variant_id), [2]);
  assert.deepEqual(refreshBill(bill, [racket, grip]).changed, []);
});
test("cash is read with or without separators and suggested without repeats", () => {
  assert.equal(parseMoney("1.200.000₫"), 1_200_000);
  assert.equal(parseMoney("abc"), 0);
  assert.deepEqual(cashSuggestions(560_000), [560_000, 600_000, 1_000_000]);
  assert.deepEqual(cashSuggestions(500_000), [500_000]);
  assert.deepEqual(cashSuggestions(0), []);
});
