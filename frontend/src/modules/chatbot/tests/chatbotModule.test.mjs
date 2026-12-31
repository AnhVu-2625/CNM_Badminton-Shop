import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import vm from "node:vm";
import { stripTypeScriptTypes } from "node:module";

const moduleDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("M12 Chatbot FE isolates session history per user, keeps keys off FE, and handles 429/retry", () => {
  const apiSrc = readFileSync(path.join(moduleDir, "services/chatbotApi.ts"), "utf8");
  assert.ok(apiSrc.includes('"/chatbot/message"'));
  assert.ok(apiSrc.includes("badminton_chatbot_history_v2:"), "Chat history must use the role-aware v2 storage key");
  assert.ok(apiSrc.includes("localStorage.getItem"), "Chat history should persist across browser sessions");
  assert.ok(apiSrc.includes("status === 429"), "Must handle rate limit 429 cleanly");
  assert.ok(!/CHATBOT_API_KEY|VITE_.*KEY/i.test(apiSrc), "API keys must stay server-side only");

  const widgetSrc = readFileSync(path.join(moduleDir, "components/ChatWidget.tsx"), "utf8");
  assert.ok(widgetSrc.includes("Thử lại"), "Must expose retry action on failure");
  assert.ok(
    widgetSrc.includes("m.error && m.retryText !== undefined"),
    "Attachment-only failures have an empty retryText but must still expose retry",
  );
  assert.ok(widgetSrc.includes("chat-product-card"), "Must render real product links");
  assert.ok(widgetSrc.includes("chat-order-card"), "Must render authenticated user's own orders");
  assert.ok(
    widgetSrc.includes('key={`${roleKey}:${userId ?? "guest"}`}'),
    "Changing actor role or user must remount the chat session",
  );
  assert.ok(widgetSrc.includes("accept={CHAT_ATTACHMENT_ACCEPT}"));
  assert.ok(apiSrc.includes("image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"));
  assert.ok(widgetSrc.includes("chat-attachment-list"), "Uploaded attachments must render in the message bubble");
  assert.ok(widgetSrc.includes("pendingAttachments.length >= 3"), "Chat should cap each message at three attachments");
  assert.ok(apiSrc.includes('form.append("attachments[]", file, file.name)'), "Attachments should use the agreed multipart API contract");

  const demoSrc = readFileSync(path.join(moduleDir, "demo/handler.ts"), "utf8");
  assert.ok(demoSrc.includes('method.toLowerCase() !== "post"'), "Chatbot demo handler must reject non-POST methods");
  assert.ok(demoSrc.includes("from \"../../catalog/demo/catalog\""), "Demo chatbot must use the catalog data instead of a canned reply");
  assert.ok(demoSrc.includes("Vợt Yonex dưới 4,5 triệu"), "Fallback example should match available demo products");
});

