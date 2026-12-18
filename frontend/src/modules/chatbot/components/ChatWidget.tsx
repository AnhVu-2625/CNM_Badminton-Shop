import { MessageCircle, Send, X } from "lucide-react";
import { useState } from "react";
import { api } from "../../../services/api";

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [msgs, setMsgs] = useState<{ from: "user" | "bot"; text: string }[]>([
    {
      from: "bot",
      text: "Xin chào! Mình là Badminton Assistant. Mình có thể gợi ý vợt/giày theo tầm giá, thương hiệu hoặc nhu cầu chơi.",
    },
  ]);

  const send = async () => {
    if (!input.trim()) return;
    const text = input;
    setMsgs((m) => [...m, { from: "user", text }]);
    setInput("");
    setLoading(true);

    try {
      const r = await api.post("/chatbot/message", { message: text });
      setMsgs((m) => [...m, { from: "bot", text: r.data.data.reply }]);
    } catch {
      setMsgs((m) => [
        ...m,
        { from: "bot", text: "Hiện không kết nối được chatbot." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="chat-wrapper"
      style={{ position: "fixed", right: 20, bottom: 20, zIndex: 50 }}
    >
      {open && (
        <div
          className="card chat-panel"
          style={{
            width: 340,
            height: 420,
            marginBottom: 12,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              background: "#102A43",
              color: "white",
              padding: "12px 14px",
              fontWeight: 700,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span>Badminton Assistant</span>
            <button
              onClick={() => setOpen(false)}
              style={{
                background: "none",
                border: "none",
                color: "white",
                cursor: "pointer",
              }}
            >
              <X size={16} />
            </button>
          </div>

          <div
            style={{
              flex: 1,
              padding: 12,
              overflowY: "auto",
              background: "#f8fafc",
            }}
          >
            {msgs.map((m, i) => (
              <div
                key={i}
                style={{
                  marginBottom: 10,
                  display: "flex",
                  justifyContent: m.from === "user" ? "flex-end" : "flex-start",
                }}
              >
                <div
                  style={{
                    maxWidth: "85%",
                    padding: "9px 12px",
                    borderRadius: 12,
                    whiteSpace: "pre-wrap",
                    background: m.from === "user" ? "#087E8B" : "white",
                    color: m.from === "user" ? "white" : "#243b53",
                    border: m.from === "user" ? "none" : "1px solid #e6ebf1",
                    fontSize: 14,
                  }}
                >
                  {m.text}
                </div>
              </div>
            ))}

            {loading && (
              <div style={{ fontSize: 13, color: "#627d98" }}>
                Đang trả lời...
              </div>
            )}
          </div>

          <div
            style={{
              padding: 10,
              borderTop: "1px solid #e6ebf1",
              display: "flex",
              gap: 8,
            }}
          >
            <input
              className="input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi về vợt, giày, giá..."
              onKeyDown={(e) => e.key === "Enter" && send()}
            />

            <button
              className="btn-primary"
              onClick={send}
              style={{ padding: "10px 12px" }}
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}

      <button
        aria-label={open ? "Đóng trợ lý" : "Mở trợ lý"}
        onClick={() => setOpen((o) => !o)}
        style={{
          width: 56,
          height: 56,
          borderRadius: 999,
          border: "none",
          background: "#087E8B",
          color: "white",
          boxShadow: "0 10px 24px rgba(8,126,139,.35)",
          cursor: "pointer",
        }}
      >
        <MessageCircle />
      </button>
    </div>
  );
}
