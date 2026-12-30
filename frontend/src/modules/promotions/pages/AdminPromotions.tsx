import { useEffect, useState, type FormEvent } from "react";
import { useWorkspacePermissions } from "../../../shared/auth/WorkspacePermissions";
import { money } from "../../../shared/ui/format";
import {
  addCouponToPromotion,
  createPromotion,
  fetchAdminPromotions,
  toggleCouponStatus,
  togglePromotionStatus,
  updatePromotion,
  type PromotionRecord,
} from "../services/promotionApi";

const emptyForm = {
  name: "",
  type: "percent" as "percent" | "fixed",
  value: "10",
  min_order_amount: "0",
  max_discount_amount: "",
  usage_limit: "",
  per_user_limit: "",
  starts_at: "",
  ends_at: "",
  code: "",
  description: "",
  is_active: true,
};

function toInputDateTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminPromotions() {
  const { can } = useWorkspacePermissions();
  const canManage = can("manage_promotions");

  const [items, setItems] = useState<PromotionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [newCouponByPromo, setNewCouponByPromo] = useState<Record<number, string>>({});

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchAdminPromotions({
        q: search.trim() || undefined,
        status: canManage && statusFilter ? statusFilter : undefined,
        per_page: 30,
      });
      setItems(res.data || []);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Không thể tải danh sách khuyến mãi.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      const payload = {
        name: form.name.trim(),
        type: form.type,
        value: Number(form.value),
        min_order_amount: Number(form.min_order_amount || 0),
        max_discount_amount: form.max_discount_amount
          ? Number(form.max_discount_amount)
          : null,
        usage_limit: form.usage_limit ? Number(form.usage_limit) : null,
        per_user_limit: form.per_user_limit ? Number(form.per_user_limit) : null,
        starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
        ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
        description: form.description.trim() || null,
        is_active: form.is_active,
        ...(editingId === null && form.code.trim()
          ? { code: form.code.trim().toUpperCase() }
          : {}),
      };

      if (editingId !== null) {
        await updatePromotion(editingId, payload);
        setNotice("Đã cập nhật chương trình khuyến mãi.");
      } else {
        await createPromotion(payload);
        setNotice("Đã tạo chương trình khuyến mãi mới.");
      }
      setForm(emptyForm);
      setEditingId(null);
      setShowForm(false);
      await load();
    } catch (err: unknown) {
      const data = (
        err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }
      )?.response?.data;
      const firstErr = data?.errors ? Object.values(data.errors)[0]?.[0] : "";
      setError(firstErr || data?.message || "Lưu khuyến mãi thất bại.");
    }
  };

  const startEdit = (p: PromotionRecord) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      type: p.type,
      value: String(p.value),
      min_order_amount: String(p.min_order_amount ?? 0),
      max_discount_amount:
        p.max_discount_amount !== null ? String(p.max_discount_amount) : "",
      usage_limit: p.usage_limit !== null ? String(p.usage_limit) : "",
      per_user_limit: p.per_user_limit !== null ? String(p.per_user_limit) : "",
      starts_at: toInputDateTime(p.starts_at),
      ends_at: toInputDateTime(p.ends_at),
      code: "",
      description: p.description || "",
      is_active: p.is_active,
    });
    setShowForm(true);
  };

  const handleAddCoupon = async (promoId: number) => {
    const code = (newCouponByPromo[promoId] || "").trim().toUpperCase();
    if (!code) return;
    setError("");
    setNotice("");
    try {
      await addCouponToPromotion(promoId, { code });
      setNewCouponByPromo((prev) => ({ ...prev, [promoId]: "" }));
      setNotice(`Đã thêm mã ${code}.`);
      await load();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Không thể thêm mã giảm giá.";
      setError(msg);
    }
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <h1 style={{ margin: 0, color: "#102A43" }}>
          {canManage ? "Quản lý khuyến mãi" : "Tra cứu khuyến mãi đang áp dụng"}
        </h1>
        {canManage && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setEditingId(null);
              setForm(emptyForm);
              setShowForm((v) => !v);
            }}
          >
            {showForm ? "Đóng biểu mẫu" : "+ Tạo khuyến mãi"}
          </button>
        )}
      </div>

      {!canManage && (
        <div
          className="card"
          style={{
            padding: 12,
            background: "#eef8f9",
            borderColor: "#b8e1e6",
            color: "#0b5e67",
            fontSize: 14,
          }}
        >
          Nhân viên chỉ được tra cứu các mã khuyến mãi đang áp dụng và điều kiện.
        </div>
      )}

      {error && (
        <div
          className="card"
          style={{ padding: 12, background: "#fff5f5", color: "#c53030" }}
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          className="card"
          style={{ padding: 12, background: "#f0fff4", color: "#2f855a" }}
        >
          {notice}
        </div>
      )}

      {canManage && showForm && (
        <form
          onSubmit={handleSubmit}
          className="card"
          style={{
            padding: 18,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
            gap: 12,
          }}
        >
          <div>
            <label className="label">Tên chương trình</label>
            <input
              className="input"
              style={{ fontSize: 16 }}
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Loại giảm giá</label>
            <select
              className="input"
              style={{ fontSize: 16 }}
              value={form.type}
              onChange={(e) =>
                setForm({
                  ...form,
                  type: e.target.value as "percent" | "fixed",
                })
              }
            >
              <option value="percent">Phần trăm (%)</option>
              <option value="fixed">Số tiền cố định (₫)</option>
            </select>
          </div>
          <div>
            <label className="label">
              Giá trị ({form.type === "percent" ? "%" : "₫"})
            </label>
            <input
              className="input"
              style={{ fontSize: 16 }}
              type="number"
              min="1"
              max={form.type === "percent" ? "100" : undefined}
              required
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Đơn tối thiểu (₫)</label>
            <input
              className="input"
              style={{ fontSize: 16 }}
              type="number"
              min="0"
              value={form.min_order_amount}
              onChange={(e) =>
                setForm({ ...form, min_order_amount: e.target.value })
              }
            />
          </div>
          <div>
            <label className="label">Giảm tối đa (₫, tùy chọn)</label>
            <input
              className="input"
              style={{ fontSize: 16 }}
              type="number"
              min="0"
              value={form.max_discount_amount}
              onChange={(e) =>
                setForm({ ...form, max_discount_amount: e.target.value })
              }
            />
          </div>
          <div>
            <label className="label">Giới hạn tổng lượt</label>
            <input
              className="input"
              style={{ fontSize: 16 }}
              type="number"
              min="1"
              value={form.usage_limit}
              onChange={(e) => setForm({ ...form, usage_limit: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Giới hạn mỗi khách</label>
            <input
              className="input"
              style={{ fontSize: 16 }}
              type="number"
              min="1"
              value={form.per_user_limit}
              onChange={(e) =>
                setForm({ ...form, per_user_limit: e.target.value })
              }
            />
          </div>
          <div>
            <label className="label">Bắt đầu</label>
            <input
              className="input"
              style={{ fontSize: 16 }}
              type="datetime-local"
              value={form.starts_at}
              onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Kết thúc</label>
            <input
              className="input"
              style={{ fontSize: 16 }}
              type="datetime-local"
              value={form.ends_at}
              onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
            />
          </div>
          {editingId === null && (
            <div>
              <label className="label">Mã coupon khởi tạo</label>
              <input
                className="input"
                style={{ fontSize: 16 }}
                value={form.code}
                placeholder="VD: SALE20"
                onChange={(e) =>
                  setForm({ ...form, code: e.target.value.toUpperCase() })
                }
              />
            </div>
          )}
          <div style={{ gridColumn: "1 / -1" }}>
            <label className="label">Mô tả</label>
            <input
              className="input"
              style={{ fontSize: 16 }}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>
          <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10 }}>
            <button type="submit" className="btn-primary">
              {editingId !== null ? "Lưu cập nhật" : "Tạo khuyến mãi"}
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
            >
              Hủy
            </button>
          </div>
        </form>
      )}

      <div
        className="card"
        style={{
          padding: 14,
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <input
          className="input"
          style={{ flex: "1 1 220px", fontSize: 16 }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên chương trình hoặc mã coupon..."
        />
        {canManage && (
          <select
            className="input"
            style={{ width: "auto", minWidth: 160, fontSize: 16 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="active">Đang áp dụng</option>
            <option value="inactive">Tạm dừng</option>
            <option value="expired">Hết hạn</option>
          </select>
        )}
        <button type="button" className="btn-outline" onClick={load}>
          Tìm kiếm
        </button>
      </div>

      <div
        className="card"
        tabIndex={0}
        role="region"
        aria-label="Bảng dữ liệu có thể cuộn ngang"
        style={{ padding: 16, overflowX: "auto" }}
      >
        {loading ? (
          <div style={{ padding: 20, color: "#627d98" }}>Đang tải dữ liệu...</div>
        ) : items.length === 0 ? (
          <div style={{ padding: 20, color: "#627d98" }}>
            Chưa có chương trình khuyến mãi phù hợp.
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Chương trình</th>
                <th>Mức giảm</th>
                <th>Đơn tối thiểu</th>
                <th>Lượt dùng</th>
                <th>Mã coupon</th>
                <th>Trạng thái</th>
                {canManage && <th>Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    {p.description && (
                      <div style={{ fontSize: 12, color: "#627d98" }}>
                        {p.description}
                      </div>
                    )}
                  </td>
                  <td>
                    {p.type === "percent"
                      ? `${Number(p.value)}%`
                      : money(Number(p.value))}
                    {p.max_discount_amount && (
                      <div style={{ fontSize: 12, color: "#627d98" }}>
                        Tối đa {money(Number(p.max_discount_amount))}
                      </div>
                    )}
                  </td>
                  <td>{money(Number(p.min_order_amount))}</td>
                  <td>
                    {p.used_count} / {p.usage_limit ?? "∞"}
                  </td>
                  <td>
                    <div style={{ display: "grid", gap: 6 }}>
                      {p.coupons.map((c) => (
                        <div
                          key={c.id}
                          style={{ display: "flex", alignItems: "center", gap: 6 }}
                        >
                          <code>{c.code}</code>
                          <span
                            className="badge"
                            style={{
                              background: c.is_active ? "#e8f8ef" : "#edf2f7",
                              color: c.is_active ? "#2f855a" : "#4a5568",
                            }}
                          >
                            {c.is_active ? "Bật" : "Tắt"} ({c.used_count}/
                            {c.usage_limit ?? "∞"})
                          </span>
                          {canManage && (
                            <button
                              type="button"
                              className="btn-outline"
                              style={{ padding: "2px 8px", fontSize: 12 }}
                              onClick={async () => {
                                await toggleCouponStatus(c.id);
                                await load();
                              }}
                            >
                              {c.is_active ? "Tắt" : "Bật"}
                            </button>
                          )}
                        </div>
                      ))}
                      {canManage && (
                        <div style={{ display: "flex", gap: 6 }}>
                          <input
                            className="input"
                            style={{
                              padding: "4px 8px",
                              fontSize: 13,
                              minWidth: 110,
                            }}
                            placeholder="Mã mới"
                            value={newCouponByPromo[p.id] || ""}
                            onChange={(e) =>
                              setNewCouponByPromo((prev) => ({
                                ...prev,
                                [p.id]: e.target.value.toUpperCase(),
                              }))
                            }
                          />
                          <button
                            type="button"
                            className="btn-outline"
                            style={{ padding: "4px 10px", fontSize: 12 }}
                            onClick={() => handleAddCoupon(p.id)}
                          >
                            + Mã
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                  <td>
                    <span
                      className="badge"
                      style={{
                        background: p.is_active ? "#e8f8ef" : "#fdeeee",
                        color: p.is_active ? "#2f855a" : "#c53030",
                      }}
                    >
                      {p.is_active ? "Đang áp dụng" : "Tạm dừng"}
                    </span>
                  </td>
                  {canManage && (
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="btn-outline"
                          style={{ padding: "6px 10px", fontSize: 13 }}
                          onClick={() => startEdit(p)}
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          className="btn-outline"
                          style={{ padding: "6px 10px", fontSize: 13 }}
                          onClick={async () => {
                            await togglePromotionStatus(p.id);
                            await load();
                          }}
                        >
                          {p.is_active ? "Tạm dừng" : "Kích hoạt"}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
