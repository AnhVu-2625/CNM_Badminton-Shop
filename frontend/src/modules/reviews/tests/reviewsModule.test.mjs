import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import vm from "node:vm";
import { stripTypeScriptTypes } from "node:module";

const moduleDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("M09 Reviews FE wires all 8 endpoints and enforces actor guards", () => {
  const apiSrc = readFileSync(path.join(moduleDir, "services/reviewsApi.ts"), "utf8");
  for (const endpoint of [
    "/reviews/mine",
    "/reviews/eligible",
    "/reviews/images",
    "/reviews",
    "/admin/reviews",
    "/status",
  ]) {
    assert.ok(apiSrc.includes(endpoint), `Missing endpoint ${endpoint}`);
  }
  assert.ok(apiSrc.includes("uploadReviewImage"), "Reviews API must expose real image file upload");

  const routesSrc = readFileSync(path.join(moduleDir, "routes.tsx"), "utf8");
  assert.ok(routesSrc.includes('path: "/my-reviews"'));
  assert.ok(routesSrc.includes('path: "/admin/reviews"'));
  assert.ok(routesSrc.includes('roles={["ADMIN"]}'), "Admin reviews route must be ADMIN-only");

  const mgmtSrc = readFileSync(path.join(moduleDir, "management.tsx"), "utf8");
  assert.ok(mgmtSrc.includes("adminOnly: true"), "Reviews moderation workspace tab must be adminOnly");

  const demoSrc = readFileSync(path.join(moduleDir, "demo/handler.ts"), "utf8");
  assert.ok(demoSrc.includes('m === "get"'), "Reviews demo handler must match lowercase HTTP methods");
  assert.ok(demoSrc.includes('import { demoSession }'), "Demo reviews must use the active actor");
  assert.ok(demoSrc.includes('user_id === user.id'), "Customers must only see or change their own reviews");
  assert.ok(demoSrc.includes('STORAGE_KEY = "badminton-demo-reviews-v1"'), "Demo CRUD changes must persist across page reloads");
  assert.ok(demoSrc.includes('m === "post" && path === "/reviews/images"'), "Demo must support uploading review images");
  assert.ok(demoSrc.includes('m === "post" && path === "/reviews"'), "Demo must support creating eligible reviews");
  assert.ok(demoSrc.includes('m === "put" || m === "patch"'), "Demo must support updating owned reviews");
  assert.ok(demoSrc.includes('m === "delete" && reviewMatch'), "Demo must support owner/admin deletion");
  assert.ok(demoSrc.includes('m === "patch" && statusMatch'), "Demo must persist admin moderation status");

  const myReviewsSrc = readFileSync(path.join(moduleDir, "pages/MyReviewsPage.tsx"), "utf8");
  assert.ok(myReviewsSrc.includes("editImages") && myReviewsSrc.includes("MyReviewImagePicker"), "MyReviewsPage edit form must preserve and upload/edit review images");
  assert.ok(myReviewsSrc.includes("reviewUpdateNotice(updated.status)"), "MyReviewsPage must report the server's actual post-update status");

  const productReviewsSrc = readFileSync(path.join(moduleDir, "components/ProductReviewsSection.tsx"), "utf8");
  assert.ok(productReviewsSrc.includes("reviewUpdateNotice(updated.status)"), "Product reviews must report the server's actual post-update status");
  assert.ok(productReviewsSrc.includes("ReviewImageUploader") && productReviewsSrc.includes("reviews-filter-chip") && productReviewsSrc.includes("reviews-lightbox"), "Product reviews must provide Shopee/Lazada-style filters, real image upload, and lightbox");
  assert.ok(productReviewsSrc.includes("video/mp4,video/webm,video/quicktime"), "Product review picker must accept videos");
  assert.ok(productReviewsSrc.includes("isVideoMedia(img)"), "Public reviews must render uploaded videos");
  assert.ok(productReviewsSrc.includes('controls playsInline'), "Review video lightbox must be playable");

  const shellSrc = readFileSync(path.resolve(moduleDir, "../../shared/layouts/ModernShell.tsx"), "utf8");
  assert.ok(shellSrc.includes('to="/my-reviews"'), "Storefront navigation must expose a direct link to /my-reviews");

  const adminReviewsSrc = readFileSync(path.join(moduleDir, "pages/AdminReviewsPanel.tsx"), "utf8");
  assert.ok(myReviewsSrc.includes("isSupportedReviewMedia(file)"), "Customer review create/edit must accept the agreed media formats");
  assert.ok(myReviewsSrc.includes("isVideoMedia(img)"), "Customer review history must preview uploaded videos");
  assert.ok(adminReviewsSrc.includes("isVideoMedia(img)"), "Admin review moderation must preview uploaded videos");
});

