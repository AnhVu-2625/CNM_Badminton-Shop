import { ChevronRight, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../../services/api";
import "../../../shared/styles/storefront.css";
import type { Product } from "../../../types/index";
import { ModernProductCard } from "../components/ProductCard";
import { ProductIllustration } from "../components/ProductIllustration";
import { Skeletons } from "../components/Skeletons";
import { categories } from "../services/categories";
export function ModernProducts() {
  const [params, setParams] = useSearchParams(),
    [items, setItems] = useState<Product[]>([]),
    [total, setTotal] = useState(0),
    [lastPage, setLastPage] = useState(1),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(false),
    [reload, setReload] = useState(0),
    [brands, setBrands] = useState<{ slug: string; name: string }[]>([]);

  const query = params.toString();

  useEffect(() => {
    api
      .get("/brands")
      .then((r) => setBrands(r.data.data))
      .catch(() => {}); // The list still works without the brand filter.
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    api
      .get("/products?" + query)
      .then((r) => {
        if (active) {
          setItems(r.data.data);
          setTotal(r.data.total || 0);
          setLastPage(r.data.last_page || 1);
        }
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
  }, [query, reload]);

  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  }

  return (
    <div className="container-page modern-catalog">
      <div className="modern-breadcrumb">
        <Link to="/">Trang chủ</Link>
        <ChevronRight size={13} /> Cửa hàng
      </div>
      <div className="modern-catalog-intro">
        <div>
          <span className="shop-eyebrow">THE COURT COLLECTION</span>
          <h1>
            Dụng cụ đúng chất.
            <br />
            <span>Phong độ đúng tầm.</span>
          </h1>
          <p>Tìm người đồng đội phù hợp với phong cách của bạn.</p>
        </div>
        <div className="catalog-intro-art">
          <ProductIllustration hero />
        </div>
      </div>
      <div className="catalog-filter-panel">
        <div className="catalog-category-tabs">
          {[{ slug: "", name: "Tất cả" }, ...categories].map((c) => (
            <button
              key={c.slug}
              className={
                (params.get("category") || "") === c.slug ? "active" : ""
              }
              onClick={() => change("category", c.slug)}
            >
              {c.name}
            </button>
          ))}
        </div>
        <div className="catalog-secondary-filters">
          <span>
            <strong>{total}</strong> sản phẩm
            {params.get("q") && ` cho “${params.get("q")}”`}
          </span>
          <div>
            <select
              aria-label="Thương hiệu"
              value={params.get("brand") || ""}
              onChange={(e) => change("brand", e.target.value)}
            >
              <option value="">Tất cả thương hiệu</option>
              {brands.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Sắp xếp sản phẩm"
              value={params.get("sort") || "newest"}
              onChange={(e) => change("sort", e.target.value)}
            >
              <option value="newest">Mới nhất</option>
              <option value="price_asc">Giá tăng dần</option>
              <option value="price_desc">Giá giảm dần</option>
            </select>
          </div>
        </div>
      </div>
      {loading ? (
        <Skeletons />
      ) : error ? (
        <div className="shop-empty">
          <h3>Không thể tải sản phẩm.</h3>
          <button className="shop-button" onClick={() => setReload(reload + 1)}>
            Thử lại
          </button>
        </div>
      ) : items.length ? (
        <>
          <div className="modern-product-grid">
            {items.map((p) => (
              <ModernProductCard key={p.id} p={p} />
            ))}
          </div>
          {lastPage > 1 && (
            <div className="modern-pagination">
              <button
                disabled={Number(params.get("page") || 1) <= 1}
                onClick={() =>
                  change("page", String(Number(params.get("page") || 1) - 1))
                }
              >
                ← Trang trước
              </button>
              <span>
                Trang {params.get("page") || 1} / {lastPage}
              </span>
              <button
                disabled={Number(params.get("page") || 1) >= lastPage}
                onClick={() =>
                  change("page", String(Number(params.get("page") || 1) + 1))
                }
              >
                Trang sau →
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="shop-empty">
          <Search size={35} />
          <h3>Chưa tìm thấy sản phẩm phù hợp.</h3>
          <p>Thử từ khóa khác hoặc xóa bộ lọc nhé.</p>
          <button className="shop-button" onClick={() => setParams({})}>
            Xem tất cả sản phẩm
          </button>
        </div>
      )}
    </div>
  );
}
