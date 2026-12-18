import { ChevronRight, Package, ShieldCheck } from "lucide-react";
import "../../../shared/styles/management.css";
import { useManagement } from "../../../shared/management/context";
import { money } from "../../../shared/management/ui";
export function ProductsPanel() {
  const { admin, searchBox, filteredProducts, openProduct, update } =
    useManagement();
  return (
    <section className="mg-card">
      {!admin && (
        <div className="mg-info">
          <ShieldCheck size={17} /> Nhân viên gửi đề xuất. Sản phẩm chỉ thay đổi
          sau khi Admin phê duyệt.
        </div>
      )}
      {searchBox("Tìm tên hoặc mã sản phẩm", [
        ["active", "Đang bán"],
        ["inactive", "Ngừng bán"],
      ])}
      <div className="mg-table-scroll">
        <table className="mg-table">
          <thead>
            <tr>
              <th>Sản phẩm</th>
              <th>Thương hiệu</th>
              <th>Giá bán</th>
              <th>Tồn kho</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filteredProducts.map((p) => (
              <tr key={p.id}>
                <td>
                  <div className="mg-product-cell">
                    <span className="mg-product-symbol">
                      <Package size={21} />
                    </span>
                    <div>
                      <strong>{p.name}</strong>
                      <small>{p.sku}</small>
                    </div>
                  </div>
                </td>
                <td>{p.brand}</td>
                <td>
                  <strong>{money(p.price)}</strong>
                </td>
                <td>{p.stock}</td>
                <td>
                  <span
                    className={
                      "mg-badge " +
                      (p.active ? "status-approved" : "status-cancelled")
                    }
                  >
                    {p.active ? "Đang bán" : "Ngừng bán"}
                  </span>
                </td>
                <td>
                  <button
                    className="mg-text-button"
                    onClick={() => openProduct(p)}
                  >
                    {admin ? "Chỉnh sửa" : "Đề xuất thay đổi"}
                    <ChevronRight size={14} />
                  </button>
                  {admin && (
                    <button
                      className="mg-text-button muted"
                      onClick={() =>
                        update(
                          (d) => {
                            const item = d.products.find((i) => i.id === p.id)!;
                            item.active = !item.active;
                          },
                          p.active
                            ? "Đã ngừng bán sản phẩm"
                            : "Đã mở bán sản phẩm",
                        )
                      }
                    >
                      {p.active ? "Ngừng bán" : "Mở bán"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!filteredProducts.length && (
              <tr>
                <td colSpan={6} className="mg-empty">
                  Không có sản phẩm phù hợp.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
