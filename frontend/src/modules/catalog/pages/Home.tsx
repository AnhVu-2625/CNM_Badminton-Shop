import {
  ArrowRight,
  ArrowUpRight,
  Headphones,
  PackageCheck,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../services/api";
import "../../../shared/styles/storefront.css";
import type { Product } from "../../../types/index";
import "../catalog-extra.css";
import { ProductArt } from "../components/Art";
import { ModernProductCard } from "../components/ProductCard";
import { ProductIllustration } from "../components/ProductIllustration";
import { Skeletons } from "../components/Skeletons";
import {
  type ShopInfo,
  fetchPublicBrands,
  fetchShopInfo,
} from "../services/catalogApi";
import { categories } from "../services/categories";
export function ModernHome() {
  const [items, setItems] = useState<Product[]>([]),
    [category, setCategory] = useState(""),
    [featuredOnly, setFeaturedOnly] = useState(false),
    [, setBrands] = useState<string[]>([
      "YONEX",
      "VICTOR",
      "LI-NING",
      "MIZUNO",
    ]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(false),
    [reload, setReload] = useState(0),
    [shopInfo, setShopInfo] = useState<ShopInfo | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchShopInfo()
      .then((info) => {
        if (mounted && info) setShopInfo(info);
      })
      .catch(() => {});
    fetchPublicBrands()
      .then((list) => {
        if (mounted && list.length > 0) {
          setBrands(list.slice(0, 6).map((b) => b.name.toUpperCase()));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    const params = new URLSearchParams({ per_page: "8", sort: "newest" });
    if (category) params.set("category", category);
    if (featuredOnly) params.set("featured", "1");
    api
      .get("/products?" + params.toString())
      .then((r) => {
        if (active) setItems(Array.isArray(r.data?.data) ? r.data.data : []);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, featuredOnly, reload]);

  return (
    <>
      <section className="container-page modern-hero">
        <div className="hero-panel">
          <div className="hero-text">
            <span className="hero-kicker">
              <span /> DỤNG CỤ CHO LỐI CHƠI CỦA BẠN
            </span>
            <h1>
              Đam mê dẫn lối.
              <br />
              <em>Bứt phá</em> trên sân.
            </h1>
            <p>
              Vợt, giày và phụ kiện cho mọi trình độ.
              <br />
              Chọn đúng dụng cụ. Tự tin ra sân.
            </p>
            <div className="hero-buttons">
              <Link className="shop-button lime" to="/products">
                Khám phá cửa hàng <ArrowUpRight size={18} />
              </Link>
              <Link
                className="hero-secondary"
                to="/products?category=vot-cau-long"
              >
                Tìm cây vợt của bạn <ArrowRight size={16} />
              </Link>
            </div>
          </div>
          <div className="hero-showcase">
            <div className="hero-court" />
            <div className="hero-racket-wrap">
              <ProductIllustration hero />
            </div>
          </div>
        </div>
      </section>

      <section className="container-page" id="shop-benefits">
        <div className="shop-benefits">
          {[
            {
              icon: ShieldCheck,
              title: "An tâm chọn lựa",
              text: "Thông số rõ ràng, tư vấn tận tâm",
            },
            {
              icon: Truck,
              title: "Giao hàng toàn quốc",
              text: "Miễn phí vận chuyển từ 1 triệu",
            },
            {
              icon: PackageCheck,
              title: "Đủ đồ cho mọi cuộc chơi",
              text: "Vợt, giày, quần áo và phụ kiện",
            },
            {
              icon: Headphones,
              title: "Luôn sẵn sàng hỗ trợ",
              text: "Đồng hành trước và sau mua hàng",
            },
          ].map((b) => (
            <div key={b.title}>
              <b.icon size={25} strokeWidth={1.5} />
              <div>
                <strong>{b.title}</strong>
                <span>{b.text}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page modern-section">
        <div className="modern-heading">
          <div>
            <span className="shop-eyebrow">CHỌN ĐỒ ĐÚNG CHẤT</span>
            <h2>
              Mọi thứ bạn cần để ra sân<span>.</span>
            </h2>
          </div>
          <Link to="/products" className="shop-text-link">
            Xem cửa hàng <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="modern-category-grid">
          {categories.map((c, i) => (
            <Link
              key={c.slug}
              to={"/products?category=" + c.slug}
              className={"modern-category-tile tile-" + i}
            >
              <span className="category-counter">0{i + 1}</span>
              <div className="category-art">
                <ProductArt
                  product={{
                    category: { slug: c.slug },
                    specs: { color: c.color },
                  }}
                />
              </div>
              <div className="category-tile-copy">
                <h3>{c.name}</h3>
                <span>{c.caption}</span>
                <ArrowUpRight size={18} />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="container-page modern-section">
        <div className="modern-heading product-section-heading">
          <div>
            <span className="shop-eyebrow">ĐƯỢC CHỌN CHO BẠN</span>
            <h2>
              Khám phá sản phẩm<span>.</span>
            </h2>
          </div>
          <div className="modern-tabs">
            {[
              { key: "newest", slug: "", featured: false, label: "Sản phẩm mới" },
              { key: "featured", slug: "", featured: true, label: "Nổi bật" },
              {
                key: "rackets",
                slug: "vot-cau-long",
                featured: false,
                label: "Vợt cầu lông",
              },
              {
                key: "shoes",
                slug: "giay-cau-long",
                featured: false,
                label: "Giày cầu lông",
              },
            ].map((t) => (
              <button
                key={t.key}
                className={
                  category === t.slug && featuredOnly === t.featured
                    ? "active"
                    : ""
                }
                onClick={() => {
                  setCategory(t.slug);
                  setFeaturedOnly(t.featured);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        {loading ? (
          <Skeletons />
        ) : error ? (
          <div className="shop-empty">
            <h3>Chưa thể tải sản phẩm.</h3>
            <p>Vui lòng kiểm tra kết nối và thử lại.</p>
            <button
              className="shop-button"
              onClick={() => setReload(reload + 1)}
            >
              Thử lại
            </button>
          </div>
        ) : (
          <div className="modern-product-grid">
            {items.map((p) => (
              <ModernProductCard key={p.id} p={p} />
            ))}
            {!items.length && <p>Chưa có sản phẩm trong danh mục này.</p>}
          </div>
        )}
        <div className="modern-see-all">
          <Link
            to={"/products" + (category ? "?category=" + category : "")}
            className="shop-button outline"
          >
            Khám phá thêm sản phẩm <ArrowRight size={17} />
          </Link>
        </div>
      </section>

      {shopInfo && (
        <section className="container-page" style={{ paddingBottom: 28 }}>
          <div className="catalog-shop-strip" aria-label="Thông tin cửa hàng">
            <span>
              <strong>{shopInfo.name}</strong> · {shopInfo.address}
            </span>
            <span>
              Hotline: <strong>{shopInfo.phone}</strong> · {shopInfo.hours}
            </span>
            {shopInfo.shipping_note && <span>{shopInfo.shipping_note}</span>}
          </div>
        </section>
      )}
    </>
  );
}
