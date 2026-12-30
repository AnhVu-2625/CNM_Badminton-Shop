import { Star } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { checkoutPath } from "../../cart-checkout/services/cartLogic";
import { api } from "../../../services/api";
import { money } from "../../../shared/ui/format";
import { isVideoMedia } from "../../../shared/media";
import type { Product } from "../../../types/index";
import { ProductReviewsSection } from "../../reviews/components/ProductReviewsSection";
import type { RatingSummary } from "../../reviews/services/reviewsApi";
import "../catalog-extra.css";
import { ModernProductCard } from "../components/ProductCard";
import { ProductIllustration } from "../components/ProductIllustration";
import {
  extractCatalogError,
  fetchProductDetail,
  formatSpecLabel,
} from "../services/catalogApi";

import { ProductTools } from "../../badminton-utilities/components/ProductTools";
import type { Selection } from "../../badminton-utilities/services/shared";

export function ProductDetail() {
  const navigate = useNavigate();
  const { slug = "" } = useParams();
  const [searchParams] = useSearchParams();
  const requestedVariant = Number(searchParams.get("variant"));
  const [p, setP] = useState<Product | null>(null);
  const [ratingSummary, setRatingSummary] = useState<RatingSummary | null>(
    null,
  );
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadErr, setLoadErr] = useState("");

  const [variantId, setVariantId] = useState<number | null>(null);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [qty, setQty] = useState(1);
  const [stringing, setStringing] = useState<Selection>();
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState("");
  const [cartErr, setCartErr] = useState("");

  const loadProduct = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    setLoadErr("");
    setMsg("");
    setCartErr("");
    try {
      const res = await fetchProductDetail(slug);
      setP(res.product);
      setStringing(undefined);
      setRatingSummary(res.ratingSummary);
      setRelated(res.related);
      setVariantId(res.product?.variants?.find((item) => item.id === requestedVariant)?.id
        ?? res.product?.variants?.find((item) => (item.inventory?.quantity ?? 0) > 0)?.id
        ?? res.product?.variants?.[0]?.id ?? null);
      setQty(1);
      setActiveImageIdx(0);
      setFailedImages({});
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response
        ?.status;
      if (status === 404) {
        setNotFound(true);
      } else {
        setLoadErr(
          extractCatalogError(err, "Không thể tải chi tiết sản phẩm."),
        );
      }
      setP(null);
    } finally {
      setLoading(false);
    }
  }, [slug, requestedVariant]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const gallery = useMemo(() => {
    if (!p) return [];
    const list = [...(p.images || [])].filter((image) => /^https?:\/\/|^\//.test(image.path)).sort(
      (a, b) => Number(b.is_primary) - Number(a.is_primary),
    );
    if (p.thumbnail && !list.some((img) => img.path === p.thumbnail)) {
      list.unshift({ id: 0, path: p.thumbnail, is_primary: true });
    }
    return list;
  }, [p]);

  const activeImage = gallery[activeImageIdx];
  const canRenderMedia =
    Boolean(activeImage?.path) &&
    /^https?:\/\/|^\//.test(activeImage.path) &&
    !failedImages[activeImage.path];

  const v = p?.variants?.find((x) => x.id === variantId) || p?.variants?.[0];
  const stockQty = v?.inventory?.quantity ?? 0;

  const add = async (checkout = false) => {
    if (!variantId || stockQty <= 0 || adding) return;
    if (!Number.isInteger(qty) || qty < 1 || qty > stockQty) {
      setCartErr("Số lượng phải là số nguyên từ 1 đến " + stockQty + ".");
      return;
    }
    setAdding(true);
    setMsg("");
    setCartErr("");
    try {
      await api.post("/cart/items", { variant_id: variantId, quantity: qty, stringing });
      const r = await api.get("/cart");
      if (r.data?.cart_token) {
        localStorage.setItem("cart_token", r.data.cart_token);
      }
      window.dispatchEvent(new Event("shop-cart-change"));
      if (checkout) {
        navigate(checkoutPath([variantId]));
        return;
      }
      setMsg("Đã thêm vào giỏ hàng.");
    } catch (err) {
      setCartErr(extractCatalogError(err, "Không thể thêm vào giỏ hàng."));
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return (
      <div className="container-page" style={{ padding: 28 }}>
        Đang tải thông tin sản phẩm...
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="container-page" style={{ padding: 36, textAlign: "center" }}>
        <h1 style={{ color: "#102A43" }}>
          Sản phẩm không tồn tại hoặc đã ngừng kinh doanh
        </h1>
        <p style={{ color: "#52606d" }}>
          Sản phẩm này hiện không có trên cửa hàng công khai.
        </p>
        <Link to="/products" className="btn-primary">
          Quay lại danh sách sản phẩm
        </Link>
      </div>
    );
  }

  if (loadErr || !p) {
    return (
      <div className="container-page" style={{ padding: 36, textAlign: "center" }}>
        <h2 style={{ color: "#102A43" }}>{loadErr || "Không tải được sản phẩm."}</h2>
        <button type="button" className="btn-primary" onClick={loadProduct}>
          Thử lại
        </button>
      </div>
    );
  }

  const specEntries = p.specs
    ? Object.entries(p.specs).filter(
        ([k, val]) => k !== "category" && val !== null && val !== undefined && String(val).trim() !== "",
      )
    : [];

  return (
    <div className="container-page product-detail-page">
      <nav className="product-breadcrumb" aria-label="Đường dẫn trang">
        <Link to="/">Trang chủ</Link><span>/</span><Link to="/products">Cửa hàng</Link><span>/</span><span aria-current="page">{p.name}</span>
      </nav>
      <div className="product-detail-grid">
        <div>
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
            {canRenderMedia ? (
              isVideoMedia(activeImage.path) ? (
                <video
                  src={activeImage.path}
                  controls
                  playsInline
                  preload="metadata"
                  aria-label={`Video giới thiệu ${p.name}`}
                  style={{ maxHeight: 420, maxWidth: "100%", borderRadius: 12 }}
                  onError={() =>
                    setFailedImages((prev) => ({
                      ...prev,
                      [activeImage.path]: true,
                    }))
                  }
                />
              ) : (
                <img
                  src={activeImage.path}
                  alt={p.name}
                  style={{ maxHeight: 340, maxWidth: "100%", objectFit: "contain" }}
                  onError={() =>
                    setFailedImages((prev) => ({
                      ...prev,
                      [activeImage.path]: true,
                    }))
                  }
                />
              )
            ) : (
              <ProductIllustration product={p} />
            )}
          </div>

          {gallery.length > 1 && (
            <div className="catalog-gallery-thumbs" aria-label="Thư viện ảnh và video sản phẩm">
              {gallery.map((img, idx) => {
                const isHttp = /^https?:\/\/|^\//.test(img.path);
                return (
                  <button
                    key={`${img.id}-${idx}`}
                    type="button"
                    className={`catalog-thumb-btn ${
                      idx === activeImageIdx ? "active" : ""
                    }`}
                    onClick={() => setActiveImageIdx(idx)}
                  >
                    {isHttp && !failedImages[img.path] && isVideoMedia(img.path) ? (
                      <span className="catalog-video-thumb" aria-label="Video sản phẩm">
                        ▶ Video
                      </span>
                    ) : isHttp && !failedImages[img.path] ? (
                      <img
                        src={img.path}
                        alt={`${p.name} ảnh ${idx + 1}`}
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [img.path]: true,
                          }))
                        }
                      />
                    ) : (
                      <span>Ảnh {idx + 1}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <div style={{ color: "#087E8B", fontWeight: 700 }}>
            {p.brand?.name} / {p.category?.name}
          </div>

          <h1 style={{ margin: "8px 0", color: "#102A43" }}>{p.name}</h1>

          {ratingSummary && (
            <a href="#product-reviews" className="catalog-rating-chip">
              <Star size={14} fill="#f59e0b" color="#f59e0b" />
              <span>
                {ratingSummary.count > 0
                  ? `${ratingSummary.average.toFixed(1)} / 5 (${ratingSummary.count} đánh giá)`
                  : "Chưa có đánh giá"}
              </span>
            </a>
          )}

          <div
            style={{
              fontSize: 30,
              fontWeight: 800,
              color: "#102A43",
              margin: "10px 0",
              fontVariantNumeric: "tabular-nums",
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
                  type="button"
                  onClick={() => {
                    setVariantId(x.id); setCartErr(""); setMsg("");
                    const nextStock = x.inventory?.quantity ?? 0;
                    setQty((prev) =>
                      nextStock > 0 ? Math.min(prev, nextStock) : 1,
                    );
                    const matchedIdx = gallery.findIndex(
                      (img) =>
                        (img as { variant_id?: number | null }).variant_id ===
                        x.id,
                    );
                    if (matchedIdx >= 0) setActiveImageIdx(matchedIdx);
                  }}
                  aria-pressed={variantId === x.id}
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
              flexWrap: "wrap",
            }}
          >
            <div className="label" style={{ margin: 0 }}>
              Số lượng
            </div>

            <input
              className="input"
              type="number"
              aria-label="Số lượng sản phẩm"
              step={1}
              min={1}
              max={Math.max(1, stockQty)}
              value={qty}
              onChange={(e) => setQty(Math.min(Math.max(1, stockQty), Math.max(1, Math.floor(Number(e.target.value) || 1))))}
              style={{ width: 100 }}
            />

            <span
              style={{
                color: stockQty > 0 ? "#066570" : "#b42318",
                fontWeight: 600,
                fontSize: 14,
              }}
            >
              {stockQty > 0 ? `Còn ${stockQty} sản phẩm` : "Tạm hết hàng"}
            </span>
          </div>

          {variantId && <ProductTools product={p} variantId={variantId} qty={qty} selection={stringing} onChange={setStringing} />}
          <div className="product-purchase-actions">
            <button
              type="button"
              className="btn-primary"
              disabled={adding || !variantId || stockQty <= 0}
              onClick={() => void add(true)}
            >
              {adding ? "Đang xử lý..." : "Mua ngay"}
            </button>
            <button
              type="button"
              className="btn-outline"
              disabled={adding || !variantId || stockQty <= 0}
              onClick={() => void add()}
            >
              {stockQty <= 0
                ? "Hết hàng"
                : adding
                  ? "Đang thêm..."
                  : "Thêm vào giỏ hàng"}
            </button>

            <Link to="/cart" className="btn-outline">
              Xem giỏ hàng
            </Link>
            <a
              href="#product-reviews"
              className="btn-outline"
              aria-label="Xem đánh giá sản phẩm"
            >
              <Star size={15} aria-hidden="true" />
              Xem đánh giá ({ratingSummary?.count ?? 0})
            </a>
          </div>

          {msg && (
            <div role="status" style={{ marginTop: 12, color: "#087E8B", fontWeight: 600 }}>
              {msg}
            </div>
          )}
          {cartErr && (
            <div role="alert" style={{ marginTop: 12, color: "#b42318", fontWeight: 600 }}>
              {cartErr}
            </div>
          )}

          {specEntries.length > 0 && (
            <div className="catalog-specs-card">
              <h3>Thông số kỹ thuật</h3>
              <div className="catalog-specs-grid">
                {specEntries.map(([key, val]) => (
                  <div key={key} className="catalog-spec-item">
                    <span className="catalog-spec-label">
                      {formatSpecLabel(key)}
                    </span>
                    <span className="catalog-spec-val">{String(val)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ProductReviewsSection
        productId={p.id}
        productSlug={p.slug}
        initialSummary={ratingSummary}
      />

      {related.length > 0 && (
        <section className="catalog-related-section">
          <h2>Sản phẩm liên quan</h2>
          <div className="modern-product-grid">
            {related.map((item) => (
              <ModernProductCard key={item.id} p={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
