import "../../../shared/styles/management.css";
import { useManagement } from "../../../shared/management/context";
import { Modal } from "../../../shared/management/ui";
export function ManagementDialogs() {
  const {
    modal,
    selectedProduct,
    admin,
    close,
    saveStock,
    stockChange,
    setStockChange,
    stockReason,
    setStockReason,
  } = useManagement();
  return (
    <>
      {modal === "stock" && selectedProduct && (
        <Modal
          title={admin ? "Giao dịch kho demo" : "Nhập hàng demo"}
          close={close}
        >
          <form className="mg-form" onSubmit={saveStock}>
            <h3>{selectedProduct.name}</h3>
            <p>
              Tồn hiện tại: <strong>{selectedProduct.stock}</strong>
            </p>
            <label>
              Số lượng {admin ? "(số âm để giảm tồn)" : "nhập thêm"}
              <input
                type="number"
                required
                min={admin ? -selectedProduct.stock : 1}
                step="1"
                value={stockChange}
                onChange={(e) => setStockChange(e.target.value)}
              />
            </label>
            <label>
              Lý do
              <textarea
                required
                rows={3}
                value={stockReason}
                onChange={(e) => setStockReason(e.target.value)}
              />
            </label>
            <div className="mg-form-actions">
              <button
                className="mg-button secondary"
                type="button"
                onClick={close}
              >
                Hủy
              </button>
              <button
                className="mg-button"
                disabled={Number(stockChange) === 0}
              >
                Xác nhận
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
