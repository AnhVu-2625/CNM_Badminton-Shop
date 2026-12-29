import assert from "node:assert/strict";
import test from "node:test";
import { pageNumbers, requestQuery, toCsv, withFilters } from "../../../shared/admin/adminLogic.ts";
import { emptyForm, formOf, formProblem, newVariant, payloadOf, slugOf, stockOf, withBasePrice } from "../services/productForm.ts";

const product = {
  id: 5, name: "Vợt A", slug: "vot-a", sku: "VA", category_id: 1, brand_id: null, base_price: "100000.00", status: "active", thumbnail: null, short_description: null, description: "x", is_featured: 1,
  variants: [
    { id: 8, sku: "VA-1", name: "4U", price: "100000.00", compare_at_price: null, is_active: true, color: "Đỏ", size: null, weight_grams: 83, grip_size: "G5", inventory: { quantity: 9, reserved_quantity: 5, min_stock: 5 } },
    { id: 9, sku: "VA-2", name: "3U", price: "120000.00", compare_at_price: "150000.00", is_active: false, color: null, size: null, weight_grams: null, grip_size: null, inventory: { quantity: 30, reserved_quantity: 0, min_stock: 5 } },
  ],
};

test("saving an unchanged product keeps the slug, every variant and its hidden attributes, and never sends stock", () => {
  const sent = payloadOf(formOf(product));
  assert.equal(sent.slug, "vot-a");
  assert.equal(sent.base_price, 100000);
  assert.deepEqual(sent.variants[0], { id: 8, sku: "VA-1", name: "4U", price: 100000, compare_at_price: null, is_active: true, color: "Đỏ", size: null, weight_grams: 83, grip_size: "G5" });
  assert.equal(sent.variants[1].compare_at_price, 150000);
  assert.ok(sent.variants.every((v) => !("quantity" in v)));
});

test("a new price reaches the variants that followed the old one", () => {
  const form = withBasePrice(formOf(product), "90000");
  assert.deepEqual(form.variants.map((v) => v.price), ["90000", "120000"]);
});

test("a new variant gets a SKU and its first stock", () => {
  const form = { ...formOf(product), variants: [{ ...newVariant("5000"), name: "Ống 12 quả", quantity: "7" }] };
  assert.deepEqual(payloadOf(form).variants[0], { sku: "VA-ong-12-qua", name: "Ống 12 quả", price: 5000, compare_at_price: null, is_active: true, quantity: 7 });
  assert.equal(slugOf("Đỏ / Xanh"), "do-xanh");
});

test("the form explains what is missing", () => {
  assert.match(formProblem(emptyForm()), /tên và mã SKU/);
  const form = formOf(product);
  assert.equal(formProblem(form), null);
  form.variants[1].compare_at_price = "120000";
  assert.match(formProblem(form), /niêm yết/);
});

test("available stock leaves out reserved units and stopped variants", () => assert.deepEqual(stockOf(product), { sellable: 4, low: 1 }));

test("admin list helpers", () => {
  assert.deepEqual(pageNumbers(1, 1), [1]);
  assert.deepEqual(pageNumbers(1, 4), [1, 2, 3, 4]);
  assert.deepEqual(pageNumbers(5, 9), [1, null, 4, 5, 6, null, 9]);
  assert.equal(toCsv([["a,b", '"x"', 5, null], ["=1+1", "-2", -3]]), '\uFEFF"a,b","""x""",5,\r\n\'=1+1,\'-2,-3');
  assert.equal(withFilters(new URLSearchParams("q=a&page=3"), { status: "x", q: "" }).toString(), "status=x");
  assert.equal(withFilters(new URLSearchParams("q=a&page=3"), { page: "4" }).toString(), "q=a&page=4");
  assert.equal(requestQuery("", "status=pending&per_page=10"), "status=pending&per_page=10");
  assert.equal(requestQuery("status=all&q=x", "status=pending&per_page=10"), "per_page=10&q=x");
});
