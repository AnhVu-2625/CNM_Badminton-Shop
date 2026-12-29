import { useState } from "react";
import { AdminPage, Choice, ExportButton, ListState, Pills, SearchBox, Stats, Tag, Thumb } from "../../../shared/admin/AdminKit";
import alertAmberIcon from "../../../shared/admin/icons/alert-amber.svg";
import alertRedIcon from "../../../shared/admin/icons/alert-red.svg";
import checkIcon from "../../../shared/admin/icons/check-green.svg";
import filterIcon from "../../../shared/admin/icons/filter.svg";
import listIcon from "../../../shared/admin/icons/list-grey.svg";
import plusIcon from "../../../shared/admin/icons/plus.svg";
import { saveCsv, useAdminList } from "../../../shared/admin/useAdminList";
import { useLookups } from "../../../shared/admin/useLookups";
import { ReceiptDialog } from "../components/ReceiptDialog";
import { CorrectionDialog, StockDialog } from "../components/StockDialogs";
import type { StockItem, StockPage } from "../services/stockApi";
import { sellable, stockState } from "../services/stockLogic";

export function AdminInventory() {
  const list = useAdminList<StockItem, StockPage>("/admin/inventory", "per_page=10");
  const { params, filter, result, search, setSearch } = list;
  const { categories } = useLookups();
  const [receiving, setReceiving] = useState<StockItem | "new" | null>(null);
  const [viewing, setViewing] = useState<StockItem | null>(null);
  const [correcting, setCorrecting] = useState<StockItem | null>(null);
  const [notice, setNotice] = useState("");
  const counts = result?.counts ?? {};
  const canReceive = !!result?.can_receive;

  const save = async () => saveCsv("ton-kho", [
    ["Mã SKU", "Sản phẩm", "Phân loại", "Danh mục", "Trong kho", "Đang giữ", "Khả dụng", "Ngưỡng an toàn", "Trạng thái"],
    ...(await list.all()).map((i) => [i.variant.sku, i.variant.product.name, i.variant.name, i.variant.product.category?.name, i.quantity, i.reserved_quantity, sellable(i), i.min_stock, stockState(i).label]),
  ]);

  return (
    <AdminPage
      title="Tồn kho"
      actions={<>
        <ExportButton label="Xuất tồn kho" run={save} />
        {canReceive && <button type="button" className="ak-button is-primary" onClick={() => setReceiving("new")}><img src={plusIcon} alt="" />Tạo phiếu nhập</button>}
      </>}
    >
      <Stats items={[
        { label: "Mã đang theo dõi", value: result?.summary.all, unit: "SKU", icon: listIcon, tone: "grey" },
        { label: "Đủ tồn", value: result?.summary.ok, unit: "SKU", icon: checkIcon, tone: "green" },
        { label: "Dưới ngưỡng", value: result?.summary.low, unit: "SKU", icon: alertAmberIcon, tone: "amber" },
        { label: "Hết hàng", value: result?.summary.out, unit: "SKU", icon: alertRedIcon, tone: "red" },
      ]} />
      {notice && <p className="ak-ok" role="status">{notice}</p>}
      <section className="ak-card" aria-label="Danh sách tồn kho">
        <div className="ak-title">
          <h2>Tồn kho sản phẩm</h2>
          <p>Nhập thêm hàng, hoặc sửa số lượng khi kho thực tế khác hệ thống.</p>
          <Pills label="Lọc theo mức tồn" value={params.get("state") || (params.get("low") ? "low" : "")} onChange={(state) => filter({ state, low: "" })} items={[
            { id: "", label: "Tất cả", count: counts.all },
            { id: "low", label: "Dưới ngưỡng", count: counts.low },
            { id: "ok", label: "Đủ tồn", count: counts.ok },
            { id: "out", label: "Hết hàng", count: counts.out },
          ]} />
        </div>
        <div className="ak-tools">
          <SearchBox value={search} onChange={setSearch} placeholder="Tìm sản phẩm hoặc SKU…" />
          <Choice label="Danh mục" icon={filterIcon} value={params.get("category") || ""} onChange={(category) => filter({ category })} options={[["", "Tất cả danh mục"], ...categories.map((c): [string, string] => [c.slug, c.name])]} />
          <Choice label="Sắp xếp" value={params.get("sort") || ""} onChange={(sort) => filter({ sort })} options={[["", "Ưu tiên tồn thấp"], ["name", "Tên A–Z"], ["updated", "Mới cập nhật"]]} />
        </div>
        <ListState list={list} unit="SKU" empty="Chưa có mã nào trong kho.">
          <div className="ak-scroll" tabIndex={0} role="region" aria-label="Bảng tồn kho, cuộn ngang được">
            <table className="ak-table">
              <thead><tr><th>Sản phẩm / Mã SKU</th><th>Trong kho</th><th>Khả dụng</th><th>Ngưỡng an toàn</th><th>Đang giữ cho đơn</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
              <tbody>
                {result?.data.map((item) => {
                  const state = stockState(item);
                  const { product } = item.variant;
                  return (
                    <tr key={item.id} className={state.low ? "is-new" : undefined}>
                      <td><span className="ak-item"><Thumb product={product} /><span><strong>{product.name}</strong><small>{[item.variant.name, item.variant.sku].filter(Boolean).join(" • ")}</small></span></span></td>
                      <td>{item.quantity}</td>
                      <td className={state.low ? "is-low" : undefined}><strong>{sellable(item)}</strong></td>
                      <td>{item.min_stock}</td>
                      <td>{item.reserved_quantity}</td>
                      <td><Tag tone={state.tone}>{state.label}</Tag></td>
                      <td><span className="iv-actions">
                        {canReceive && <button type="button" className="ak-button is-small" aria-label={`Sửa số lượng ${product.name} ${item.variant.name ?? ""}`} onClick={() => setCorrecting(item)}>Sửa số lượng</button>}
                        {state.low && canReceive
                        ? <button type="button" className="ak-button is-primary is-small" aria-label={`Nhập thêm ${product.name} ${item.variant.name ?? ""}`} onClick={() => setReceiving(item)}>Nhập thêm</button>
                        : <button type="button" className="ak-button is-small" aria-label={`Chi tiết ${product.name} ${item.variant.name ?? ""}`} onClick={() => setViewing(item)}>Chi tiết</button>}
                      </span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </ListState>
      </section>
      {viewing && <StockDialog item={viewing} canReceive={canReceive} onClose={() => setViewing(null)} onReceive={() => { setReceiving(viewing); setViewing(null); }} onCorrect={() => { setCorrecting(viewing); setViewing(null); }} />}
      {correcting && <CorrectionDialog item={correcting} onClose={() => setCorrecting(null)} onSaved={(message) => { setCorrecting(null); setNotice(message); void list.load(); }} />}
      {receiving && <ReceiptDialog first={receiving === "new" ? null : receiving} onClose={() => setReceiving(null)} onSaved={(message) => { setReceiving(null); setNotice(message); void list.load(); }} />}
    </AdminPage>
  );
}
