import { EmployeeProducts } from "../../product-approvals/pages/EmployeeProducts";
import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import type { Product } from "../../../types/index";

import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
export function AdminProducts() {
  const { user } = useAuth();
  if (!user?.roles.includes("ADMIN")) return <EmployeeProducts />;
  return <AdminCatalog />;
}

function AdminCatalog() {

  const [items, setItems] = useState<Product[]>([]);
  const [form, setForm] = useState<any>({
    name: "",
    sku: "",
    category_id: 1,
    brand_id: 1,
    base_price: 0,
    status: "active",
    short_description: "",
  });

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = () =>
    api
      .get("/admin/products?per_page=20")
      .then((r) => setItems(r.data.data || []));

  useEffect(() => {
    load();
  }, []);

  const submit = async (e: any) => {
    e.preventDefault();
    setErr("");
    setMsg("");

    try {
      const payload = {
        ...form,
        base_price: Number(form.base_price),
        category_id: Number(form.category_id),
        brand_id: Number(form.brand_id),
        variants: [
          {
            sku: form.sku + "-STD",
            name: "Mặc định",
            price: Number(form.base_price),
            quantity: 10,
          },
        ],
      };

      const r = await api.post("/admin/products", payload);
      setMsg(r.data.message);
      setForm({
        name: "",
        sku: "",
        category_id: 1,
        brand_id: 1,
        base_price: 0,
        status: "active",
        short_description: "",
      });
      load();
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Có lỗi xảy ra");
    }
  };

  const remove = async (id: number) => {
    if (!confirm("Xóa/ngừng kinh doanh sản phẩm này?")) return;
    const r = await api.delete(`/admin/products/${id}`);
    setMsg(r.data.message);
    load();
  };

  return (
    <div>
      <h1 style={{ margin: "0 0 16px", color: "#102A43" }}>Quản lý sản phẩm</h1>

      <div className="card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ fontWeight: 800, marginBottom: 10 }}>
          Thêm sản phẩm (áp dụng ngay)
        </div>

        <form
          onSubmit={submit}
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
            gap: 10,
          }}
        >
          <input
            className="input"
            placeholder="Tên sản phẩm"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />

          <input
            className="input"
            placeholder="SKU"
            value={form.sku}
            onChange={(e) => setForm({ ...form, sku: e.target.value })}
            required
          />

          <input
            className="input"
            placeholder="Giá"
            type="number"
            value={form.base_price}
            onChange={(e) => setForm({ ...form, base_price: e.target.value })}
            required
          />

          <input
            className="input"
            placeholder="Category ID"
            value={form.category_id}
            onChange={(e) => setForm({ ...form, category_id: e.target.value })}
          />

          <input
            className="input"
            placeholder="Brand ID"
            value={form.brand_id}
            onChange={(e) => setForm({ ...form, brand_id: e.target.value })}
          />

          <input
            className="input"
            placeholder="Mô tả ngắn"
            value={form.short_description}
            onChange={(e) =>
              setForm({ ...form, short_description: e.target.value })
            }
          />

          <button className="btn-primary" type="submit">
            Lưu sản phẩm
          </button>
        </form>

        {msg && <div style={{ marginTop: 10, color: "#087E8B" }}>{msg}</div>}
        {err && <div style={{ marginTop: 10, color: "#c0392b" }}>{err}</div>}
      </div>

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
              <th>ID</th>
              <th>Tên</th>
              <th>SKU</th>
              <th>Giá</th>
              <th>Trạng thái</th>
              <th></th>
            </tr>
          </thead>

          <tbody>
            {items.map((p) => (
              <tr key={p.id}>
                <td>{p.id}</td>
                <td style={{ fontWeight: 600 }}>{p.name}</td>
                <td>{p.sku}</td>
                <td>{money(p.base_price)}</td>
                <td>
                  <span
                    className="badge"
                    style={{ background: "#eef6ff", color: "#2b6cb0" }}
                  >
                    {p.status}
                  </span>
                </td>
                <td>
                  <button className="btn-outline" onClick={() => remove(p.id)}>
                    Xóa/Ngừng bán
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
