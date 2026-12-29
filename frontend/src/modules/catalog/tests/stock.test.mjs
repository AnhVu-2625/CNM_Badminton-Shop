import assert from "node:assert/strict";
import test from "node:test";
import { bySize, isSoldOut, stockLeft } from "../services/stock.ts";

const variant = (quantity, reserved_quantity = 0, is_active = true) => ({ is_active, inventory: { quantity, reserved_quantity } });

test("only stock that is not kept for orders can be bought", () => {
  assert.equal(stockLeft(variant(5, 2)), 3);
  assert.equal(stockLeft(variant(2, 2)), 0);
  assert.equal(stockLeft(variant(5, 0, false)), 0);
  assert.equal(stockLeft({ inventory: null }), 0);
  assert.equal(stockLeft(undefined), 0);
});
test("sizes are listed the way a shop does", () => {
  const sorted = (...names) => names.map((name) => ({ name })).sort(bySize).map((v) => v.name).join();
  assert.equal(sorted("2XL", "3XL", "L", "M", "S", "XL"), "S,M,L,XL,2XL,3XL");
  assert.equal(sorted("42", "36", "9", "40.5"), "9,36,40.5,42");
  assert.equal(sorted("4U G5", "3U G6", "3U G5"), "3U G5,3U G6,4U G5");
});
test("a product is sold out when every size is", () => {
  assert.equal(isSoldOut({ variants: [variant(0), variant(1)] }), false);
  assert.equal(isSoldOut({ variants: [variant(0), variant(3, 3), variant(4, 0, false)] }), true);
  assert.equal(isSoldOut({ variants: [] }), true);
});
