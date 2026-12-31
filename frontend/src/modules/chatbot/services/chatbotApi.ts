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
  attachments?: ChatAttachment[];
}

export interface ChatAttachment {
  name: string;
  mime: string;
  size: number;
  kind: "image" | "video" | "file";
  url?: string;
}

export interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}

export interface ChatMessage {
  id: string;
  from: "user" | "bot";
  text: string;
  mode?: ChatbotMode;
  products?: ChatbotProduct[];
  orders?: ChatbotOrder[];
  attachments?: ChatAttachment[];
  error?: boolean;
  retryText?: string;
  createdAt: string;
}

const STORAGE_PREFIX = "badminton_chatbot_history_v2:";

export function chatbotStorageKey(
  userId: number | null | undefined,
  roleKey = "guest",
): string {
  const safeRole = roleKey.toLowerCase().replace(/[^a-z0-9_-]+/g, "_") || "user";
  return `${STORAGE_PREFIX}${safeRole}:${userId ? `user_${userId}` : "guest"}`;
}

export function loadChatHistory(
  userId: number | null | undefined,
  roleKey = "guest",
): ChatMessage[] {
  try {
    const raw = localStorage.getItem(chatbotStorageKey(userId, roleKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
}

export function saveChatHistory(
  userId: number | null | undefined,
  roleKey: string,
  messages: ChatMessage[],
): void {
  try {
    const safeMessages = messages.slice(-30).map((message) => ({
      ...message,
      text: message.text.slice(0, 4000),
      attachments: message.attachments?.map(({ url, ...attachment }) => ({
        ...attachment,
        ...(url && !/^(blob:|data:)/i.test(url) ? { url } : {}),
      })),
    }));
    localStorage.setItem(
      chatbotStorageKey(userId, roleKey),
      JSON.stringify(safeMessages),
    );
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
}

export function clearChatHistory(
  userId: number | null | undefined,
  roleKey = "guest",
): void {
  try {
    localStorage.removeItem(chatbotStorageKey(userId, roleKey));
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
  history: ChatHistoryItem[] = [],
  attachments: File[] = [],
): Promise<ChatbotReplyPayload> {
  const trimmed = message.trim();
  const safeHistory = history.slice(-6).map((item) => ({
      role: item.role,
      content: item.content.slice(0, 1000),
  }));
  const payload: { message: string; history?: ChatHistoryItem[] } = { message: trimmed };
  if (safeHistory.length > 0) payload.history = safeHistory;

  const response = attachments.length > 0
    ? await (() => {
        const form = new FormData();
        if (trimmed) form.append("message", trimmed);
        form.append("history", JSON.stringify(safeHistory));
        attachments.forEach((file) => form.append("attachments[]", file, file.name));
        return api.post("/chatbot/message", form);
      })()
    : await api.post("/chatbot/message", payload);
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
    attachments: Array.isArray(data.attachments) ? data.attachments : [],
  };
}

const MAX_CHAT_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_CHAT_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const ALLOWED_CHAT_IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif"]);
const ALLOWED_CHAT_VIDEO_MIMES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const ALLOWED_CHAT_VIDEO_EXTENSIONS = new Set(["mp4", "webm", "mov"]);
const ALLOWED_CHAT_FILE_EXTENSIONS = new Set(["pdf", "txt", "doc", "docx"]);

export const CHAT_ATTACHMENT_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.jpg,.jpeg,.png,.webp,.gif,.mp4,.webm,.mov,.pdf,.txt,.doc,.docx";

export function chatAttachmentKind(file: Pick<File, "name" | "type">): ChatAttachment["kind"] | null {
  const mime = (file.type || "").toLowerCase();
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (ALLOWED_CHAT_IMAGE_MIMES.has(mime) || (mime === "" && ALLOWED_CHAT_IMAGE_EXTENSIONS.has(extension))) {
    return "image";
  }
  if (ALLOWED_CHAT_VIDEO_MIMES.has(mime) || (mime === "" && ALLOWED_CHAT_VIDEO_EXTENSIONS.has(extension))) {
    return "video";
  }
  return ALLOWED_CHAT_FILE_EXTENSIONS.has(extension) ? "file" : null;
}

export function validateChatAttachment(file: Pick<File, "name" | "type" | "size">): string | null {
  if (!chatAttachmentKind(file)) {
    return "Chỉ nhận ảnh (JPG, PNG, WebP, GIF), video (MP4, WebM, MOV) hoặc PDF, TXT, DOC, DOCX.";
  }
  if (file.size <= 0) return "Tệp đính kèm đang rỗng.";
  if (file.size > MAX_CHAT_ATTACHMENT_BYTES) return "Mỗi tệp đính kèm tối đa 10 MB.";
  return null;
}
