import "./product-form.css";
import { useState, type FormEvent } from "react";
import { api } from "../../../services/api";
import { Dialog } from "../../../shared/admin/AdminKit";
import { problemOf } from "../../../shared/admin/adminLogic";
import { digits, emptyForm, formOf, formProblem, newVariant, payloadOf, PRODUCT_STATUS, withBasePrice, type AdminProduct, type ProductForm, type VariantForm } from "../services/productForm";

type Option = { id: number; name: string };
const grouped = (value: string) => value && Number(value).toLocaleString("vi-VN");

export function ProductDialog({ product, categories, brands, isAdmin, onClose, onSaved }: {
  product: AdminProduct | null; categories: Option[]; brands: Option[]; isAdmin: boolean; onClose: () => void; onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState<ProductForm>(() => (product ? formOf(product) : emptyForm()));
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);

  const set = (change: Partial<ProductForm>) => setForm((now) => ({ ...now, ...change }));
  const setVariant = (key: string, change: Partial<VariantForm>) =>
    setForm((now) => ({ ...now, variants: now.variants.map((v) => (v.key === key ? { ...v, ...change } : v)) }));
  const run = async (request: () => Promise<{ data: { message: string } }>) => {
    setBusy(true);
    setProblem("");
    try { onSaved((await request()).data.message); } catch (e) { setProblem(problemOf(e)); setBusy(false); }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const wrong = formProblem(form);
    if (wrong) return setProblem(wrong);
    void run(() => (product ? api.put(`/admin/products/${product.id}`, { ...payloadOf(form), seen_updated_at: product.updated_at }) : api.post("/admin/products", payloadOf(form))));
  };

  return (
    <Dialog wide title={product ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm"} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="ak-form">
          {!isAdmin && <p>Thay đổi của bạn được gửi thành yêu cầu và chỉ áp dụng sau khi Admin duyệt.</p>}
          <div className="ak-fields">
            <label className="is-full">Tên sản phẩm<input autoFocus maxLength={255} value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>
            <label>Mã SKU<input maxLength={100} value={form.sku} onChange={(e) => set({ sku: e.target.value })} /></label>
            <label>Giá bán (₫)<input inputMode="numeric" value={grouped(form.base_price)} onChange={(e) => setForm((now) => withBasePrice(now, digits(e.target.value)))} /></label>
            <label>Danh mục<select value={form.category_id} onChange={(e) => set({ category_id: e.target.value })}><option value="">Chọn danh mục</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label>Thương hiệu<select value={form.brand_id} onChange={(e) => set({ brand_id: e.target.value })}><option value="">Không có</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
            <label>Trạng thái<select value={form.status} onChange={(e) => set({ status: e.target.value })}>{Object.entries(PRODUCT_STATUS).filter(([id]) => id !== "pending" || form.status === id).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
            <label>Đường dẫn ảnh<input maxLength={255} placeholder="/images/products/ten-anh.webp" value={form.thumbnail} onChange={(e) => set({ thumbnail: e.target.value })} /></label>
            <label className="is-full">Mô tả ngắn<input value={form.short_description} onChange={(e) => set({ short_description: e.target.value })} /></label>
            <label className="is-full">Mô tả<textarea rows={3} value={form.description} onChange={(e) => set({ description: e.target.value })} /></label>
            <label className="is-check is-full"><input type="checkbox" checked={form.is_featured} onChange={(e) => set({ is_featured: e.target.checked })} />Hiện ở mục nổi bật trên trang chủ</label>
          </div>
          <h3>Phân loại</h3>
          <ul className="pf-variants">
            {form.variants.map((v, i) => (
              <li key={v.key}>
                <label>Tên<input maxLength={255} placeholder="4U G5" value={v.name} onChange={(e) => setVariant(v.key, { name: e.target.value })} /></label>
                <label>Giá bán (₫)<input inputMode="numeric" value={grouped(v.price)} onChange={(e) => setVariant(v.key, { price: digits(e.target.value) })} /></label>
                <label>Giá niêm yết (₫)<input inputMode="numeric" value={grouped(v.compare_at_price)} onChange={(e) => setVariant(v.key, { compare_at_price: digits(e.target.value) })} /></label>
                {v.id
                  ? <label>Mã SKU<input value={v.sku} disabled /></label>
                  : <label>Tồn ban đầu<input inputMode="numeric" placeholder="0" value={v.quantity} onChange={(e) => setVariant(v.key, { quantity: digits(e.target.value).slice(0, 5) })} /></label>}
                <label className="is-check"><input type="checkbox" checked={v.is_active} onChange={(e) => setVariant(v.key, { is_active: e.target.checked })} />Bán</label>
                {!v.id && <button type="button" className="ak-button is-small" aria-label={`Bỏ phân loại ${v.name || i + 1}`} disabled={form.variants.length === 1} onClick={() => set({ variants: form.variants.filter((row) => row.key !== v.key) })}>Bỏ</button>}
              </li>
            ))}
          </ul>
          <button type="button" className="ak-button" onClick={() => set({ variants: [...form.variants, newVariant(form.base_price)] })}>Thêm phân loại</button>
          {product && <p><small>Số lượng tồn của phân loại đã có được thay đổi ở trang Tồn kho để có lịch sử nhập.</small></p>}
          {problem && <p className="ak-alert" role="alert">{problem}</p>}
          {removing && product && (
            <p className="ak-alert" role="alert">
              Xóa {product.name} khỏi cửa hàng? Đơn hàng cũ không bị ảnh hưởng nhưng sản phẩm không khôi phục được ở trang này.{" "}
              <button type="button" disabled={busy} onClick={() => run(() => api.delete(`/admin/products/${product.id}`))}>{isAdmin ? "Xóa sản phẩm" : "Gửi yêu cầu xóa"}</button>
            </p>
          )}
        </div>
        <div className="ak-actions">
          {product && !removing && <button type="button" className="ak-button is-danger is-left" onClick={() => setRemoving(true)}>Xóa sản phẩm</button>}
          <button type="button" className="ak-button" onClick={onClose}>Đóng</button>
          <button type="submit" className="ak-button is-primary" disabled={busy}>{busy ? "Đang lưu…" : isAdmin ? "Lưu sản phẩm" : "Gửi yêu cầu"}</button>
        </div>
      </form>
    </Dialog>
  );
}
