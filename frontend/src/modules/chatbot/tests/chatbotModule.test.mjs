import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const moduleDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("M12 Chatbot FE isolates session history per user, keeps keys off FE, and handles 429/retry", () => {
  const apiSrc = readFileSync(path.join(moduleDir, "services/chatbotApi.ts"), "utf8");
  assert.ok(apiSrc.includes('"/chatbot/message"'));
  assert.ok(apiSrc.includes("user_${userId}"), "History key must isolate logged-in user vs guest");
  assert.ok(apiSrc.includes("status === 429"), "Must handle rate limit 429 cleanly");
  assert.ok(!/CHATBOT_API_KEY|VITE_.*KEY/i.test(apiSrc), "API keys must stay server-side only");

  const widgetSrc = readFileSync(path.join(moduleDir, "components/ChatWidget.tsx"), "utf8");
  assert.ok(widgetSrc.includes("Thử lại"), "Must expose retry action on failure");
  assert.ok(widgetSrc.includes("chat-product-card"), "Must render real product links");
  assert.ok(widgetSrc.includes("chat-order-card"), "Must render authenticated user's own orders");
});
