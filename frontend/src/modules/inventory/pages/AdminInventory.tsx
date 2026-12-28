import { useEffect, useState, type FormEvent } from "react";
import {
  completeStocktaking,
  createStocktaking,
  fetchInventory,
  fetchInventoryTransactions,
  fetchStocktakings,
  mutateInventory,
  type InventoryRecord,
  type StockTransactionRecord,
  type StocktakingRecord,
} from "../services/inventoryApi";

export function AdminInventory() {
  const [items, setItems] = useState<InventoryRecord[]>([]);
  const [transactions, setTransactions] = useState<StockTransactionRecord[]>(
    [],
  );
  const [stocktakings, setStocktakings] = useState<StocktakingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);

  const [selected, setSelected] = useState<InventoryRecord | null>(null);
  const [txType, setTxType] = useState<"import" | "export" | "adjust">(
    "import",
  );
  const [txQty, setTxQty] = useState("1");
  const [txNote, setTxNote] = useState("");

  const [stocktakeVariantId, setStocktakeVariantId] = useState("");
  const [stocktakeCounted, setStocktakeCounted] = useState("");
  const [stocktakeNote, setStocktakeNote] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [invRes, txRes, stkRes] = await Promise.all([
        fetchInventory({
          q: search.trim() || undefined,
          low: lowOnly ? 1 : undefined,
          per_page: 40,
        }),
        fetchInventoryTransactions({ per_page: 20 }),
        fetchStocktakings({ per_page: 10 }),
      ]);
      setItems(invRes.data || []);
      setTransactions(txRes.data || []);
      setStocktakings(stkRes.data || []);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Không thể tải dữ liệu kho.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [lowOnly]);

  const submitMutation = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError("");
    setNotice("");
    try {
      await mutateInventory({
        variant_id: selected.variant_id,
        type: txType,
        quantity: Number(txQty),
        note: txNote.trim(),
      });
      setNotice("Đã cập nhật tồn kho và lưu lịch sử giao dịch.");
      setSelected(null);
      setTxNote("");
      await load();
    } catch (err: unknown) {
      const data = (
        err as {
          response?: {
            data?: { message?: string; errors?: Record<string, string[]> };
          };
        }
      )?.response?.data;
      const firstErr = data?.errors ? Object.values(data.errors)[0]?.[0] : "";
      setError(firstErr || data?.message || "Cập nhật tồn kho thất bại.");
    }
  };

  const submitStocktaking = async (e: FormEvent) => {
    e.preventDefault();
    if (!stocktakeVariantId || stocktakeCounted === "") return;
    setError("");
    setNotice("");
    try {
      await createStocktaking({
        note: stocktakeNote.trim() || "Kiểm kê kho",
        complete_now: false,
        items: [
          {
            variant_id: Number(stocktakeVariantId),
            counted_qty: Number(stocktakeCounted),
          },
        ],
      });
      setNotice("Đã tạo phiếu kiểm kê nháp.");
      setStocktakeVariantId("");
      setStocktakeCounted("");
      setStocktakeNote("");
      await load();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Không thể tạo phiếu kiểm kê.";
      setError(msg);
    }
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <h1 style={{ margin: 0, color: "#102A43" }}>Quản lý tồn kho</h1>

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
          placeholder="Tìm sản phẩm hoặc SKU..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <input
            type="checkbox"
            checked={lowOnly}
            onChange={(e) => setLowOnly(e.target.checked)}
          />
          Chỉ xem sắp hết
        </label>
        <button type="button" className="btn-outline" onClick={load}>
          Tìm kiếm
        </button>
      </div>

      {selected && (
        <form
          onSubmit={submitMutation}
          className="card"
          style={{
            padding: 16,
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
            gap: 12,
          }}
        >
          <div style={{ gridColumn: "1 / -1" }}>
            <strong>
              Điều chỉnh kho: {selected.variant?.product?.name || "-"} (
              {selected.variant?.sku})
            </strong>{" "}
            — Tồn hiện tại: {selected.quantity} (Đang giữ:{" "}
            {selected.reserved_quantity})
          </div>
          <div>
            <label className="label">Loại giao dịch</label>
            <select
              className="input"
              style={{ fontSize: 16 }}
              value={txType}
              onChange={(e) =>
                setTxType(e.target.value as "import" | "export" | "adjust")
              }
            >
              <option value="import">Nhập kho (+)</option>
              <option value="export">Xuất kho (-)</option>
              <option value="adjust">Điều chỉnh (+/-)</option>
            </select>
          </div>
          <div>
            <label className="label">Số lượng</label>
            <input
              className="input"
              style={{ fontSize: 16 }}
              type="number"
              required
              value={txQty}
              onChange={(e) => setTxQty(e.target.value)}
            />
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <label className="label">Lý do</label>
            <input
              className="input"
              style={{ fontSize: 16 }}
              required
              placeholder="Ghi rõ lý do nhập/xuất/điều chỉnh..."
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
            />
          </div>
          <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8 }}>
            <button type="submit" className="btn-primary">
              Lưu giao dịch
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => setSelected(null)}
            >
              Hủy
            </button>
          </div>
        </form>
      )}

      <div
        className="card"
        tabIndex={0}
        role="region"
        aria-label="Bảng tồn kho có thể cuộn ngang"
        style={{ padding: 16, overflowX: "auto" }}
      >
        {loading ? (
          <div style={{ padding: 20, color: "#627d98" }}>Đang tải...</div>
        ) : items.length === 0 ? (
          <div style={{ padding: 20, color: "#627d98" }}>
            Không có dữ liệu tồn kho.
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Biến thể / SKU</th>
                <th>Sản phẩm</th>
                <th>Tồn</th>
                <th>Đang giữ</th>
                <th>Khả dụng</th>
                <th>Tối thiểu</th>
                <th>Cảnh báo</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => {
                const available = Math.max(
                  0,
                  i.quantity - (i.reserved_quantity || 0),
                );
                return (
                  <tr key={i.id}>
                    <td>
                      <code>{i.variant?.sku || i.variant_id}</code>
                      {i.variant?.name && (
                        <div style={{ fontSize: 12, color: "#627d98" }}>
                          {i.variant.name}
                        </div>
                      )}
                    </td>
                    <td>{i.variant?.product?.name || "-"}</td>
                    <td style={{ fontWeight: 700 }}>{i.quantity}</td>
                    <td>{i.reserved_quantity || 0}</td>
                    <td>{available}</td>
                    <td>{i.min_stock}</td>
                    <td>
                      {i.quantity <= i.min_stock ? (
                        <span
                          className="badge"
                          style={{ background: "#fdeeee", color: "#c53030" }}
                        >
                          Sắp hết
                        </span>
                      ) : (
                        <span
                          className="badge"
                          style={{ background: "#e8f8ef", color: "#2f855a" }}
                        >
                          Ổn
                        </span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ padding: "6px 10px", fontSize: 13 }}
                        onClick={() => {
                          setSelected(i);
                          setTxType("import");
                          setTxQty("1");
                          setTxNote("");
                        }}
                      >
                        Nhập / Xuất
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <form
        onSubmit={submitStocktaking}
        className="card"
        style={{
          padding: 16,
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
          gap: 12,
        }}
      >
        <div style={{ gridColumn: "1 / -1" }}>
          <h2 style={{ margin: 0, fontSize: 18, color: "#102A43" }}>
            Tạo phiếu kiểm kê nhanh
          </h2>
        </div>
        <div>
          <label className="label">Biến thể</label>
          <select
            className="input"
            style={{ fontSize: 16 }}
            required
            value={stocktakeVariantId}
            onChange={(e) => setStocktakeVariantId(e.target.value)}
          >
            <option value="">Chọn biến thể...</option>
            {items.map((i) => (
              <option key={i.variant_id} value={i.variant_id}>
                {i.variant?.product?.name} ({i.variant?.sku}) — Tồn:{" "}
                {i.quantity}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Số lượng đếm thực tế</label>
          <input
            className="input"
            style={{ fontSize: 16 }}
            type="number"
            min="0"
            required
            value={stocktakeCounted}
            onChange={(e) => setStocktakeCounted(e.target.value)}
          />
        </div>
        <div>
          <label className="label">Ghi chú kiểm kê</label>
          <input
            className="input"
            style={{ fontSize: 16 }}
            value={stocktakeNote}
            onChange={(e) => setStocktakeNote(e.target.value)}
            placeholder="Kiểm kê định kỳ..."
          />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <button type="submit" className="btn-primary">
            Tạo phiếu kiểm kê
          </button>
        </div>
      </form>

      <div
        className="card"
        tabIndex={0}
        role="region"
        aria-label="Phiếu kiểm kê kho"
        style={{ padding: 16, overflowX: "auto" }}
      >
        <h2 style={{ margin: "0 0 12px", fontSize: 18, color: "#102A43" }}>
          Phiếu kiểm kê gần đây
        </h2>
        {stocktakings.length === 0 ? (
          <div style={{ color: "#627d98" }}>Chưa có phiếu kiểm kê.</div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Mã phiếu</th>
                <th>Trạng thái</th>
                <th>Chi tiết lệch</th>
                <th>Người tạo</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {stocktakings.map((s) => (
                <tr key={s.id}>
                  <td>
                    <code>{s.code}</code>
                  </td>
                  <td>{s.status === "completed" ? "Hoàn tất" : "Nháp"}</td>
                  <td>
                    {s.items
                      .map(
                        (it) =>
                          `${it.variant?.sku || it.variant_id}: ${it.system_qty}→${it.counted_qty} (${it.difference >= 0 ? "+" : ""}${it.difference})`,
                      )
                      .join(", ")}
                  </td>
                  <td>{s.creator?.name || "-"}</td>
                  <td>
                    {s.status === "draft" && (
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ padding: "5px 10px", fontSize: 13 }}
                        onClick={async () => {
                          setError("");
                          setNotice("");
                          try {
                            await completeStocktaking(s.id);
                            setNotice(`Đã hoàn tất kiểm kê ${s.code}.`);
                            await load();
                          } catch (err: unknown) {
                            const msg =
                              (
                                err as {
                                  response?: { data?: { message?: string } };
                                }
                              )?.response?.data?.message ||
                              "Không thể hoàn tất kiểm kê.";
                            setError(msg);
                          }
                        }}
                      >
                        Hoàn tất
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div
        className="card"
        tabIndex={0}
        role="region"
        aria-label="Lịch sử giao dịch kho"
        style={{ padding: 16, overflowX: "auto" }}
      >
        <h2 style={{ margin: "0 0 12px", fontSize: 18, color: "#102A43" }}>
          Lịch sử giao dịch kho
        </h2>
        {transactions.length === 0 ? (
          <div style={{ color: "#627d98" }}>Chưa có giao dịch kho nào.</div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Sản phẩm / SKU</th>
                <th>Loại</th>
                <th>Thay đổi</th>
                <th>Trước → Sau</th>
                <th>Lý do</th>
                <th>Người thực hiện</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td>{new Date(t.created_at).toLocaleString("vi-VN")}</td>
                  <td>
                    {t.variant?.product?.name || "-"}{" "}
                    <code>{t.variant?.sku}</code>
                  </td>
                  <td>{t.type}</td>
                  <td style={{ fontWeight: 700 }}>
                    {t.quantity > 0 ? `+${t.quantity}` : t.quantity}
                  </td>
                  <td>
                    {t.quantity_before ?? "-"} → {t.quantity_after ?? "-"}
                  </td>
                  <td>{t.note || "-"}</td>
                  <td>{t.performer?.name || "Hệ thống"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
