import assert from "node:assert/strict";
import test from "node:test";
import { changesOf, requestCode } from "../services/approvalLogic.ts";

const lookups = { categories: [{ id: 1, name: "Vợt" }, { id: 2, name: "Giày" }], brands: [] };
const old = {
  name: "A", base_price: "100000.00", category_id: 1, brand_id: 3, brand: { id: 3, name: "Yonex" }, status: "active", description: null, specs: { "Độ cứng": "Cứng" },
  variants: [{ id: 8, name: "4U", price: "100000.00", is_active: true }, { id: 9, name: "3U", price: "100000.00", is_active: true }],
};

test("only real changes are listed", () => {
  assert.deepEqual(changesOf(old, { name: "A", base_price: 100000, description: "", brand_id: 3, status: "active", variants: [{ id: 8, name: "4U", price: 100000, is_active: true }, { id: 9, name: "3U", price: 100000 }] }, lookups), []);
  assert.deepEqual(changesOf(old, { base_price: 90000, category_id: 2, specs: { "Độ cứng": "Dẻo" } }, lookups), [
    { label: "Danh mục", before: "Vợt", after: "Giày" },
    { label: "Giá bán", before: "100.000₫", after: "90.000₫" },
    { label: "Độ cứng", before: "Cứng", after: "Dẻo" },
  ]);
});

test("added, changed and removed variants are visible", () => {
  assert.deepEqual(changesOf(old, { variants: [{ id: 8, name: "4U", price: 95000, is_active: false }, { name: "5U", price: 1000, quantity: 4 }] }, lookups), [
    { label: "Phân loại 4U", before: "4U, 100.000₫", after: "4U, 95.000₫, ngừng bán" },
    { label: "Phân loại 5U", before: "", after: "5U, 1.000₫, tồn 4" },
    { label: "Phân loại 3U", before: "3U, 100.000₫", after: "Bỏ" },
  ]);
});

test("a new product lists what was filled in", () => {
  assert.deepEqual(changesOf(null, { name: "B", description: null, category_id: 1 }, lookups).map((c) => c.label), ["Tên", "Danh mục"]);
  assert.equal(requestCode(241), "PD-0241");
});
