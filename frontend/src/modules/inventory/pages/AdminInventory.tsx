import { useEffect, useState } from "react";
import { api } from "../../../services/api";

export function AdminInventory() {
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    api
      .get("/admin/inventory?per_page=30")
      .then((r) => setItems(r.data.data || []));
  }, []);

  return (
    <div>
      <h1 style={{ margin: "0 0 16px", color: "#102A43" }}>Tồn kho</h1>

      <div
        className="card"
        tabIndex={0}
        role="region"
        aria-label="Bảng dữ liệu có thể cuộn ngang"
        style={{ padding: 16, overflowX: "auto" }}
      >
        <table className="table">
          <thead>
            <tr>
              <th>Biến thể</th>
              <th>Sản phẩm</th>
              <th>Tồn</th>
              <th>Tối thiểu</th>
              <th>Cảnh báo</th>
            </tr>
          </thead>

          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                <td>{i.variant_id}</td>
                <td>{i.variant?.product?.name || "-"}</td>
                <td style={{ fontWeight: 700 }}>{i.quantity}</td>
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
