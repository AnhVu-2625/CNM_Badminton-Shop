import "../../../shared/styles/management.css";
import { useManagement } from "../../../shared/management/context";
import { Badge, Modal, money } from "../../../shared/management/ui";
export function ManagementDialogs() {
  const { modal, selectedOrder, close, changeOrder, answerCancel } = useManagement();
  return (
    <>
      {modal === "order" && selectedOrder && (
        <Modal title={`Đơn hàng ${selectedOrder.code}`} close={close}>
          <div className="mg-modal-body">
            <Badge status={selectedOrder.status} />
            <h3>{selectedOrder.customer}</h3>
            <p>
              {selectedOrder.phone} ·{" "}
              {selectedOrder.date.split("-").reverse().join("/")}
            </p>
            <dl className="mg-order-details">
              <div>
                <dt>Tổng tiền</dt>
                <dd>{money(selectedOrder.total)}</dd>
              </div>
              <div>
                <dt>Phương thức</dt>
                <dd>{selectedOrder.method}</dd>
              </div>
              <div>
                <dt>Thanh toán</dt>
                <dd>
                  {selectedOrder.paid ? "Đã thanh toán" : "Chưa thanh toán"}
                </dd>
              </div>
              <div>
                <dt>Căng cước</dt>
                <dd>
                  {selectedOrder.stringing
                    ? "Có yêu cầu · 24 lbs / BG65 (minh họa)"
                    : "Không"}
                </dd>
              </div>
            </dl>
            {selectedOrder.stringing && (
              <p className="mg-info">
                Đơn căng cước chỉ được hủy trước khi xác nhận thực hiện.
              </p>
            )}
            {selectedOrder.paid && selectedOrder.status === "pending" && (
              <p className="mg-form-note">
                Bản demo không xử lý hoàn tiền Stripe. Hủy đơn chỉ minh họa
                trạng thái, không hoàn tiền thật.
              </p>
            )}
            {selectedOrder.cancelRequest && (
              <>
                <p className="mg-info">
                  Khách yêu cầu hủy: {selectedOrder.cancelRequest}
                </p>
                <div className="mg-form-actions">
                  <button
                    className="mg-button danger"
                    onClick={() => {
                      answerCancel(selectedOrder, true);
                      close();
                    }}
                  >
                    Đồng ý hủy
                  </button>
                  <button
                    className="mg-button"
                    onClick={() => {
                      answerCancel(selectedOrder, false);
                      close();
                    }}
                  >
                    Từ chối
                  </button>
                </div>
              </>
            )}
            <div className="mg-form-actions" hidden={!!selectedOrder.cancelRequest}>
              {selectedOrder.status === "pending" && (
                <>
                  <button
                    className="mg-button danger"
                    onClick={() => {
                      changeOrder(selectedOrder, "cancelled");
                      close();
                    }}
                  >
                    Hủy đơn demo
                  </button>
                  <button
                    className="mg-button"
                    onClick={() => {
                      changeOrder(selectedOrder, "confirmed");
                      close();
                    }}
                  >
                    Xác nhận đơn
                  </button>
                </>
              )}
              {selectedOrder.status === "confirmed" && (
                <button
                  className="mg-button"
                  onClick={() => {
                    changeOrder(selectedOrder, "shipping");
                    close();
                  }}
                >
                  Chuyển sang đang giao
                </button>
              )}
              {selectedOrder.status === "shipping" && (
                <button
                  className="mg-button"
                  onClick={() => {
                    changeOrder(selectedOrder, "completed");
                    close();
                  }}
                >
                  Xác nhận hoàn thành
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