test("M12 chat attachments validate type/size, use multipart only when present, and isolate history by role", async () => {
  const apiSrc = stripTypeScriptTypes(
    readFileSync(path.join(moduleDir, "services/chatbotApi.ts"), "utf8"),
    { mode: "strip" },
  )
    .replace('import { api } from "../../../services/api";', "const api = globalThis.api;")
    .replace(/^export\s+/gm, "")
    .concat(`\nglobalThis.chatApiFns = { chatbotStorageKey, saveChatHistory, loadChatHistory, clearChatHistory, chatAttachmentKind, validateChatAttachment, sendChatbotMessage };`);

  const stored = new Map();
  let lastRequest;
  const sandbox = vm.createContext({
    api: {
      post: async (path, payload) => {
        lastRequest = { path, payload };
        return { data: { data: { reply: "Đã nhận tệp", mode: "ai", products: [], orders: [], attachments: [] } } };
      },
    },
    FormData,
    Blob,
    localStorage: {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
      removeItem: (key) => stored.delete(key),
    },
  });
  vm.runInContext(apiSrc, sandbox, { filename: "chatbotApi.ts" });
  const api = sandbox.chatApiFns;

  assert.equal(api.chatAttachmentKind({ name: "racket.jpg", type: "image/jpeg" }), "image");
  assert.equal(api.chatAttachmentKind({ name: "clip.mp4", type: "video/mp4" }), "video");
  assert.equal(api.chatAttachmentKind({ name: "receipt.pdf", type: "application/pdf" }), "file");
  assert.equal(api.chatAttachmentKind({ name: "vector.svg", type: "image/svg+xml" }), null);
  assert.equal(api.chatAttachmentKind({ name: "movie.mkv", type: "video/x-matroska" }), null);
  assert.equal(api.validateChatAttachment({ name: "bad.exe", type: "application/octet-stream", size: 100 }), "Chỉ nhận ảnh (JPG, PNG, WebP, GIF), video (MP4, WebM, MOV) hoặc PDF, TXT, DOC, DOCX.");
  assert.equal(api.validateChatAttachment({ name: "vector.svg", type: "image/svg+xml", size: 100 }), "Chỉ nhận ảnh (JPG, PNG, WebP, GIF), video (MP4, WebM, MOV) hoặc PDF, TXT, DOC, DOCX.");
  assert.equal(api.validateChatAttachment({ name: "large.jpg", type: "image/jpeg", size: 10 * 1024 * 1024 + 1 }), "Mỗi tệp đính kèm tối đa 10 MB.");
  assert.notEqual(api.chatbotStorageKey(7, "customer"), api.chatbotStorageKey(7, "admin"));
  assert.notEqual(api.chatbotStorageKey(7, "customer"), api.chatbotStorageKey(8, "customer"));

  const image = new Blob(["image"], { type: "image/jpeg" });
  Object.defineProperty(image, "name", { value: "racket.jpg" });
  await api.sendChatbotMessage("Nhìn giúp vợt này", [], [image]);
  assert.equal(lastRequest.path, "/chatbot/message");
  assert.ok(lastRequest.payload instanceof FormData);
  assert.equal(lastRequest.payload.get("message"), "Nhìn giúp vợt này");
  assert.equal(lastRequest.payload.get("history"), "[]");
  assert.equal(lastRequest.payload.get("attachments[]").name, "racket.jpg");

  await api.sendChatbotMessage("", [], [image]);
  assert.equal(lastRequest.payload.get("message"), null, "An attachment can be sent without a text prompt");

  await api.sendChatbotMessage("Chào shop", []);
  assert.equal(lastRequest.payload.message, "Chào shop", "Text-only requests must preserve the existing JSON contract");
  assert.equal(lastRequest.payload instanceof FormData, false);

  api.saveChatHistory(7, "customer", [{
    id: "u1", from: "user", text: "x", createdAt: "now",
    attachments: [{ name: "photo.jpg", mime: "image/jpeg", size: 5, kind: "image", url: "blob:temporary-preview" }],
  }]);
  const saved = JSON.parse(stored.get(api.chatbotStorageKey(7, "customer")));
  assert.equal(saved[0].attachments[0].url, undefined, "Temporary blob URLs must not be persisted in localStorage");
  assert.equal(api.loadChatHistory(7, "customer")[0].attachments[0].name, "photo.jpg");
});

