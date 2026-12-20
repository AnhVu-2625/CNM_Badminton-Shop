import { api } from "../../../services/api";

export interface ChatbotProduct {
  id: number;
  name: string;
  slug: string;
  brand?: string | null;
  category?: string | null;
  price: number;
  stock: number;
  url: string;
  specs?: Record<string, unknown> | null;
}

export interface ChatbotOrder {
  id?: number;
  code: string;
  status: string;
  total?: number;
  created_at?: string;
}

export type ChatbotMode = "ai" | "rule-based" | "fallback";

export interface ChatbotReplyPayload {
  reply: string;
  mode: ChatbotMode;
  products: ChatbotProduct[];
  orders: ChatbotOrder[];
}

export interface ChatMessage {
  id: string;
  from: "user" | "bot";
  text: string;
  mode?: ChatbotMode;
  products?: ChatbotProduct[];
  orders?: ChatbotOrder[];
  error?: boolean;
  retryText?: string;
  createdAt: string;
}

const STORAGE_PREFIX = "badminton_chatbot_history_v1:";

export function chatbotStorageKey(userId: number | null | undefined): string {
  return `${STORAGE_PREFIX}${userId ? `user_${userId}` : "guest"}`;
}

export function loadChatHistory(
  userId: number | null | undefined,
): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(chatbotStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
}

export function saveChatHistory(
  userId: number | null | undefined,
  messages: ChatMessage[],
): void {
  try {
    sessionStorage.setItem(
      chatbotStorageKey(userId),
      JSON.stringify(messages.slice(-30)),
    );
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
}

export function clearChatHistory(userId: number | null | undefined): void {
  try {
    sessionStorage.removeItem(chatbotStorageKey(userId));
  } catch {
    // Ignore storage access errors.
  }
}

export function extractChatbotErrorMessage(err: unknown): string {
  const res = (
    err as {
      response?: {
        status?: number;
        data?: { message?: string; errors?: Record<string, string[]> };
      };
    }
  )?.response;

  if (res?.status === 429) {
    return "Bạn gửi hơi nhanh rồi (giới hạn 30 câu/phút). Vui lòng đợi vài giây rồi thử lại nhé.";
  }
  if (res?.status === 422) {
    const firstFieldError = res.data?.errors
      ? Object.values(res.data.errors).flat()[0]
      : undefined;
    return firstFieldError || res.data?.message || "Nội dung câu hỏi chưa hợp lệ.";
  }
  return "Hiện không kết nối được trợ lý cửa hàng. Vui lòng thử lại sau giây lát.";
}

export async function sendChatbotMessage(
  message: string,
): Promise<ChatbotReplyPayload> {
  const trimmed = message.trim();
  const response = await api.post("/chatbot/message", { message: trimmed });
  const data = response.data?.data ?? {};
  return {
    reply:
      typeof data.reply === "string" && data.reply.trim()
        ? data.reply
        : "Mình chưa có câu trả lời phù hợp lúc này.",
    mode:
      data.mode === "ai" || data.mode === "fallback" ? data.mode : "rule-based",
    products: Array.isArray(data.products) ? data.products : [],
    orders: Array.isArray(data.orders) ? data.orders : [],
  };
}
