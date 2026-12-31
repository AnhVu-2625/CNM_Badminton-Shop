import {
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Paperclip,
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
  type ChatAttachment,
  type ChatbotMode,
  CHAT_ATTACHMENT_ACCEPT,
  chatAttachmentKind,
  clearChatHistory,
  extractChatbotErrorMessage,
  loadChatHistory,
  saveChatHistory,
  sendChatbotMessage,
  validateChatAttachment,
} from "../services/chatbotApi";

interface PendingChatAttachment {
  file: File;
  metadata: ChatAttachment;
  previewUrl?: string;
}

const WELCOME_MSG: ChatMessage = {
  id: "welcome",
  from: "bot",
  text: "Chào bạn, mình là Badminton Assistant của Badminton Shop. Mình hỗ trợ tư vấn cầu lông, sản phẩm và đơn hàng; bạn có thể gửi ảnh, video hoặc tài liệu để mình xem.",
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
  const roleKey = user?.roles?.length
    ? [...user.roles].sort().join("+").toLowerCase()
    : "guest";

  return <ChatWidgetSession key={`${roleKey}:${userId ?? "guest"}`} userId={userId} roleKey={roleKey} />;
}

function ChatWidgetSession({ userId, roleKey }: { userId: number | null; roleKey: string }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<PendingChatAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState("");
  const [msgs, setMsgs] = useState<ChatMessage[]>(() => {
    const saved = loadChatHistory(userId, roleKey);
    return saved.length ? saved : [WELCOME_MSG];
  });

  const bodyRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const saved = loadChatHistory(userId, roleKey);
    setMsgs(saved.length ? saved : [WELCOME_MSG]);
  }, [userId, roleKey]);

  useEffect(() => {
    saveChatHistory(userId, roleKey, msgs);
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [msgs, userId, roleKey, open, loading]);

  useEffect(() => () => {
    objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrlsRef.current.clear();
  }, []);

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
    const queuedAttachments = pendingAttachments;
    if ((!text && queuedAttachments.length === 0) || loading) return;

    const history = msgs
      .filter((m) => m.id !== "welcome" && !m.error && m.text.trim().length > 0)
      .slice(-6)
      .map((m) => ({
        role: (m.from === "user" ? "user" : "assistant") as "user" | "assistant",
        content: m.text.trim().slice(0, 1000),
      }));

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      from: "user",
      text,
      attachments: queuedAttachments.map(({ metadata, previewUrl }) => ({
        ...metadata,
        ...(previewUrl ? { url: previewUrl } : {}),
      })),
      createdAt: new Date().toISOString(),
    };
    setMsgs((prev) => [...prev, userMsg]);
    if (overrideText === undefined) setInput("");
    setPendingAttachments([]);
    setAttachmentError("");
    setLoading(true);

    try {
      const result = await sendChatbotMessage(text, history, queuedAttachments.map(({ file }) => file));
      const botMsg: ChatMessage = {
        id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        from: "bot",
        text: result.reply,
        mode: result.mode,
        products: result.products,
        orders: result.orders,
        createdAt: new Date().toISOString(),
      };
      setMsgs((prev) => [...prev.map((message) => {
        if (message.id !== userMsg.id || !result.attachments?.length) return message;
        return {
          ...message,
          attachments: message.attachments?.map((attachment, index) => ({
            ...attachment,
            ...(result.attachments?.[index]?.url ? { url: result.attachments[index].url } : {}),
          })),
        };
      }), botMsg]);
    } catch (err) {
      if (queuedAttachments.length > 0) {
        setPendingAttachments((current) => current.length === 0 ? queuedAttachments : current);
      }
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
    clearChatHistory(userId, roleKey);
    setMsgs([WELCOME_MSG]);
  };

  const addAttachments = (files: FileList | null) => {
    if (!files?.length) return;
    setAttachmentError("");
    const chosen = Array.from(files);
    const next: PendingChatAttachment[] = [];
    for (const file of chosen) {
      if (pendingAttachments.length + next.length >= 3) {
        setAttachmentError("Mỗi tin nhắn chỉ đính kèm tối đa 3 tệp.");
        break;
      }
      const validation = validateChatAttachment(file);
      if (validation) {
        setAttachmentError(validation);
        continue;
      }
      const kind = chatAttachmentKind(file);
      if (!kind) continue;
      const previewUrl = URL.createObjectURL(file);
      objectUrlsRef.current.add(previewUrl);
      next.push({
        file,
        metadata: { name: file.name, mime: file.type || "application/octet-stream", size: file.size, kind },
        previewUrl,
      });
    }
    if (next.length > 0) setPendingAttachments((current) => [...current, ...next].slice(0, 3));
  };

  const removePendingAttachment = (indexToRemove: number) => {
    setPendingAttachments((current) => {
      const removed = current[indexToRemove];
      if (removed?.previewUrl) {
        URL.revokeObjectURL(removed.previewUrl);
        objectUrlsRef.current.delete(removed.previewUrl);
      }
      return current.filter((_, index) => index !== indexToRemove);
    });
    setAttachmentError("");
  };

  const quickPrompts = userId !== null
    ? [
        "Mới chơi cổ tay yếu chọn vợt gì?",
        "Vợt Yonex dưới 4,5 triệu",
        "Đứt cước hoặc nhầm size xử lý sao?",
        "Kinh nghiệm mở shop cầu lông",
        "Kiểm tra đơn của tôi",
      ]
    : [
        "Mới chơi cổ tay yếu chọn vợt gì?",
        "Vợt Yonex dưới 4,5 triệu",
        "Đứt cước hoặc nhầm size xử lý sao?",
        "Kinh nghiệm mở shop cầu lông",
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
                {(m.text || (m.attachments?.length ?? 0) > 0) && (
                  <div className={`chat-bubble ${m.error ? "is-error" : ""}`}>
                    {m.text && <div className="chat-message-text">{m.text}</div>}
                    {m.attachments && m.attachments.length > 0 && (
                      <div className="chat-attachment-list" aria-label="Tệp đã gửi">
                        {m.attachments.map((attachment, index) => (
                          <div className="chat-attachment-item" key={`${attachment.name}-${index}`}>
                            {attachment.kind === "image" && attachment.url ? (
                              <a href={attachment.url} target="_blank" rel="noreferrer" className="chat-image-preview" aria-label={`Mở ảnh ${attachment.name}`}>
                                <img src={attachment.url} alt={attachment.name} loading="lazy" />
                              </a>
                            ) : attachment.kind === "video" && attachment.url ? (
                              <video className="chat-video-preview" controls preload="metadata" src={attachment.url} aria-label={attachment.name} />
                            ) : attachment.url ? (
                              <a className="chat-file-chip" href={attachment.url} target="_blank" rel="noreferrer">
                                {attachment.kind === "image" ? <ImageIcon size={16} /> : <FileText size={16} />}
                                <span>{attachment.name}</span>
                              </a>
                            ) : (
                              <span className="chat-file-chip">
                                {attachment.kind === "image" ? <ImageIcon size={16} /> : <FileText size={16} />}
                                <span>{attachment.name}</span>
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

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

                {m.error && m.retryText !== undefined && (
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

          {(pendingAttachments.length > 0 || attachmentError) && (
            <div className="chat-composer-attachments" aria-live="polite">
              {pendingAttachments.map((attachment, index) => (
                <div className="chat-pending-attachment" key={`${attachment.file.name}-${index}`}>
                  {attachment.metadata.kind === "image" && attachment.previewUrl ? (
                    <img src={attachment.previewUrl} alt={`Xem trước ${attachment.file.name}`} />
                  ) : attachment.metadata.kind === "video" && attachment.previewUrl ? (
                    <video src={attachment.previewUrl} muted preload="metadata" />
                  ) : (
                    <FileText size={16} />
                  )}
                  <span title={attachment.file.name}>{attachment.file.name}</span>
                  <button type="button" aria-label={`Bỏ tệp ${attachment.file.name}`} onClick={() => removePendingAttachment(index)}>
                    <X size={14} />
                  </button>
                </div>
              ))}
              {attachmentError && <p className="chat-attachment-error" role="alert">{attachmentError}</p>}
            </div>
          )}
          <form
            className="chat-footer"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              ref={fileInputRef}
              className="chat-file-input"
              type="file"
              accept={CHAT_ATTACHMENT_ACCEPT}
              multiple
              disabled={loading || pendingAttachments.length >= 3}
              onChange={(event) => {
                addAttachments(event.currentTarget.files);
                event.currentTarget.value = "";
              }}
              aria-label="Chọn ảnh, video hoặc tài liệu"
            />
            <button
              type="button"
              className="chat-attach-btn"
              title="Đính kèm ảnh, video hoặc tài liệu (tối đa 3 tệp, 10 MB mỗi tệp)"
              aria-label="Đính kèm ảnh, video hoặc tài liệu"
              disabled={loading || pendingAttachments.length >= 3}
              onClick={() => fileInputRef.current?.click()}
            >
              <Paperclip size={17} />
            </button>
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
              disabled={loading || (!input.trim() && pendingAttachments.length === 0)}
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
