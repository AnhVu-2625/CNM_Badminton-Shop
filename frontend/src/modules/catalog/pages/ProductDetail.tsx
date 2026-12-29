import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { DetailPhoto } from "../components/DetailPhoto";
import { api } from "../../../services/api";
import type { Product } from "../../../types/index";
import { addToCart, buyNow, toProblem } from "../../cart-checkout/services/cartApi";

import { money } from "../../../shared/ui/format";
export function ProductDetail() {
  const { slug = "" } = useParams();
  const [p, setP] = useState<Product | null>(null);
  const [variantId, setVariantId] = useState<number | null>(null);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api.get(`/products/${slug}`).then((r) => {
      const product: Product = r.data.data;
      // Shoe sizes were not all added in order.
      product.variants?.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "vi", { numeric: true }));
      setP(product);
      setVariantId(product.variants?.[0]?.id || null);
    });
  }, [slug]);

  const send = async (request: typeof addToCart, done: () => void) => {
    if (!variantId || busy) return;
    setBusy(true);
    setMsg("");
    setFailed(false);
    try {
      await request(variantId, qty);
      done();
    } catch (e) {
      setFailed(true);
      setMsg(toProblem(e).message);
    }
    setBusy(false);
  };
  const add = () => send(addToCart, () => setMsg("Đã thêm vào giỏ hàng."));
  const buy = () => send(buyNow, () => navigate("/checkout"));

  if (!p)
    return (
      <div className="container-page" style={{ padding: 28 }}>
        Đang tải...
      </div>
    );

  const v = p.variants?.find((x) => x.id === variantId) || p.variants?.[0];

  return (
    <div className="container-page" style={{ padding: "28px 20px" }}>
      <div className="detail-layout">
        <DetailPhoto product={p} />

        <div>
          <div style={{ color: "#087E8B", fontWeight: 700 }}>
            {p.brand?.name} / {p.category?.name}
          </div>

          <h1 style={{ margin: "8px 0", color: "#102A43" }}>{p.name}</h1>

          <div
            style={{
              fontSize: 30,
              fontWeight: 800,
              color: "#102A43",
              margin: "10px 0",
            }}
          >
            {money(v?.price ?? p.base_price)}
          </div>

          <p style={{ lineHeight: 1.8, color: "#52606d" }}>
            {p.description || p.short_description}
          </p>

          <div style={{ margin: "16px 0" }}>
            <div className="label">Chọn phiên bản</div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {p.variants?.map((x) => (
                <button
                  key={x.id}
                  onClick={() => setVariantId(x.id)}
                  className="btn-outline"
                  style={{
                    borderColor: variantId === x.id ? "#087E8B" : "#d7dde3",
                    background: variantId === x.id ? "#e8f6f7" : "white",
                  }}
                >
                  {x.name || x.sku} - {money(x.price)}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              gap: 10,
              alignItems: "center",
              margin: "18px 0",
            }}
          >
            <div className="label" style={{ margin: 0 }}>
              Số lượng
            </div>

            <input
              className="input"
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(Number(e.target.value) || 1)}
              style={{ width: 100 }}
            />

            <span style={{ color: "#627d98", fontSize: 14 }}>
              Tồn kho: {v?.inventory?.quantity ?? 0}
            </span>
          </div>

          <div style={{ display: "flex", gap: 12 }}>
            <button className="btn-primary" disabled={busy} onClick={add}>
              Thêm vào giỏ hàng
            </button>

            <button className="btn-outline" disabled={busy} onClick={buy}>
              Mua hàng
            </button>
          </div>

          {msg && (
            <div role={failed ? "alert" : "status"} style={{ marginTop: 12, color: failed ? "#b42318" : "#087E8B", fontWeight: 600 }}>
              {msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
