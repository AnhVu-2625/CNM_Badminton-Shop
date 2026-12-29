import { ServiceLine } from "../../badminton-utilities/components/OrderTools";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../../services/api";
import type { Cart } from "../../../types/index";

import { money } from "../../../shared/ui/format";
export function CartPage() {
  const [cart, setCart] = useState<Cart | null>(null);
  const nav = useNavigate();

  const load = () =>
    api.get("/cart").then((r) => {
      setCart(r.data.data);
      if (r.data.cart_token)
        localStorage.setItem("cart_token", r.data.cart_token);
    });

  useEffect(() => {
    load();
  }, []);

  const upd = async (id: number, quantity: number) => {
    await api.patch(`/cart/items/${id}`, { quantity });
    load();
  };

  const del = async (id: number) => {
    await api.delete(`/cart/items/${id}`);
    load();
  };

  const total = (cart?.items || []).reduce(
    (s, i) => s + Number(i.unit_price) * i.quantity,
    0,
  );

  return (
    <div className="container-page" style={{ padding: "28px 20px" }}>
      <h1 style={{ color: "#102A43" }}>Giỏ hàng</h1>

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
              <th>Sản phẩm</th>
              <th>Đơn giá</th>
              <th>SL</th>
              <th>Thành tiền</th>
              <th></th>
            </tr>
          </thead>

          <tbody>
            {(cart?.items || []).map((i) => (
              <tr key={i.id}>
                <td>
                  <div style={{ fontWeight: 600 }}>
                    {i.variant?.product?.name}
                  </div>
                  <div style={{ fontSize: 12, color: "#627d98" }}>
                    {i.variant?.name || i.variant?.sku}
                    <ServiceLine value={i.stringing} />
                  </div>
                </td>
                <td>{money(i.unit_price)}</td>

                <td>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    value={i.quantity}
                    onChange={(e) => upd(i.id, Number(e.target.value) || 1)}
                    style={{ width: 80 }}
                  />
                </td>

                <td style={{ fontWeight: 700 }}>
                  {money(Number(i.unit_price) * i.quantity)}
                </td>
                <td>
                  <button className="btn-outline" onClick={() => del(i.id)}>
                    Xóa
                  </button>
                </td>
              </tr>
            ))}

            {(!cart?.items || cart.items.length === 0) && (
              <tr>
                <td colSpan={5} style={{ padding: 24, color: "#627d98" }}>
                  Giỏ hàng đang trống.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: 18,
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <Link to="/products" className="btn-outline">
          Tiếp tục mua sắm
        </Link>

        <div
          className="card"
          style={{ padding: 18, minWidth: 0, width: "min(100%, 340px)" }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 8,
            }}
          >
            <span>Tạm tính</span>
            <b>{money(total)}</b>
          </div>

          <button
            className="btn-primary"
            style={{ width: "100%", marginTop: 10 }}
            disabled={!cart?.items?.length}
            onClick={() => nav("/checkout")}
          >
            Tiến hành đặt hàng
          </button>
        </div>
      </div>
    </div>
  );
}
