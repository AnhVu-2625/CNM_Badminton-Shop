import {
  MessageCircle,
  RotateCcw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import "../chatbot.css";
import {
  type ChatMessage,
  type ChatbotMode,
  clearChatHistory,
  extractChatbotErrorMessage,
  loadChatHistory,
  saveChatHistory,
  sendChatbotMessage,
} from "../services/chatbotApi";

const WELCOME_MSG: ChatMessage = {
  id: "welcome",
  from: "bot",
  text: "Xin chào! Mình là Badminton Assistant. Mình có thể gợi ý vợt, giày theo tầm giá/thương hiệu, báo tồn kho thật, thông tin shop hoặc tra cứu đơn hàng của bạn.",
  createdAt: new Date().toISOString(),
};

const MODE_LABEL: Record<ChatbotMode, string> = {
  ai: "Trợ lý AI · dữ liệu cửa hàng",
  "rule-based": "Tra cứu trực tiếp từ cửa hàng",
  fallback: "Chế độ dự phòng an toàn",
};

const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "Chờ xử lý",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
};

export function ChatWidget() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [msgs, setMsgs] = useState<ChatMessage[]>(() => {
    const saved = loadChatHistory(userId);
    return saved.length ? saved : [WELCOME_MSG];
  });

  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = loadChatHistory(userId);
    setMsgs(saved.length ? saved : [WELCOME_MSG]);
  }, [userId]);

  useEffect(() => {
    saveChatHistory(userId, msgs);
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [msgs, userId, open, loading]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const send = async (overrideText?: string) => {
    const raw = overrideText ?? input;
    const text = raw.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      from: "user",
      text,
      createdAt: new Date().toISOString(),
    };
    setMsgs((prev) => [...prev, userMsg]);
    if (overrideText === undefined) setInput("");
    setLoading(true);

    try {
      const result = await sendChatbotMessage(text);
      const botMsg: ChatMessage = {
        id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        from: "bot",
        text: result.reply,
        mode: result.mode,
        products: result.products,
        orders: result.orders,
        createdAt: new Date().toISOString(),
      };
      setMsgs((prev) => [...prev, botMsg]);
    } catch (err) {
      const botErr: ChatMessage = {
        id: `e_${Date.now()}`,
        from: "bot",
        text: extractChatbotErrorMessage(err),
        error: true,
        retryText: text,
        createdAt: new Date().toISOString(),
      };
      setMsgs((prev) => [...prev, botErr]);
    } finally {
      setLoading(false);
    }
  };

  const resetChat = () => {
    clearChatHistory(userId);
    setMsgs([WELCOME_MSG]);
  };

  const quickPrompts = user
    ? [
        "Vợt Yonex dưới 4 triệu",
        "Giày cầu lông còn hàng",
        "Kiểm tra đơn của tôi",
        "Giờ mở cửa và bảo hành",
      ]
    : [
        "Vợt Yonex dưới 4 triệu",
        "Giày cầu lông còn hàng",
        "Giờ mở cửa và bảo hành",
      ];

  return (
    <div className="chat-wrapper">
      {open && (
        <div
          className="chat-panel"
          role="dialog"
          aria-label="Trợ lý Badminton Assistant"
        >
          <div className="chat-header">
            <div className="chat-header-title">
              <span className="chat-header-dot" />
              <span>Badminton Assistant</span>
            </div>
            <div className="chat-header-actions">
              <button
                type="button"
                className="chat-icon-btn"
                title="Xóa lịch sử trò chuyện"
                aria-label="Xóa lịch sử trò chuyện"
                onClick={resetChat}
              >
                <Trash2 size={15} />
              </button>
              <button
                type="button"
                className="chat-icon-btn"
                title="Đóng trợ lý"
                aria-label="Đóng trợ lý"
                onClick={() => setOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="chat-prompts" aria-label="Gợi ý câu hỏi nhanh">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="chat-prompt-chip"
                disabled={loading}
                onClick={() => send(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>

          <div
            className="chat-body"
            ref={bodyRef}
            aria-live="polite"
            aria-relevant="additions"
          >
            {msgs.map((m) => (
              <div
                key={m.id}
                className={`chat-row ${m.from === "user" ? "is-user" : ""}`}
              >
                <div className={`chat-bubble ${m.error ? "is-error" : ""}`}>
                  {m.text}
                </div>

                {m.from === "bot" && m.mode && (
                  <span className="chat-mode-tag">{MODE_LABEL[m.mode]}</span>
                )}

                {m.products && m.products.length > 0 && (
                  <div className="chat-product-list">
                    {m.products.map((prod) => (
                      <Link
                        key={prod.id}
                        to={prod.url || `/products/${prod.slug}`}
                        className="chat-product-card"
                        onClick={() => setOpen(false)}
                      >
                        <div>
                          <div className="chat-product-name">{prod.name}</div>
                          <div className="chat-product-meta">
                            {[prod.brand, money(prod.price)]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </div>
                        <span
                          className={`chat-stock-pill ${
                            prod.stock > 0 ? "" : "out"
                          }`}
                        >
                          {prod.stock > 0 ? `Còn ${prod.stock}` : "Hết hàng"}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}

                {m.orders && m.orders.length > 0 && (
                  <div className="chat-order-list">
                    {m.orders.map((ord) => (
                      <div key={ord.code} className="chat-order-card">
                        <div>
                          <strong>{ord.code}</strong>
                          {typeof ord.total === "number" && (
                            <div>{money(ord.total)}</div>
                          )}
                        </div>
                        <span>
                          {ORDER_STATUS_LABEL[ord.status] || ord.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {m.error && m.retryText && (
                  <button
                    type="button"
                    className="chat-retry-btn"
                    disabled={loading}
                    onClick={() => send(m.retryText)}
                  >
                    <RotateCcw size={13} /> Thử lại
                  </button>
                )}
              </div>
            ))}

            {loading && (
              <div className="chat-loading">
                Đang tra cứu dữ liệu cửa hàng...
              </div>
            )}
          </div>

          <form
            className="chat-footer"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              className="chat-input"
              value={input}
              maxLength={1000}
              disabled={loading}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi về vợt, giày, giá, đơn hàng..."
              aria-label="Nhập câu hỏi cho trợ lý"
            />
            <button
              type="submit"
              className="chat-send-btn"
              disabled={loading || !input.trim()}
              aria-label="Gửi tin nhắn"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        className="chat-fab"
        aria-label={open ? "Đóng trợ lý" : "Mở trợ lý"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MessageCircle size={24} />
      </button>
    </div>
  );
}
