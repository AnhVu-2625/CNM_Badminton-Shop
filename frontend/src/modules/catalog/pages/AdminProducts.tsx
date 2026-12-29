import { Edit3, Image as ImageIcon, ShieldCheck, Star, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import type { Brand, Category, Product } from "../../../types/index";
import "../catalog-extra.css";
import {
  type AdminBrandItem,
  type AdminCategoryItem,
  type ProductImageItem,
  addProductImage,
  createAdminBrand,
  createAdminCategory,
  createAdminProduct,
  deleteAdminBrand,
  deleteAdminCategory,
  deleteAdminProduct,
  deleteProductImage,
  extractCatalogError,
  fetchAdminBrands,
  fetchAdminCategories,
  fetchAdminProducts,
  fetchProductImages,
  fetchPublicBrands,
  fetchPublicCategories,
  updateAdminBrand,
  updateAdminCategory,
  updateAdminProduct,
  updateProductImage,
} from "../services/catalogApi";

type AdminTab = "products" | "categories" | "brands";

interface ProductFormState {
  variant_id: number | null;
  id: number | null;
  name: string;
  sku: string;
  category_id: number;
  brand_id: number;
  base_price: string;
  status: string;
  is_featured: boolean;
  short_description: string;
  variant_sku: string;
  variant_name: string;
  variant_price: string;
  variant_qty: string;
}

const EMPTY_PRODUCT_FORM: ProductFormState = {
  variant_id: null,
  id: null,
  name: "",
  sku: "",
  category_id: 1,
  brand_id: 0,
  base_price: "0",
  status: "active",
  is_featured: false,
  short_description: "",
  variant_sku: "",
  variant_name: "Mặc định",
  variant_price: "",
  variant_qty: "10",
};

export function AdminProducts() {
  const { user } = useAuth();
  const isAdmin = Boolean(user?.roles.includes("ADMIN"));

  const [tab, setTab] = useState<AdminTab>("products");

  const [items, setItems] = useState<Product[]>([]);
  const [searchQ, setSearchQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [form, setForm] = useState<ProductFormState>(EMPTY_PRODUCT_FORM);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);

  const [adminCats, setAdminCats] = useState<AdminCategoryItem[]>([]);
  const [catForm, setCatForm] = useState({
    id: null as number | null,
    name: "",
    parent_id: "",
    description: "",
    is_active: true,
  });

  const [adminBrands, setAdminBrands] = useState<AdminBrandItem[]>([]);
  const [brandForm, setBrandForm] = useState({
    id: null as number | null,
    name: "",
    logo: "",
    description: "",
    is_active: true,
  });

  const [imageProduct, setImageProduct] = useState<Product | null>(null);
  const [images, setImages] = useState<ProductImageItem[]>([]);
  const [newImagePath, setNewImagePath] = useState("");
  const [newImagePrimary, setNewImagePrimary] = useState(false);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const loadLookups = useCallback(async () => {
    try {
      const [cList, bList] = await Promise.all([
        fetchPublicCategories(),
        fetchPublicBrands(),
      ]);
      setCategories(cList);
      setBrands(bList);
      setForm((prev) => ({
        ...prev,
        category_id: prev.id ? prev.category_id : cList[0]?.id ?? prev.category_id,
      }));
    } catch {
      // Keep defaults if offline.
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const res = await fetchAdminProducts({
        q: searchQ,
        status: statusFilter,
        per_page: 25,
      });
      setItems(res.data);
    } catch (e) {
      setErr(extractCatalogError(e, "Không thể tải danh sách sản phẩm."));
    } finally {
      setLoadingProducts(false);
    }
  }, [searchQ, statusFilter]);

  const loadAdminCats = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setAdminCats(await fetchAdminCategories());
    } catch (e) {
      setErr(extractCatalogError(e, "Không thể tải danh mục."));
    }
  }, [isAdmin]);

  const loadAdminBrands = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setAdminBrands(await fetchAdminBrands());
    } catch (e) {
      setErr(extractCatalogError(e, "Không thể tải thương hiệu."));
    }
  }, [isAdmin]);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    if (tab === "categories") loadAdminCats();
    if (tab === "brands") loadAdminBrands();
  }, [tab, loadAdminCats, loadAdminBrands]);

  const startEditProduct = (p: Product) => {
    const firstVar = p.variants?.[0];
    setForm({
      id: p.id,
      name: p.name,
      sku: p.sku,
      category_id: p.category?.id ?? categories[0]?.id ?? 1,
      brand_id: p.brand?.id ?? 0,
      base_price: String(p.base_price),
      status: p.status || "active",
      is_featured: Boolean(p.is_featured),
      short_description: p.short_description || "",
      variant_sku: firstVar?.sku || `${p.sku}-STD`,
      variant_name: firstVar?.name || "Mặc định",
      variant_price: String(firstVar?.price ?? p.base_price),
      variant_id: firstVar?.id ?? null,
      variant_qty: String(firstVar?.inventory?.quantity ?? 0),
    });
    setMsg("");
    setErr("");
  };

  const submitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const price = Number(form.base_price);
      const variantSku = (form.variant_sku || `${form.sku}-STD`).trim();
      const editedVariant = {
        id: form.variant_id ?? undefined,
        sku: variantSku,
        name: form.variant_name.trim() || "Mặc định",
        price: form.variant_price.trim() === "" ? price : Number(form.variant_price),
        ...(isAdmin ? { quantity: Math.max(0, Number(form.variant_qty) || 0) } : {}),
      };
      const existingVariants = items.find((item) => item.id === form.id)?.variants ?? [];
      const variants = form.id && form.variant_id
        ? existingVariants.map((variant) => variant.id === form.variant_id ? { ...variant, ...editedVariant } : { ...variant, name: variant.name ?? "" })
        : [editedVariant];
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim(),
        category_id: Number(form.category_id),
        brand_id: form.brand_id || null,
        base_price: price,
        status: form.status,
        is_featured: form.is_featured,
        short_description: form.short_description.trim(),
        variants,
      };

      const res = form.id
        ? await updateAdminProduct(form.id, payload)
        : await createAdminProduct(payload);
      setMsg(
        res.status === 202
          ? `${res.message} (Yêu cầu đang chờ Admin phê duyệt)`
          : res.message,
      );
      setForm({
        ...EMPTY_PRODUCT_FORM,
        category_id: categories[0]?.id ?? 1,
        brand_id: 0,
      });
      await loadProducts();
    } catch (e) {
      setErr(extractCatalogError(e, "Không thể lưu sản phẩm."));
    } finally {
      setBusy(false);
    }
  };

  const removeProduct = async (id: number) => {
    if (
      !window.confirm(
        isAdmin
          ? "Xóa hoặc ngừng kinh doanh sản phẩm này?"
          : "Gửi yêu cầu ngừng kinh doanh sản phẩm này lên Admin?",
      )
    )
      return;
    setErr("");
    setMsg("");
    try {
      const res = await deleteAdminProduct(id);
      setMsg(res.message);
      if (imageProduct?.id === id) setImageProduct(null);
      await loadProducts();
    } catch (e) {
      setErr(extractCatalogError(e, "Không thể xóa/ngừng bán sản phẩm."));
    }
  };

  const openImages = async (p: Product) => {
    setImageProduct(p);
    setErr("");
    setMsg("");
    try {
      setImages(await fetchProductImages(p.id));
    } catch (e) {
      setErr(extractCatalogError(e, "Không thể tải danh sách ảnh sản phẩm."));
    }
  };

  const submitNewImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageProduct || !newImagePath.trim()) return;
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      await addProductImage(imageProduct.id, {
        path: newImagePath.trim(),
        is_primary: newImagePrimary,
      });
      setNewImagePath("");
      setNewImagePrimary(false);
      setImages(await fetchProductImages(imageProduct.id));
      setMsg("Đã thêm ảnh sản phẩm.");
      await loadProducts();
    } catch (e) {
      setErr(extractCatalogError(e, "Không thể thêm ảnh."));
    } finally {
      setBusy(false);
    }
  };

  const setPrimaryImage = async (imageId: number) => {
    if (!imageProduct) return;
    setErr("");
    try {
      await updateProductImage(imageProduct.id, imageId, { is_primary: true });
      setImages(await fetchProductImages(imageProduct.id));
      setMsg("Đã đặt làm ảnh chính.");
      await loadProducts();
    } catch (e) {
      setErr(extractCatalogError(e, "Không thể đổi ảnh chính."));
    }
  };

  const removeImage = async (imageId: number) => {
    if (!imageProduct) return;
    setErr("");
    try {
      await deleteProductImage(imageProduct.id, imageId);
      setImages(await fetchProductImages(imageProduct.id));
      setMsg("Đã xóa ảnh sản phẩm.");
      await loadProducts();
    } catch (e) {
      setErr(extractCatalogError(e, "Không thể xóa ảnh."));
    }
  };

  const submitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const payload = {
        name: catForm.name.trim(),
        parent_id: catForm.parent_id ? Number(catForm.parent_id) : null,
        description: catForm.description.trim(),
        is_active: catForm.is_active,
      };
      if (catForm.id) {
        await updateAdminCategory(catForm.id, payload);
        setMsg("Đã cập nhật danh mục.");
      } else {
        await createAdminCategory(payload);
        setMsg("Đã tạo danh mục mới.");
      }
      setCatForm({
        id: null,
        name: "",
        parent_id: "",
        description: "",
        is_active: true,
      });
      await Promise.all([loadAdminCats(), loadLookups()]);
    } catch (e) {
      setErr(extractCatalogError(e, "Không thể lưu danh mục."));
    } finally {
      setBusy(false);
    }
  };

  const removeCategory = async (id: number) => {
    if (!window.confirm("Xóa danh mục này?")) return;
    setErr("");
    setMsg("");
    try {
      await deleteAdminCategory(id);
      setMsg("Đã xóa danh mục.");
      await Promise.all([loadAdminCats(), loadLookups()]);
    } catch (e) {
      setErr(extractCatalogError(e, "Không thể xóa danh mục."));
    }
  };

  const submitBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const payload = {
        name: brandForm.name.trim(),
        logo: brandForm.logo.trim() || undefined,
        description: brandForm.description.trim(),
        is_active: brandForm.is_active,
      };
      if (brandForm.id) {
        await updateAdminBrand(brandForm.id, payload);
        setMsg("Đã cập nhật thương hiệu.");
      } else {
        await createAdminBrand(payload);
        setMsg("Đã tạo thương hiệu mới.");
      }
      setBrandForm({
        id: null,
        name: "",
        logo: "",
        description: "",
        is_active: true,
      });
      await Promise.all([loadAdminBrands(), loadLookups()]);
    } catch (e) {
      setErr(extractCatalogError(e, "Không thể lưu thương hiệu."));
    } finally {
      setBusy(false);
    }
  };

  const removeBrand = async (id: number) => {
    if (!window.confirm("Xóa thương hiệu này?")) return;
    setErr("");
    setMsg("");
    try {
      await deleteAdminBrand(id);
      setMsg("Đã xóa thương hiệu.");
      await Promise.all([loadAdminBrands(), loadLookups()]);
    } catch (e) {
      setErr(extractCatalogError(e, "Không thể xóa thương hiệu."));
    }
  };

  return (
    <div>
      <h1 style={{ margin: "0 0 12px", color: "#102A43" }}>
        Quản lý Catalog (Sản phẩm · Danh mục · Thương hiệu)
      </h1>

      {!isAdmin && (
        <div
          className="card"
          style={{
            padding: "12px 14px",
            marginBottom: 14,
            background: "#eef6f7",
            borderColor: "#c9e6e9",
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 14,
            color: "#102a43",
          }}
        >
          <ShieldCheck size={17} color="#087E8B" />
          <span>
            Vai trò <strong>Nhân viên</strong>: mọi thao tác thêm, sửa, xóa sản
            phẩm đều tạo yêu cầu chờ Admin duyệt (202). Quản lý danh mục, thương
            hiệu và ảnh thuộc quyền Admin.
          </span>
        </div>
      )}

      <div className="catalog-admin-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "products"}
          className={`catalog-admin-tab ${tab === "products" ? "active" : ""}`}
          onClick={() => setTab("products")}
        >
          Sản phẩm
        </button>
        {isAdmin && (
          <>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "categories"}
              className={`catalog-admin-tab ${
                tab === "categories" ? "active" : ""
              }`}
              onClick={() => setTab("categories")}
            >
              Danh mục
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "brands"}
              className={`catalog-admin-tab ${tab === "brands" ? "active" : ""}`}
              onClick={() => setTab("brands")}
            >
              Thương hiệu
            </button>
          </>
        )}
      </div>

      {msg && (
        <div
          style={{
            marginBottom: 12,
            padding: "10px 14px",
            borderRadius: 10,
            background: "#e6f6f4",
            color: "#066570",
            fontWeight: 600,
          }}
        >
          {msg}
        </div>
      )}
      {err && (
        <div
          style={{
            marginBottom: 12,
            padding: "10px 14px",
            borderRadius: 10,
            background: "#fff5f5",
            color: "#b42318",
            fontWeight: 600,
          }}
        >
          {err}
        </div>
      )}

      {tab === "products" && (
        <>
          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <div style={{ fontWeight: 800, marginBottom: 10, color: "#102A43" }}>
              {form.id
                ? isAdmin
                  ? `Chỉnh sửa sản phẩm #${form.id}`
                  : `Gửi yêu cầu sửa sản phẩm #${form.id} (chờ Admin duyệt)`
                : isAdmin
                  ? "Thêm sản phẩm mới (áp dụng ngay)"
                  : "Tạo yêu cầu thêm sản phẩm (chờ Admin duyệt)"}
            </div>

            <form
              onSubmit={submitProduct}
              className="catalog-admin-form-grid"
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
                placeholder="Mã SKU"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                required
              />
              <input
                className="input"
                placeholder="Giá bán (đ)"
                type="number"
                min={0}
                value={form.base_price}
                onChange={(e) =>
                  setForm({ ...form, base_price: e.target.value })
                }
                required
              />
              <select
                className="input"
                aria-label="Danh mục"
                value={form.category_id}
                onChange={(e) =>
                  setForm({ ...form, category_id: Number(e.target.value) })
                }
              >
                {categories.length > 0 ? (
                  categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                ) : (
                  <option value={1}>Danh mục #1</option>
                )}
              </select>
              <select
                className="input"
                aria-label="Thương hiệu"
                value={form.brand_id}
                onChange={(e) =>
                  setForm({ ...form, brand_id: Number(e.target.value) })
                }
              >
                <option value={0}>Chưa chọn thương hiệu</option>
                {brands.length > 0 ? (
                  brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))
                ) : (
                  <option value={1}>Thương hiệu #1</option>
                )}
              </select>
              <select
                className="input"
                aria-label="Trạng thái sản phẩm"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="active">Đang bán (active)</option>
                <option value="draft">Bản nháp (draft)</option>
                <option value="pending">Chờ duyệt (pending)</option>
                <option value="inactive">Ngừng bán (inactive)</option>
                <option value="out_of_stock">Hết hàng (out_of_stock)</option>
              </select>
              <input
                className="input"
                placeholder="SKU biến thể (vd: VOT-01-4U)"
                value={form.variant_sku}
                onChange={(e) =>
                  setForm({ ...form, variant_sku: e.target.value })
                }
              />
              <input
                className="input"
                placeholder="Tên biến thể (vd: 4U G5)"
                value={form.variant_name}
                onChange={(e) =>
                  setForm({ ...form, variant_name: e.target.value })
                }
              />
              <input
                className="input"
                type="number"
                min={0}
                aria-label="Giá phiên bản"
                placeholder="Giá phiên bản (mặc định bằng giá bán)"
                value={form.variant_price}
                onChange={(e) => setForm({ ...form, variant_price: e.target.value })}
              />
              <input
                className="input"
                type="number"
                min={0}
                placeholder={isAdmin ? "Tồn kho" : "Nhập kho sau khi được duyệt"}
                disabled={!isAdmin}
                value={form.variant_qty}
                onChange={(e) =>
                  setForm({ ...form, variant_qty: e.target.value })
                }
              />
              <input
                className="input"
                placeholder="Mô tả ngắn"
                value={form.short_description}
                onChange={(e) =>
                  setForm({ ...form, short_description: e.target.value })
                }
              />
              <label className="catalog-featured-toggle">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) =>
                    setForm({ ...form, is_featured: e.target.checked })
                  }
                />
                Sản phẩm nổi bật
              </label>

              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn-primary" type="submit" disabled={busy}>
                  {form.id
                    ? isAdmin
                      ? "Cập nhật"
                      : "Gửi yêu cầu sửa"
                    : isAdmin
                      ? "Lưu sản phẩm"
                      : "Gửi yêu cầu"}
                </button>
                {form.id && (
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() =>
                      setForm({
                        ...EMPTY_PRODUCT_FORM,
                        category_id: categories[0]?.id ?? 1,
                        brand_id: brands[0]?.id ?? 1,
                      })
                    }
                  >
                    Hủy sửa
                  </button>
                )}
              </div>
            </form>
          </div>

          <div
            className="card"
            style={{
              padding: 14,
              marginBottom: 14,
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <input
              className="input"
              style={{ flex: "1 1 220px" }}
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Tìm sản phẩm theo tên hoặc SKU..."
            />
            <select
              className="input"
              aria-label="Lọc trạng thái"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="active">Đang bán</option>
              <option value="draft">Bản nháp</option>
              <option value="pending">Chờ duyệt</option>
              <option value="inactive">Ngừng bán</option>
              <option value="out_of_stock">Hết hàng</option>
            </select>
          </div>

          <div
            className="card"
            tabIndex={0}
            role="region"
            aria-label="Bảng sản phẩm có thể cuộn ngang"
            style={{ padding: 16, overflowX: "auto" }}
          >
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Tên</th>
                  <th>SKU</th>
                  <th>Danh mục / Hãng</th>
                  <th>Giá</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {loadingProducts ? (
                  <tr>
                    <td colSpan={7}>Đang tải sản phẩm...</td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={7}>Không có sản phẩm nào phù hợp.</td>
                  </tr>
                ) : (
                  items.map((p) => (
                    <tr key={p.id}>
                      <td>{p.id}</td>
                      <td style={{ fontWeight: 600 }}>{p.name}</td>
                      <td>{p.sku}</td>
                      <td>
                        {p.category?.name || "-"} / {p.brand?.name || "-"}
                      </td>
                      <td>{money(p.base_price)}</td>
                      <td>
                        <span
                          className="badge"
                          style={{
                            background:
                              p.status === "active" ? "#e6f6f0" : "#eef2f6",
                            color:
                              p.status === "active" ? "#0b6e4f" : "#486581",
                          }}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="btn-outline"
                            onClick={() => startEditProduct(p)}
                          >
                            <Edit3 size={13} /> {isAdmin ? "Sửa" : "Đề xuất sửa"}
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              className="btn-outline"
                              onClick={() => openImages(p)}
                            >
                              <ImageIcon size={13} /> Ảnh ({p.images?.length ?? 0})
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn-outline"
                            onClick={() => removeProduct(p.id)}
                          >
                            <Trash2 size={13} /> Xóa/Ngừng bán
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {isAdmin && imageProduct && (
            <div className="catalog-image-drawer">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 12,
                }}
              >
                <strong style={{ color: "#102A43" }}>
                  Quản lý ảnh sản phẩm: {imageProduct.name} (#{imageProduct.id})
                </strong>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setImageProduct(null)}
                >
                  Đóng
                </button>
              </div>

              <form
                onSubmit={submitNewImage}
                style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}
              >
                <input
                  className="input"
                  style={{ flex: "1 1 260px" }}
                  placeholder="Đường dẫn ảnh (vd: products/astrox-1.jpg hoặc https://...)"
                  value={newImagePath}
                  onChange={(e) => setNewImagePath(e.target.value)}
                  required
                />
                <label className="catalog-featured-toggle">
                  <input
                    type="checkbox"
                    checked={newImagePrimary}
                    onChange={(e) => setNewImagePrimary(e.target.checked)}
                  />
                  Ảnh chính
                </label>
                <button type="submit" className="btn-primary" disabled={busy}>
                  Thêm ảnh
                </button>
              </form>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {images.length === 0 ? (
                  <p style={{ margin: 0, color: "#627d98" }}>Chưa có ảnh nào.</p>
                ) : (
                  images.map((img) => (
                    <div
                      key={img.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 10,
                        padding: "8px 12px",
                        borderRadius: 10,
                        background: "#ffffff",
                        border: "1px solid #d9e2ec",
                        flexWrap: "wrap",
                      }}
                    >
                      <span style={{ fontSize: 13.5, wordBreak: "break-all" }}>
                        {img.path}{" "}
                        {img.is_primary && (
                          <strong style={{ color: "#087E8B" }}>(Ảnh chính)</strong>
                        )}
                      </span>
                      <div style={{ display: "flex", gap: 6 }}>
                        {!img.is_primary && (
                          <button
                            type="button"
                            className="btn-outline"
                            onClick={() => setPrimaryImage(img.id)}
                          >
                            <Star size={13} /> Đặt làm ảnh chính
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-outline"
                          onClick={() => removeImage(img.id)}
                        >
                          <Trash2 size={13} /> Xóa
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}

      {isAdmin && tab === "categories" && (
        <>
          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <div style={{ fontWeight: 800, marginBottom: 10, color: "#102A43" }}>
              {catForm.id ? `Sửa danh mục #${catForm.id}` : "Thêm danh mục mới"}
            </div>
            <form onSubmit={submitCategory} className="catalog-admin-form-grid">
              <input
                className="input"
                placeholder="Tên danh mục"
                value={catForm.name}
                onChange={(e) =>
                  setCatForm({ ...catForm, name: e.target.value })
                }
                required
              />
              <select
                className="input"
                aria-label="Danh mục cha"
                value={catForm.parent_id}
                onChange={(e) =>
                  setCatForm({ ...catForm, parent_id: e.target.value })
                }
              >
                <option value="">Không có danh mục cha</option>
                {adminCats
                  .filter((c) => c.id !== catForm.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
              <input
                className="input"
                placeholder="Mô tả"
                value={catForm.description}
                onChange={(e) =>
                  setCatForm({ ...catForm, description: e.target.value })
                }
              />
              <label className="catalog-featured-toggle">
                <input
                  type="checkbox"
                  checked={catForm.is_active}
                  onChange={(e) =>
                    setCatForm({ ...catForm, is_active: e.target.checked })
                  }
                />
                Đang hoạt động
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="submit" className="btn-primary" disabled={busy}>
                  {catForm.id ? "Cập nhật" : "Thêm danh mục"}
                </button>
                {catForm.id && (
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() =>
                      setCatForm({
                        id: null,
                        name: "",
                        parent_id: "",
                        description: "",
                        is_active: true,
                      })
                    }
                  >
                    Hủy
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="card" style={{ padding: 16, overflowX: "auto" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Tên</th>
                  <th>Slug</th>
                  <th>Số SP</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {adminCats.map((c) => (
                  <tr key={c.id}>
                    <td>{c.id}</td>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td>{c.slug}</td>
                    <td>{c.products_count ?? 0}</td>
                    <td>{c.is_active ? "Hoạt động" : "Ẩn"}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="btn-outline"
                          onClick={() =>
                            setCatForm({
                              id: c.id,
                              name: c.name,
                              parent_id: c.parent_id ? String(c.parent_id) : "",
                              description: c.description || "",
                              is_active: c.is_active,
                            })
                          }
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          className="btn-outline"
                          onClick={() => removeCategory(c.id)}
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {isAdmin && tab === "brands" && (
        <>
          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <div style={{ fontWeight: 800, marginBottom: 10, color: "#102A43" }}>
              {brandForm.id
                ? `Sửa thương hiệu #${brandForm.id}`
                : "Thêm thương hiệu mới"}
            </div>
            <form onSubmit={submitBrand} className="catalog-admin-form-grid">
              <input
                className="input"
                placeholder="Tên thương hiệu"
                value={brandForm.name}
                onChange={(e) =>
                  setBrandForm({ ...brandForm, name: e.target.value })
                }
                required
              />
              <input
                className="input"
                placeholder="Logo URL/Path"
                value={brandForm.logo}
                onChange={(e) =>
                  setBrandForm({ ...brandForm, logo: e.target.value })
                }
              />
              <input
                className="input"
                placeholder="Mô tả"
                value={brandForm.description}
                onChange={(e) =>
                  setBrandForm({ ...brandForm, description: e.target.value })
                }
              />
              <label className="catalog-featured-toggle">
                <input
                  type="checkbox"
                  checked={brandForm.is_active}
                  onChange={(e) =>
                    setBrandForm({ ...brandForm, is_active: e.target.checked })
                  }
                />
                Đang hoạt động
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="submit" className="btn-primary" disabled={busy}>
                  {brandForm.id ? "Cập nhật" : "Thêm hãng"}
                </button>
                {brandForm.id && (
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() =>
                      setBrandForm({
                        id: null,
                        name: "",
                        logo: "",
                        description: "",
                        is_active: true,
                      })
                    }
                  >
                    Hủy
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="card" style={{ padding: 16, overflowX: "auto" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Tên</th>
                  <th>Slug</th>
                  <th>Số SP</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {adminBrands.map((b) => (
                  <tr key={b.id}>
                    <td>{b.id}</td>
                    <td style={{ fontWeight: 600 }}>{b.name}</td>
                    <td>{b.slug}</td>
                    <td>{b.products_count ?? 0}</td>
                    <td>{b.is_active ? "Hoạt động" : "Ẩn"}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="btn-outline"
                          onClick={() =>
                            setBrandForm({
                              id: b.id,
                              name: b.name,
                              logo: b.logo || "",
                              description: b.description || "",
                              is_active: b.is_active,
                            })
                          }
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          className="btn-outline"
                          onClick={() => removeBrand(b.id)}
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
