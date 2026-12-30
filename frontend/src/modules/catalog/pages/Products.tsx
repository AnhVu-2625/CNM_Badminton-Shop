import { ChevronRight, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../../services/api";
import "../../../shared/styles/storefront.css";
import type { Brand, Category, Product } from "../../../types/index";
import "../catalog-extra.css";
import { ModernProductCard } from "../components/ProductCard";
import { ProductIllustration } from "../components/ProductIllustration";
import { Skeletons } from "../components/Skeletons";
import {
  fetchPublicBrands,
  fetchPublicCategories,
} from "../services/catalogApi";
import { categories as fallbackCategories } from "../services/categories";

const FALLBACK_BRANDS: Brand[] = [
  { id: 1, name: "Yonex", slug: "yonex" },
  { id: 2, name: "Victor", slug: "victor" },
  { id: 3, name: "Li-Ning", slug: "li-ning" },
  { id: 4, name: "Mizuno", slug: "mizuno" },
];

export function ModernProducts() {
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const [filterError, setFilterError] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [categoryList, setCategoryList] = useState<
    Array<{ slug: string; name: string }>
  >(fallbackCategories);
  const [brandList, setBrandList] = useState<Brand[]>(FALLBACK_BRANDS);

  const [searchInput, setSearchInput] = useState(params.get("q") || "");
  const [minPriceInput, setMinPriceInput] = useState(
    params.get("min_price") || "",
  );
  const [maxPriceInput, setMaxPriceInput] = useState(
    params.get("max_price") || "",
  );

  const query = params.toString();

  useEffect(() => {
    setSearchInput(params.get("q") || "");
    setMinPriceInput(params.get("min_price") || "");
    setMaxPriceInput(params.get("max_price") || "");
  }, [params]);

  useEffect(() => {
    let mounted = true;
    fetchPublicCategories()
      .then((cats: Category[]) => {
        if (mounted && cats.length > 0) {
          setCategoryList(cats.map((c) => ({ slug: c.slug, name: c.name })));
        }
      })
      .catch(() => {});

    fetchPublicBrands()
      .then((brands: Brand[]) => {
        if (mounted && brands.length > 0) {
          setBrandList(brands);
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
    api
      .get("/products?" + query)
      .then((r) => {
        if (active) {
          setItems(Array.isArray(r.data?.data) ? r.data.data : []);
          setTotal(r.data?.total || 0);
          setLastPage(r.data?.last_page || 1);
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

  function applySearchAndPrice(e: React.FormEvent) {
    e.preventDefault();
    setFilterError("");
    if (minPriceInput && maxPriceInput && Number(minPriceInput) > Number(maxPriceInput)) {
      setFilterError("Giá tối thiểu không được lớn hơn giá tối đa.");
      return;
    }
    const next = new URLSearchParams(params);
    const trimmedQ = searchInput.trim();
    if (trimmedQ) next.set("q", trimmedQ);
    else next.delete("q");

    if (minPriceInput.trim()) next.set("min_price", minPriceInput.trim());
    else next.delete("min_price");

    if (maxPriceInput.trim()) next.set("max_price", maxPriceInput.trim());
    else next.delete("max_price");

    next.delete("page");
    setParams(next);
  }

  const hasAnyFilter = Boolean(
    params.get("q") ||
      params.get("category") ||
      params.get("brand") ||
      params.get("min_price") ||
      params.get("max_price") ||
      params.get("featured"),
  );

  return (
    <div className="container-page modern-catalog">
      <div className="modern-breadcrumb">
        <Link to="/">Trang chủ</Link>
        <ChevronRight size={13} /> Cửa hàng
      </div>
      <div className="modern-catalog-intro">
        <div>
          <span className="shop-eyebrow">CỬA HÀNG CẦU LÔNG</span>
          <h1>
            Dụng cụ đúng chất.
            <br />
            <span>Phong độ đúng tầm.</span>
          </h1>
          <p>Lọc theo danh mục, thương hiệu và ngân sách của bạn.</p>
        </div>
        <div className="catalog-intro-art">
          <ProductIllustration hero />
        </div>
      </div>

      <div className={`catalog-filter-panel ${filtersOpen ? "is-expanded" : ""}`}>
        <button type="button" className="catalog-filter-toggle" aria-expanded={filtersOpen} aria-controls="catalog-filter-content" onClick={() => setFiltersOpen(!filtersOpen)}>
          <span>{total} sản phẩm{hasAnyFilter ? " · Đang lọc" : ""}</span><strong>{filtersOpen ? "Thu gọn bộ lọc" : "Lọc & sắp xếp"}</strong>
        </button>
        <div id="catalog-filter-content">
        <div className="catalog-category-tabs">
          {[{ slug: "", name: "Tất cả" }, ...categoryList].map((c) => (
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
              {brandList.map((b) => (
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
              <option value="name">Tên A → Z</option>
              <option value="name_desc">Tên Z → A</option>
            </select>
          </div>
        </div>

        <form
          className="catalog-extra-filters"
          onSubmit={applySearchAndPrice}
        >
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo tên sản phẩm, mã SKU..."
            aria-label="Tìm kiếm sản phẩm"
          />
          <input
            type="number"
            min={0}
            step={50000}
            value={minPriceInput}
            onChange={(e) => setMinPriceInput(e.target.value)}
            placeholder="Giá từ (đ)"
            aria-label="Giá tối thiểu"
          />
          <input
            type="number"
            min={0}
            step={50000}
            value={maxPriceInput}
            onChange={(e) => setMaxPriceInput(e.target.value)}
            placeholder="Giá đến (đ)"
            aria-label="Giá tối đa"
          />
          <label className="catalog-featured-toggle">
            <input
              type="checkbox"
              checked={params.get("featured") === "1"}
              onChange={(e) => change("featured", e.target.checked ? "1" : "")}
            />
            Nổi bật
          </label>
          <button type="submit" className="shop-button">
            Lọc
          </button>
          {hasAnyFilter && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => { setParams({}); setFilterError(""); }}
            >
              <X size={14} style={{ verticalAlign: "middle" }} /> Xóa lọc
            </button>
          )}
        </form>
        {filterError && <p role="alert" className="catalog-filter-error">{filterError}</p>}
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
          <button className="shop-button" onClick={() => { setParams({}); setFilterError(""); }}>
            Xem tất cả sản phẩm
          </button>
        </div>
      )}
    </div>
  );
}