test("shared media helpers distinguish the allowed review/product video formats", () => {
  const mediaSrc = stripTypeScriptTypes(
    readFileSync(path.resolve(moduleDir, "../../shared/media.ts"), "utf8"),
    { mode: "strip" },
  ).replace(/^export\s+/gm, "").concat("\nglobalThis.mediaHelpers = { isVideoMedia, isPreviewableMedia, isVideoFile, isSupportedStoreMedia, isSupportedReviewMedia };");
  const sandbox = vm.createContext({});
  vm.runInContext(mediaSrc, sandbox, { filename: "shared-media.ts" });
  const helpers = sandbox.mediaHelpers;

  assert.equal(helpers.isVideoMedia("/storage/products/clip.mp4"), true);
  assert.equal(helpers.isVideoMedia("https://shop.test/review.webm?download=1"), true);
  assert.equal(helpers.isVideoMedia("data:video/quicktime;base64,AA=="), true);
  assert.equal(helpers.isVideoMedia("/storage/reviews/photo.webp"), false);
  assert.equal(helpers.isPreviewableMedia("data:video/mp4;base64,AA=="), true);
  assert.equal(helpers.isSupportedStoreMedia({ name: "demo.mov", type: "video/quicktime" }), true);
  assert.equal(helpers.isSupportedReviewMedia({ name: "clip.mp4", type: "video/mp4" }), true);
  assert.equal(helpers.isSupportedReviewMedia({ name: "bad.gif", type: "image/gif" }), false);
});

