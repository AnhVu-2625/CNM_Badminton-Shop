import { useState } from "react";
import { Link } from "react-router-dom";
import { AdminPage, Choice, ExportButton, ListState, Pills, SearchBox, Stats, Tag, Thumb, type Tone } from "../../../shared/admin/AdminKit";
import boxIcon from "../../../shared/admin/icons/box-teal.svg";
import clockIcon from "../../../shared/admin/icons/clock-amber.svg";
import eyeIcon from "../../../shared/admin/icons/eye-green.svg";
import filterIcon from "../../../shared/admin/icons/filter.svg";
import listIcon from "../../../shared/admin/icons/list-blue.svg";
import plusIcon from "../../../shared/admin/icons/plus.svg";
import { saveCsv, useAdminList } from "../../../shared/admin/useAdminList";
import { useLookups } from "../../../shared/admin/useLookups";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import { ProductDialog } from "../components/ProductDialog";
import { PRODUCT_STATUS, stockOf, type AdminProduct } from "../services/productForm";

const TONES: Record<string, Tone> = { active: "green", out_of_stock: "red", pending: "amber" };

export function AdminProducts() {
  const { user } = useAuth();
  const isAdmin = !!user?.roles.includes("ADMIN");
  const list = useAdminList<AdminProduct>("/admin/products", "sort=updated&per_page=10");
  const { params, filter, result, search, setSearch } = list;
  const { categories, brands } = useLookups();
  const [editing, setEditing] = useState<AdminProduct | "new" | null>(null);
  const [notice, setNotice] = useState("");
  const counts = result?.counts ?? {};

  const save = async () => saveCsv("san-pham", [
    ["Mã SKU", "Tên", "Danh mục", "Thương hiệu", "Giá bán", "Tồn khả dụng", "Trạng thái"],
    ...(await list.all()).map((p) => [p.sku, p.name, p.category?.name, p.brand?.name, Number(p.base_price), stockOf(p).sellable, PRODUCT_STATUS[p.status] ?? p.status]),
  ]);
  const saved = (message: string) => {
    setEditing(null);
    setNotice(message);
    void list.load();
  };

  return (
    <AdminPage
      title="Sản phẩm"
      actions={<>
        <ExportButton label="Xuất danh mục" run={save} />
        <button type="button" className="ak-button is-primary" onClick={() => setEditing("new")}><img src={plusIcon} alt="" />Thêm sản phẩm</button>
      </>}
    >
      <Stats items={[
        { label: "Tất cả sản phẩm", value: result?.summary.products, unit: "mẫu", icon: boxIcon, tone: "teal" },
        { label: "Đang hiển thị", value: result?.summary.active, unit: "mẫu", icon: eyeIcon, tone: "green" },
        { label: "Chờ duyệt", value: result?.summary.requests, unit: "yêu cầu", icon: clockIcon, tone: "amber" },
        { label: "Danh mục", value: result?.summary.categories, unit: "nhóm", icon: listIcon, tone: "blue" },
      ]} />
      {notice && <p className="ak-ok" role="status">{notice}</p>}
      <section className="ak-card" aria-label="Danh sách sản phẩm">
        <div className="ak-title">
          <h2>Danh mục sản phẩm</h2>
          <p>Quản lý thông tin, giá bán và trạng thái hiển thị.</p>
          <Pills label="Lọc theo trạng thái" value={params.get("status") || ""} onChange={(status) => filter({ status })} items={[
            { id: "", label: "Tất cả", count: counts.all },
            { id: "active", label: "Đang bán", count: counts.active },
            { id: "inactive", label: "Không bán", count: counts.inactive },
            { id: "pending", label: "Có yêu cầu chờ duyệt", count: counts.pending },
          ]} />
        </div>
        <div className="ak-tools">
          <SearchBox value={search} onChange={setSearch} placeholder="Tìm tên sản phẩm, SKU…" />
          <Choice label="Danh mục" icon={filterIcon} value={params.get("category") || ""} onChange={(category) => filter({ category })} options={[["", "Tất cả danh mục"], ...categories.map((c): [string, string] => [c.slug, c.name])]} />
          <Choice label="Sắp xếp" value={params.get("sort") || "updated"} onChange={(sort) => filter({ sort: sort === "updated" ? "" : sort })} options={[["updated", "Mới cập nhật"], ["name", "Tên A–Z"], ["price_asc", "Giá thấp đến cao"], ["price_desc", "Giá cao đến thấp"]]} />
        </div>
        <ListState list={list} unit="sản phẩm" empty="Chưa có sản phẩm nào.">
          <div className="ak-scroll" tabIndex={0} role="region" aria-label="Bảng sản phẩm, cuộn ngang được">
            <table className="ak-table">
              <thead><tr><th>Sản phẩm / Mã SKU</th><th>Danh mục</th><th>Giá</th><th>Tồn khả dụng</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
              <tbody>
                {result?.data.map((product) => {
                  const stock = stockOf(product);
                  return (
                    <tr key={product.id}>
                      <td><span className="ak-item"><Thumb product={product} /><span><strong>{product.name}</strong><small>{product.sku}</small></span></span></td>
                      <td>{product.category?.name}</td>
                      <td><strong>{money(Number(product.base_price))}</strong></td>
                      <td className={stock.low ? "is-low" : undefined}>{stock.sellable} <Link className="ak-button is-small" to={`/admin/inventory?q=${encodeURIComponent(product.name)}`} aria-label={`Tồn kho ${product.name}: ${stock.sellable}, xem và sửa`}>Sửa</Link>{stock.low > 0 && <small>{stock.low} phân loại sắp hết</small>}</td>
                      <td>
                        <Tag tone={TONES[product.status] ?? "grey"}>{PRODUCT_STATUS[product.status] ?? product.status}</Tag>
                        {product.has_pending_request && <small><Link to={`/admin/approvals?q=${encodeURIComponent(product.sku)}`}>Có yêu cầu chờ duyệt</Link></small>}
                      </td>
                      <td><button type="button" className="ak-button is-small" aria-label={`Chỉnh sửa ${product.name}`} onClick={() => setEditing(product)}>Chỉnh sửa</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </ListState>
      </section>
      {editing && <ProductDialog product={editing === "new" ? null : editing} {...{ categories, brands, isAdmin }} onClose={() => setEditing(null)} onSaved={saved} />}
    </AdminPage>
  );
}
