import { ArrowDownLeft, ShieldCheck } from "lucide-react";
import "../../../shared/styles/management.css";
import { useManagement } from "../../../shared/management/context";
export function InventoryPanel() {
  const {
    admin,
    searchBox,
    state,
    matches,
    setSelected,
    setStockChange,
    setStockReason,
    setModal,
  } = useManagement();
  return (
    <>
      <section className="mg-card">
        {!admin && (
          <div className="mg-info">
            <ShieldCheck size={17} /> Quyền demo: xem tồn kho và nhập hàng. Điều
            chỉnh giảm tồn thuộc Admin.
          </div>
        )}
        {searchBox("Tìm sản phẩm trong kho")}
        <div className="mg-table-scroll">
          <table className="mg-table">
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th>Mã SKU</th>
                <th>Tồn kho</th>
                <th>Cảnh báo</th>
                <th>Giao dịch kho</th>
              </tr>
            </thead>
            <tbody>
              {state.products
                .filter((p) => matches(p.name + p.sku))
                .map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.name}</strong>
                    </td>
                    <td>{p.sku}</td>
                    <td className="mg-large-number">{p.stock}</td>
                    <td>
                      <span
                        className={
                          "mg-badge " +
                          (p.stock <= 5 ? "status-rejected" : "status-approved")
                        }
                      >
                        {p.stock <= 5 ? "Cần bổ sung" : "Ổn định"}
                      </span>
                    </td>
                    <td>
                      <button
                        className="mg-text-button"
                        onClick={() => {
                          setSelected(p.id);
                          setStockChange("1");
                          setStockReason("");
                          setModal("stock");
                        }}
                      >
                        <ArrowDownLeft size={15} />
                        {admin ? "Nhập / điều chỉnh" : "Nhập hàng"}
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="mg-card mg-spaced">
        <div className="mg-card-heading">
          <h2>Lịch sử giao dịch kho</h2>
        </div>
        {state.logs
          .filter((l) => l.text.includes("kho"))
          .slice(0, 8)
          .map((l) => (
            <div className="mg-activity" key={l.id}>
              <span />
              <div>
                <strong>{l.text}</strong>
                <small>
                  {l.actor} · {new Date(l.date).toLocaleString("vi-VN")}
                </small>
              </div>
            </div>
          ))}
        {!state.logs.some((l) => l.text.includes("kho")) && (
          <div className="mg-empty">
            Thử nhập hàng để xem lịch sử thao tác tại đây.
          </div>
        )}
      </section>
    </>
  );
}