test("M09 demo CRUD persists changes and enforces customer/admin actor boundaries", async () => {
  let activeUser = { id: 4, name: "Nguyễn Minh Anh", avatar: null, roles: ["CUSTOMER"] };
  const products = [
    { id: 1, name: "Yonex Astrox 100ZZ", slug: "yonex-astrox-100zz", thumbnail: null },
    { id: 2, name: "Victor Auraspeed 90K", slug: "victor-auraspeed-90k", thumbnail: null },
  ];
  const values = new Map();
  const localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  };
  let source = stripTypeScriptTypes(
    readFileSync(path.join(moduleDir, "demo/handler.ts"), "utf8"),
    { mode: "strip" },
  );
  source = source
    .replace('import { demoProducts } from "../../catalog/demo/catalog";', "const demoProducts = globalThis.demoProducts;")
    .replace('import { demoSession } from "../../authentication/demo/session";', "const demoSession = globalThis.demoSession;")
    .replace(/export const handler\s*=/, "const handler =")
    .concat("\nglobalThis.demoHandler = handler;");
  const sandbox = vm.createContext({
    demoProducts: products,
    demoSession: () => (activeUser ? { user: activeUser } : null),
    localStorage,
    FormData,
    Blob,
    URL,
    URLSearchParams,
    console,
  });
  vm.runInContext(source, sandbox, { filename: "reviews-demo-handler.ts" });
  const call = (path, method = "get", body = {}, params = new URLSearchParams()) =>
    sandbox.demoHandler({
      path,
      method,
      body,
      params,
      config: {},
      response: (data, status = 200) => ({ data, status }),
      fail: (message, status = 422) => {
        throw Object.assign(new Error(message), { status });
      },
    });

  const eligible = await call("/reviews/eligible");
  assert.equal(eligible.data.data[0].id, 2001);
  const videoUpload = new FormData();
  videoUpload.append("image", new Blob(["fake-video"], { type: "video/webm" }), "review.webm");
  const uploadedVideo = await call("/reviews/images", "post", videoUpload);
  assert.equal(uploadedVideo.data.data.kind, "video", "Demo upload must expose the video kind from the BE contract");
  assert.ok(uploadedVideo.data.data.path, "Demo upload must return a preview path");
  const unchanged = await call("/reviews/1", "patch", {
    rating: 5,
    content: "Vợt đánh đầm tay, giao hàng đúng hẹn và đóng gói cẩn thận.",
    images: [],
  });
  assert.equal(unchanged.data.data.status, "approved", "No-op edit must preserve its moderation status");
  const created = await call("/reviews", "post", {
    order_item_id: eligible.data.data[0].id,
    product_id: eligible.data.data[0].product_id,
    rating: 4,
    content: "Đánh giá demo mới",
    images: [],
  });
  assert.equal(created.status, 201);
  const newId = created.data.data.id;
  assert.equal((await call("/reviews/eligible")).data.data.length, 0);
  assert.equal((await call("/reviews/mine")).data.data.length, 2);
  assert.ok(values.has("badminton-demo-reviews-v1"), "Review state must persist");
  const savedReviews = JSON.parse(values.get("badminton-demo-reviews-v1"));
  savedReviews.find((review) => review.id === newId).status = "pending";
  values.set("badminton-demo-reviews-v1", JSON.stringify(savedReviews));
  const editedByCustomer = await call(`/reviews/${newId}`, "patch", {
    content: "Khách sửa nội dung, vẫn hiện công khai ngay.",
  });
  assert.equal(editedByCustomer.data.data.status, "approved", "Customer edits must promote a legacy pending review without moderation");
  const publicAfterEdit = await call(
    `/products/${editedByCustomer.data.data.product.slug}/reviews`,
  );
  assert.ok(publicAfterEdit.data.data.some((review) => review.id === newId), "Edited customer review must remain public immediately");

  activeUser = { id: 88, name: "Khách khác", avatar: null, roles: ["CUSTOMER"] };
  assert.equal((await call("/reviews/mine")).data.data.length, 0);
  await assert.rejects(
    call(`/reviews/${newId}`, "patch", { content: "Không phải chủ" }),
    (error) => error.status === 403,
  );
  await assert.rejects(
    call(`/reviews/${newId}`, "delete"),
    (error) => error.status === 403,
  );
  await assert.rejects(
    call(`/admin/reviews/${newId}/status`, "patch", { status: "approved" }),
    (error) => error.status === 403,
  );

  activeUser = { id: 2, name: "Nhân viên", avatar: null, roles: ["EMPLOYEE"] };
  await assert.rejects(call("/admin/reviews"), (error) => error.status === 403);
  assert.equal((await call("/reviews/eligible")).data.data.length, 0);

  activeUser = null;
  assert.equal((await call("/products/victor-auraspeed-90k/reviews")).data.total, 1);
  await assert.rejects(call("/reviews/mine"), (error) => error.status === 401);

  activeUser = { id: 1, name: "Admin", avatar: null, roles: ["ADMIN"] };
  assert.equal((await call("/admin/reviews")).data.data.length, 2);
  await call(`/admin/reviews/${newId}/status`, "patch", { status: "hidden" });

  activeUser = { id: 4, name: "Nguyễn Minh Anh", avatar: null, roles: ["CUSTOMER"] };
  const updated = await call(`/reviews/${newId}`, "put", { content: "Đã cập nhật" });
  assert.equal(updated.data.data.status, "hidden", "A customer edit must not override an Admin's explicit hide action");
  await call(`/reviews/${newId}`, "delete");
  assert.equal((await call("/reviews/mine")).data.data.length, 1);
});
