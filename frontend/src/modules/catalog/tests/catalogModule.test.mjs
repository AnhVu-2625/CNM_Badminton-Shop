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
  assert.ok(detailSrc.includes('aria-label="Xem đánh giá sản phẩm"'), "ProductDetail must expose an obvious customer-facing reviews link");
  assert.ok(detailSrc.includes('href="#product-reviews"'), "Customer reviews CTA must jump to the public reviews section");
  assert.ok(detailSrc.includes("isVideoMedia(activeImage.path)"), "Product detail gallery must render uploaded videos as playable media");
  assert.ok(detailSrc.includes("formatSpecLabel"), "ProductDetail must render technical specs");
  assert.ok(detailSrc.includes("Sản phẩm liên quan"), "ProductDetail must render related products");
  assert.match(
    detailSrc,
    /onChange=\{\(e\) =>\s*setQty\(\s*Math\.min\(/,
    "Manual quantity entry must clamp to available stock",
  );

  const adminSrc = readFileSync(path.join(moduleDir, "pages/AdminProducts.tsx"), "utf8");
  assert.ok(adminSrc.includes('user?.roles.includes("ADMIN")'), "AdminProducts must gate Admin-only tabs");
  assert.ok(adminSrc.includes("res.status === 202"), "Employee flow must surface 202 approval status");
  assert.ok(adminSrc.includes("uploadProductImage"), "AdminProducts must support real multipart image upload");
  assert.ok(adminSrc.includes("addVariantRow"), "AdminProducts must support multi-variant editing preserving variant ids");
  assert.ok(adminSrc.includes('placeholder="Màu"'), "Variant color must have its own field");
  assert.ok(adminSrc.includes('placeholder="Size"'), "Variant size must have its own field");
  assert.ok(adminSrc.includes('placeholder="Cỡ cán vợt"'), "Variant grip size must have its own field");
  assert.ok(adminSrc.includes("updateVariantRow(idx, { size: e.target.value })"), "Size edits must update the size field, not color");
  assert.ok(adminSrc.includes("updateVariantRow(idx, { grip_size: e.target.value })"), "Grip edits must update the grip_size field");
  assert.ok(adminSrc.includes("color: v.color.trim() || null"), "Blank optional variant fields must clear the stored value");
  assert.ok(adminSrc.includes("grip_size: v.grip_size.trim() || null"), "Blank grip size must clear the stored value");
  assert.ok(adminSrc.includes("video/mp4,video/webm,video/quicktime"), "Admin product media picker must accept the supported video formats");
  assert.ok(adminSrc.includes("file.size > 10 * 1024 * 1024"), "Product uploads must enforce the 10MB backend limit");
  assert.ok(adminSrc.includes("isVideoMedia(img.path)"), "Admin product media list must preview videos and keep them out of the primary-image action");

  const homeSrc = readFileSync(path.join(moduleDir, "pages/Home.tsx"), "utf8");
  assert.ok(homeSrc.includes('params.set("featured", "1")'), "Home must support featured products filter");

  const demoSrc = readFileSync(path.join(moduleDir, "demo/handler.ts"), "utf8");
  assert.ok(demoSrc.includes("/shop-info"), "Catalog demo handler must serve /shop-info");
  assert.ok(demoSrc.includes("^\\/products\\/[^/]+$"), "Catalog demo handler must not intercept /products/:slug/reviews");
});