test("M12 demo chatbot answers from catalog and never fabricates a guest's orders", async () => {
  const products = [
    {
      id: 1,
      name: "Victor Auraspeed 90K",
      slug: "victor-auraspeed-90k",
      base_price: 3990000,
      brand: { name: "Victor" },
      category: { name: "Vợt cầu lông" },
      status: "active",
      short_description: "Vợt tốc độ, phản tạt nhanh.",
      specs: { flex: "Trung bình cứng" },
      variants: [
        { inventory: { quantity: 20 } },
        { inventory: { quantity: 3 } },
        { is_active: false, inventory: { quantity: 50 } },
      ],
    },
    {
      id: 2,
      name: "Li-Ning Axforce 80",
      slug: "lining-axforce-80",
      base_price: 3590000,
      brand: { name: "Li-Ning" },
      category: { name: "Vợt cầu lông" },
      status: "active",
      short_description: "Vợt toàn diện thiên công, trợ lực dễ làm quen.",
      specs: { playing_style: "Dễ làm quen" },
      variants: [{ inventory: { quantity: 24 } }],
    },
    {
      id: 3,
      name: "Yonex SHB 65Z3",
      slug: "yonex-shb-65z3",
      base_price: 3290000,
      brand: { name: "Yonex" },
      category: { name: "Giày cầu lông" },
      status: "active",
      short_description: "Giày cầu lông ổn định.",
      specs: {},
      variants: [{ inventory: { quantity: 0 } }],
    },
    {
      id: 4,
      name: "Yonex Arcsaber 11 Pro",
      slug: "yonex-arcsaber-11-pro",
      base_price: 4290000,
      brand: { name: "Yonex" },
      category: { name: "Vợt cầu lông" },
      status: "active",
      short_description: "Vợt điều cầu chính xác.",
      specs: { playing_style: "Công thủ toàn diện" },
      variants: [{ inventory: { quantity: 10 } }],
    },
  ];
  let source = stripTypeScriptTypes(
    readFileSync(path.join(moduleDir, "demo/handler.ts"), "utf8"),
    { mode: "strip" },
  );
  source = source
    .replace('import { catalog } from "../../catalog/demo/catalog";', "const catalog = globalThis.catalog;")
    .replace(/export const handler\s*=/, "const handler =")
    .concat("\nglobalThis.demoHandler = handler;");
  const sandbox = vm.createContext({ catalog: () => products, FormData, File });
  vm.runInContext(source, sandbox, { filename: "chatbot-demo-handler.ts" });
  const call = async (message, method = "post") =>
    sandbox.demoHandler({
      path: "/chatbot/message",
      method,
      body: message instanceof FormData ? message : { message },
      params: new URLSearchParams(),
      config: {},
      response: (data, status = 200) => ({ data, status }),
      fail: (message, status = 422) => {
        throw Object.assign(new Error(message), { status });
      },
    });

  const upload = new FormData();
  upload.append("message", "Xem giúp mình cây vợt này");
  upload.append("history", "[]");
  upload.append("attachments[]", new Blob(["image"], { type: "image/jpeg" }), "racket.jpg");
  const multipartReply = await call(upload);
  assert.equal(multipartReply.status, 200, "Demo mode must accept multipart instead of rejecting FormData as an empty question");
  assert.equal(multipartReply.data.data.attachments[0].name, "racket.jpg");
  assert.equal(multipartReply.data.data.attachments[0].kind, "image");
  assert.match(multipartReply.data.data.reply, /sản phẩm phù hợp/i, "Multipart text should still be handled by the existing demo catalog flow");

  const attachmentOnly = new FormData();
  attachmentOnly.append("history", "[]");
  attachmentOnly.append("attachments[]", new Blob(["video"], { type: "video/mp4" }), "clip.mp4");
  const attachmentOnlyReply = await call(attachmentOnly);
  assert.equal(attachmentOnlyReply.status, 200, "Attachment-only demo requests should return an acknowledgement, not 422");
  assert.equal(attachmentOnlyReply.data.data.products.length, 0);
  assert.equal(attachmentOnlyReply.data.data.attachments[0].kind, "video");
  assert.match(attachmentOnlyReply.data.data.reply, /clip\.mp4/);

  const byBrandAndBudget = await call("Vợt Victor dưới 4 triệu");
  assert.equal(byBrandAndBudget.data.data.products.length, 1);
  assert.equal(byBrandAndBudget.data.data.products[0].name, "Victor Auraspeed 90K");
  assert.equal(byBrandAndBudget.data.data.products[0].stock, 23, "Only active variant stock is summed");
  assert.equal(byBrandAndBudget.data.data.products[0].url, "/products/victor-auraspeed-90k");

  const decimalBudget = await call("Vợt Victor dưới 4,5 triệu");
  assert.equal(decimalBudget.data.data.products.length, 1, "Decimal comma must be parsed as a budget, not 4 VND");
  const realQuickPrompt = await call("Vợt Yonex dưới 4,5 triệu");
  assert.deepEqual(Array.from(realQuickPrompt.data.data.products, (item) => item.name), ["Yonex Arcsaber 11 Pro"]);

  const byModel = await call("Auraspeed 90K");
  assert.deepEqual(Array.from(byModel.data.data.products, (item) => item.name), ["Victor Auraspeed 90K"]);
  const beginner = await call("Vợt cho người mới");
  assert.deepEqual(Array.from(beginner.data.data.products, (item) => item.name), ["Li-Ning Axforce 80"]);
  const naturalAdvice = await call("Mình mới chơi cầu lông, cổ tay yếu nên chọn vợt thông số như nào?");
  assert.ok(naturalAdvice.data.data.products.length > 0, "Natural-language advice should not fail on unrelated filler words");
  assert.match(naturalAdvice.data.data.reply, /cổ tay yếu|Người mới/i);
  const compare = await call("So sánh Auraspeed 90K và Axforce 80");
  assert.deepEqual(
    Array.from(compare.data.data.products, (item) => item.name).sort(),
    ["Li-Ning Axforce 80", "Victor Auraspeed 90K"],
  );

  const inStockShoes = await call("Giày cầu lông còn hàng");
  assert.equal(inStockShoes.data.data.products.length, 0, "Out of stock products must not be described as available");

  const orderQuestion = await call("Kiểm tra đơn hàng của tôi");
  assert.equal(orderQuestion.data.data.orders.length, 0);
  assert.match(orderQuestion.data.data.reply, /Backend/);

  const delayedOrder = await call("Đơn của tôi giao trễ rồi");
  assert.match(delayedOrder.data.data.reply, /mã đơn/);
  assert.equal(delayedOrder.data.data.orders.length, 0, "Demo must not invent order status");
  const damagedItem = await call("Sản phẩm bị lỗi");
  assert.match(damagedItem.data.data.reply, /chụp ảnh\/video/);
  assert.match(damagedItem.data.data.reply, /không thể xác nhận hoàn tiền\/đổi mới/i);
  const scratchedItem = await call("Hàng nhận bị trầy xước, shop xử lý sao?");
  assert.match(scratchedItem.data.data.reply, /mã đơn/);

  const stringAndSizeIssue = await call("Đứt cước hoặc nhầm size xử lý sao?");
  assert.equal(stringAndSizeIssue.data.data.products.length, 0, "A service issue must not turn into an unrelated product recommendation");
  assert.match(stringAndSizeIssue.data.data.reply, /mã đơn/);
  assert.match(stringAndSizeIssue.data.data.reply, /cắt phần lưới còn lại đối xứng từ tâm ra ngoài/);
  assert.match(stringAndSizeIssue.data.data.reply, /giữ nguyên sản phẩm, hộp và tem/);
  const brokenString = await call("Vợt bị đứt cước");
  assert.match(brokenString.data.data.reply, /ngừng chơi, giữ nguyên vợt/);

  const paymentIssue = await call("Lỗi thanh toán rồi");
  assert.match(paymentIssue.data.data.reply, /OTP/);
  const paymentIssueNatural = await call("Thanh toán bị lỗi");
  assert.equal(paymentIssueNatural.data.data.products.length, 0);
  assert.match(paymentIssueNatural.data.data.reply, /OTP/);
  const warranty = await call("Bảo hành vợt thế nào?");
  assert.equal(warranty.data.data.products.length, 0);
  assert.match(warranty.data.data.reply, /hóa đơn/);
  const outOfScope = await call("Câu hỏi vu vơ thôi");
  assert.equal(outOfScope.data.data.products.length, 0);
  assert.match(outOfScope.data.data.reply, /trợ lý demo của shop cầu lông/);
  const unrelatedNumber = await call("Câu hỏi vu vơ không liên quan gì 12345");
  assert.equal(unrelatedNumber.data.data.products.length, 0, "Filler words must not accidentally match product model tokens");
  assert.match(unrelatedNumber.data.data.reply, /trợ lý demo của shop cầu lông/);
  const shoeSize = await call("Chọn size giày sao cho vừa?");
  assert.match(shoeSize.data.data.reply, /bảng size/);
  const shopAdvice = await call("Kinh nghiệm mở shop cầu lông");
  assert.match(shopAdvice.data.data.reply, /SKU/);
  const racketCare = await call("Căng cước vợt bao nhiêu kg?");
  assert.match(racketCare.data.data.reply, /mức căng tối đa/);

  const wrongMethod = await call("Vợt", "get");
  assert.equal(wrongMethod, undefined);
});

