import "../../../shared/styles/management.css";
import { useManagement } from "../../../shared/management/context";
import { Modal } from "../../../shared/management/ui";
export function ManagementDialogs() {
  const { modal, admin, selected, close, form, saveProduct, setForm } =
    useManagement();
  return (
    <>
      {(modal === "product" || modal === "request") && (
        <Modal
          title={
            admin
              ? selected
                ? "Chỉnh sửa sản phẩm"
                : "Thêm sản phẩm demo"
              : "Gửi yêu cầu sản phẩm"
          }
          close={close}
        >
          <form onSubmit={saveProduct} className="mg-form">
            {!admin && (
              <label>
                Loại yêu cầu
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                >
                  <option value={selected ? "update" : "create"}>
                    {selected ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm mới"}
                  </option>
                  {selected && (
                    <option value="deactivate">Ngừng kinh doanh</option>
                  )}
                </select>
              </label>
            )}
            <label>
              Tên sản phẩm
              <input
                required
                maxLength={120}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            {admin && (
              <label>
                Mã SKU
                <input
                  required
                  maxLength={40}
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                />
              </label>
            )}
            <label>
              Giá bán / giá đề xuất (₫)
              <input
                required
                type="number"
                min="0"
                step="1000"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </label>
            {!admin && (
              <label>
                Lý do đề xuất
                <textarea
                  required
                  rows={3}
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                />
              </label>
            )}
            <p className="mg-form-note">
              {admin
                ? "Sản phẩm mới bắt đầu với tồn kho 0. Nhập hàng tại mục Kho hàng."
                : "Yêu cầu không thay đổi dữ liệu sản phẩm cho đến khi Admin duyệt."}
            </p>
            <div className="mg-form-actions">
              <button
                type="button"
                className="mg-button secondary"
                onClick={close}
              >
                Hủy
              </button>
              <button className="mg-button" type="submit">
                {admin ? "Lưu sản phẩm" : "Gửi yêu cầu"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
