import { useEffect, useState } from "react";
import { ProductTools } from "../../badminton-utilities/components/ProductTools";
import { problem, type Selection } from "../../badminton-utilities/services/shared";
import { demoMode } from "../../../services/demo";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ProductIllustration } from "../components/ProductIllustration";
import { api } from "../../../services/api";
import type { Product } from "../../../types/index";

import { money } from "../../../shared/ui/format";
export function ProductDetail() {
  const [params]=useSearchParams();
  const requested=Number(params.get("variant"));
  const { slug = "" } = useParams();
  const [p, setP] = useState<Product | null>(null);
  const [variantId, setVariantId] = useState<number | null>(null);
  const [selection, setSelection] = useState<Selection>();
  const [adding, setAdding] = useState(false);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/products/${slug}`, { signal: controller.signal }).then((r) => {
      if (controller.signal.aborted) return;
      setSelection(undefined);
      setMsg("");
      setP(r.data.data);
      setVariantId(r.data.data.variants?.find((item:{id:number})=>item.id===requested)?.id || r.data.data.variants?.[0]?.id || null);
    }).catch((error) => {
      if (!controller.signal.aborted) setMsg(problem(error));
    });
    return () => controller.abort();
  }, [slug, requested]);

  const add = async () => {
    if (!variantId) return;
    setAdding(true);
    try {
      const r = await api.post("/cart/items", { variant_id: variantId, quantity: qty, stringing: selection });
      if (r.data.cart_token && !localStorage.getItem("token")) localStorage.setItem("cart_token", r.data.cart_token);
      window.dispatchEvent(new Event("shop-cart-change"));
      setMsg("Đã thêm vào giỏ hàng.");
    } catch (error) {
      setMsg(problem(error));
    } finally {
      setAdding(false);
    }
  };

  if (!p || p.slug !== slug && String(p.id) !== slug)
    return (
      <div className="container-page" style={{ padding: 28 }}>
        {msg || "Đang tải..."}
      </div>
    );

  const v = p.variants?.find((x) => x.id === variantId) || p.variants?.[0];

  return (
    <div className="container-page" style={{ padding: "28px 20px" }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,300px),1fr))",
          gap: 28,
        }}
      >
        <div
          className="card detail-illustration"
          style={{
            padding: 24,
            minHeight: 360,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "linear-gradient(180deg,#f8fafc,#eef4f8)",
          }}
        >
          <ProductIllustration product={p} />
        </div>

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

          {!demoMode && variantId && (
            <ProductTools key={p.id} product={p} variantId={variantId} qty={qty}
              selection={selection} onChange={setSelection} />
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <button className="btn-primary" disabled={adding} onClick={add}>
              Thêm vào giỏ hàng
            </button>

            <Link to="/cart" className="btn-outline">
              Xem giỏ hàng
            </Link>
          </div>

          {msg && (
            <div style={{ marginTop: 12, color: "#087E8B", fontWeight: 600 }}>
              {msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