test("M12 demo chat works against the actual 15-product catalog for natural questions and decimal budgets", async () => {
  let catalogSource = stripTypeScriptTypes(
    readFileSync(path.resolve(moduleDir, "../catalog/demo/catalog.ts"), "utf8"),
    { mode: "strip" },
  );
  catalogSource = catalogSource
    .replace(/^export\s+/gm, "")
    .concat("\nglobalThis.actualProducts = catalog();");
  const catalogSandbox = vm.createContext({
    localStorage: { getItem: () => null },
  });
  vm.runInContext(catalogSource, catalogSandbox, { filename: "catalog-demo.ts" });
  const actualProducts = catalogSandbox.actualProducts;

  let source = stripTypeScriptTypes(
    readFileSync(path.join(moduleDir, "demo/handler.ts"), "utf8"),
    { mode: "strip" },
  );
  source = source
    .replace('import { catalog } from "../../catalog/demo/catalog";', "const catalog = globalThis.catalog;")
    .replace(/export const handler\s*=/, "const handler =")
    .concat("\nglobalThis.demoHandler = handler;");
  const sandbox = vm.createContext({ catalog: () => actualProducts });
  vm.runInContext(source, sandbox, { filename: "chatbot-demo-handler.ts" });
  const call = (message) => sandbox.demoHandler({
    path: "/chatbot/message",
    method: "post",
    body: { message },
    params: new URLSearchParams(),
    config: {},
    response: (data, status = 200) => ({ data, status }),
    fail: (message, status = 422) => {
      throw Object.assign(new Error(message), { status });
    },
  });

  const budget = await call("Vợt Yonex dưới 4,5 triệu");
  assert.deepEqual(
    Array.from(budget.data.data.products, (item) => item.name).sort(),
    ["Yonex Arcsaber 11 Pro", "Yonex Nanoflare 700 Pro"],
  );

  const racketBudget = await call("Vợt dưới 4 triệu");
  assert.ok(racketBudget.data.data.products.every((item) => item.category === "Vợt cầu lông"));
  const bagBudget = await call("Túi vợt dưới 4 triệu");
  assert.ok(bagBudget.data.data.products.length > 0);
  assert.ok(bagBudget.data.data.products.every((item) => item.category === "Balo/Túi vợt"));

  const naturalAdvice = await call("Mình mới chơi cầu lông, cổ tay yếu nên chọn vợt thông số như nào?");
  assert.ok(naturalAdvice.data.data.products.length > 0);
  assert.match(naturalAdvice.data.data.reply, /Người mới|cổ tay yếu/i);

  const compare = await call("So sánh Yonex Astrox 100ZZ và Arcsaber 11 Pro giúp mình");
  assert.deepEqual(
    Array.from(compare.data.data.products, (item) => item.name).sort(),
    ["Yonex Arcsaber 11 Pro", "Yonex Astrox 100ZZ"],
  );

  const complaint = await call("Hàng mình nhận bị trầy xước, shop xử lý thế nào?");
  assert.match(complaint.data.data.reply, /mã đơn/);

});
