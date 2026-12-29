import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Headphones,
  PackageCheck,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../services/api";
import { demoMode } from "../../../services/demo";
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
    [brands, setBrands] = useState<string[]>([
      "YONEX",
      "VICTOR",
      "LI-NING",
      "MIZUNO",
    ]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(false),
    [copied, setCopied] = useState(false),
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

  async function copy() {
    try {
      await navigator.clipboard.writeText("BADMINTON10");
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <section className="container-page modern-hero">
        <div className="hero-panel">
          <div className="hero-text">
            <span className="hero-kicker">
              <span /> THE NEXT LEVEL OF YOUR GAME
            </span>
            <h1>
              Đam mê dẫn lối.
              <br />
              <em>Bứt phá</em> trên sân.
            </h1>
            <p>
              Từ buổi chơi đầu tiên đến trận đấu đáng nhớ.
              <br />
              Tìm người đồng đội phù hợp cho hành trình của bạn.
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
            <div className="hero-proof">
              <span className="hero-proof-icon">
                <ShieldCheck size={20} />
              </span>
              <div>
                Chọn đúng dụng cụ.<strong>Tự tin trong từng đường cầu.</strong>
              </div>
            </div>
          </div>
          <div className="hero-showcase">
            <div className="hero-court" />
            <span className="showcase-label">
              ENGINEERED FOR YOUR NEXT MOVE
            </span>
            <span className="showcase-word">
              PLAY
              <br />
              <i>BEYOND.</i>
            </span>
            <div className="hero-racket-wrap">
              <ProductIllustration hero />
            </div>
            <span className="showcase-circle">
              MORE THAN
              <br />
              <strong>A GAME.</strong>
              <span>↗</span>
            </span>
            <div className="showcase-bottom">
              <span>PRECISION. POWER. PASSION.</span>
              <span>01 / COURT SERIES</span>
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
            Tất cả danh mục <ArrowUpRight size={16} />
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
            <span className="shop-eyebrow">CHỌN NGƯỜI ĐỒNG ĐỘI TIẾP THEO</span>
            <h2>
              Lên đồ. Lên tinh thần<span>.</span>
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

      <section className="container-page modern-promo-grid">
        <div className="racket-promo">
          <div>
            <span className="shop-eyebrow">
              TÌM ĐÚNG VỢT. CHẠM ĐÚNG PHONG ĐỘ.
            </span>
            <h2>
              Cây vợt mới.
              <br />
              <span>Giới hạn mới.</span>
            </h2>
            <p>Đồng hành cùng lối chơi của riêng bạn.</p>
            <Link
              to="/products?category=vot-cau-long"
              className="shop-text-link"
            >
              Khám phá bộ sưu tập vợt <ArrowUpRight size={17} />
            </Link>
          </div>
          <div className="promo-racket">
            <ProductIllustration hero />
          </div>
        </div>
        <div className="coupon-promo">
          <span className="shop-eyebrow">ƯU ĐÃI CHÀO SÂN</span>
          <span className="coupon-big">
            10<span>%</span>
          </span>
          <h3>Thêm hứng khởi cho trận đầu.</h3>
          <p>
            Mã ưu đãi dự kiến cho đơn từ 500.000₫.
            <br />
            {demoMode
              ? "Ưu đãi minh họa trong bản demo."
              : "Điều kiện áp dụng được kiểm tra khi đặt hàng."}
          </p>
          <button className="coupon-copy" onClick={copy}>
            <strong>BADMINTON10</strong>
            <span>
              {copied ? <Check size={16} /> : <Copy size={16} />}{" "}
              {copied ? "Đã sao chép" : "Sao chép mã"}
            </span>
          </button>
        </div>
      </section>

      <section className="container-page modern-section">
        <div className="modern-heading">
          <div>
            <span className="shop-eyebrow">
              DÙ LỐI CHƠI NÀO, CŨNG CÓ LỰA CHỌN
            </span>
            <h2>
              Đồng hành từng chuyển động<span>.</span>
            </h2>
          </div>
        </div>
        <div className="modern-editorials">
          <Link
            to="/products?category=giay-cau-long"
            className="editorial-shoes"
          >
            <div>
              <span className="shop-eyebrow">VỮNG BƯỚC, BỨT PHÁ</span>
              <h3>
                Di chuyển linh hoạt.
                <br />
                Làm chủ mọi góc sân.
              </h3>
              <span className="shop-text-link">
                Chọn đôi giày của bạn <ArrowUpRight size={16} />
              </span>
            </div>
            <ProductArt
              product={{
                category: { slug: "giay-cau-long" },
                specs: { color: "#7eafba" },
              }}
            />
          </Link>
          <Link
            to="/products?category=phu-kien"
            className="editorial-accessories"
          >
            <div>
              <span className="shop-eyebrow">NHỎ NHƯNG KHÁC BIỆT</span>
              <h3>
                Đủ hành trang.
                <br />
                Trọn cuộc chơi.
              </h3>
              <span className="shop-text-link">
                Khám phá phụ kiện <ArrowUpRight size={16} />
              </span>
            </div>
            <ProductArt
              product={{
                category: { slug: "phu-kien" },
                specs: { color: "#087E8B" },
              }}
            />
          </Link>
        </div>
      </section>

      <section className="container-page modern-brands">
        <span>
          NHỮNG CÁI TÊN
          <br />
          QUEN THUỘC TRÊN SÂN
        </span>
        {brands.map((brand) => (
          <b key={brand}>{brand}</b>
        ))}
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
