import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const moduleDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("M02 Catalog FE wires public filters, product detail gallery/specs/reviews, and admin CRUD endpoints", () => {
  const apiSrc = readFileSync(path.join(moduleDir, "services/catalogApi.ts"), "utf8");
  for (const endpoint of [
    "/categories",
    "/brands",
    "/shop-info",
    "/products/",
    "/admin/products",
    "/admin/categories",
    "/admin/brands",
  ]) {
    assert.ok(apiSrc.includes(endpoint), `Missing endpoint ${endpoint}`);
  }

  const detailSrc = readFileSync(path.join(moduleDir, "pages/ProductDetail.tsx"), "utf8");
  assert.ok(detailSrc.includes("ProductReviewsSection"), "ProductDetail must embed M09 reviews");
  assert.ok(detailSrc.includes("formatSpecLabel"), "ProductDetail must render technical specs");
  assert.ok(detailSrc.includes("Sản phẩm liên quan"), "ProductDetail must render related products");

  const adminSrc = readFileSync(path.join(moduleDir, "pages/AdminProducts.tsx"), "utf8");
  assert.ok(adminSrc.includes('user?.roles.includes("ADMIN")'), "AdminProducts must gate Admin-only tabs");
  assert.ok(adminSrc.includes("res.status === 202"), "Employee flow must surface 202 approval status");
});
