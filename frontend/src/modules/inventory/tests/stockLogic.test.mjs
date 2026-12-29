import assert from "node:assert/strict";
import test from "node:test";
import { receiptProblem, signed, stockState } from "../services/stockLogic.ts";

const item = (quantity, reserved_quantity = 0, status = "active", is_active = true) => ({ quantity, reserved_quantity, min_stock: 5, variant: { is_active, product: { status } } });

test("the state follows what can still be sold", () => {
  assert.equal(stockState(item(6)).label, "Đủ tồn");
  assert.equal(stockState(item(6, 1)).label, "Dưới ngưỡng");
  assert.equal(stockState(item(6, 6)).label, "Hết hàng");
  assert.equal(stockState(item(0, 0, "out_of_stock")).low, true);
  assert.equal(stockState(item(0, 0, "inactive")).low, false);
  assert.equal(stockState(item(0, 0, "active", false)).label, "Ngừng bán");
});

test("a receipt needs a sensible quantity on every line", () => {
  const line = (quantity) => ({ variant_id: 1, name: "Vợt", detail: "", quantity });
  assert.match(receiptProblem([]), /ít nhất/);
  assert.equal(receiptProblem([line("10000")]), null);
  for (const wrong of ["", "0", "10001"]) assert.match(receiptProblem([line("1"), line(wrong)]), /từ 1 đến/);
  assert.deepEqual([signed(5), signed(-5), signed(0)], ["+5", "−5", "0"]);
});
