import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { demoProducts } from "../demo/catalog.ts";
import { largePhoto } from "../services/productPhoto.ts";

const products = JSON.parse(readFileSync(new URL("../../../../../backend/app/Modules/Catalog/Database/Data/products.json", import.meta.url), "utf8"));

test("every real product has a photo, a source and unique codes", () => {
  assert.equal(products.length, 174);
  assert.equal(new Set(products.map((p) => p.slug)).size, products.length);
  assert.equal(new Set(products.map((p) => p.sku)).size, products.length);
  for (const product of products) {
    assert.ok(existsSync(new URL(`../../../../public${product.image}`, import.meta.url)), product.image);
    assert.match(product.source, /^https:\/\//);
    assert.ok(product.price > 0 && product.variants.length > 0, product.slug);
    assert.ok(product.list_price === null || product.list_price > product.price, product.slug);
  }
});

test("every demo product has a photo", () => {
  for (const { name, thumbnail } of demoProducts) assert.ok(existsSync(new URL(`../../../../public${thumbnail}`, import.meta.url)), name);
});

test("every catalog and demo photo has a large copy for the detail page", () => {
  for (const photo of [...products.map((p) => p.image), ...demoProducts.map((p) => p.thumbnail)])
    assert.ok(existsSync(new URL(`../../../../public${largePhoto(photo)}`, import.meta.url)), photo);
  assert.equal(largePhoto("https://example.com/a.webp"), null);
  assert.equal(largePhoto(null), null);
});

test("the seeder knows every brand and the first page of the shop is varied", () => {
  const seeder = readFileSync(new URL("../../../../../backend/app/Modules/Catalog/Database/Seeders/RealCatalogSeeder.php", import.meta.url), "utf8");
  for (const { brand } of products) assert.ok(seeder.includes(`'${brand}' => '`), brand);
  assert.ok(new Set(products.slice(0, 12).map((p) => p.brand)).size >= 6);
});
