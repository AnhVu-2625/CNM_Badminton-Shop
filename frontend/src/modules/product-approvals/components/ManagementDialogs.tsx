import { Check } from "lucide-react";
import "../../../shared/styles/management.css";
import { typeLabels } from "../../../shared/demo/index";
import { useManagement } from "../../../shared/management/context";
import { Badge, Modal, money } from "../../../shared/management/ui";
export function ManagementDialogs() {
  const { modal, selectedRequest, close, admin, reason, setReason, review } =
    useManagement();
  return (
    <>
      {modal === "review" && selectedRequest && (
        <Modal
          title={`Yêu cầu YC-${String(selectedRequest.id).padStart(3, "0")}`}
          close={close}
        >
          <div className="mg-modal-body">
            <Badge status={selectedRequest.status} request />
            <h3>{selectedRequest.name}</h3>
            <p>{selectedRequest.reason}</p>
            <div className="mg-review-comparison">
              <div>
                <span>Dữ liệu hiện tại</span>
                <strong>
                  {selectedRequest.oldName || "Sản phẩm chưa tồn tại"}
                </strong>
                <b>
                  {selectedRequest.oldPrice
                    ? money(selectedRequest.oldPrice)
                    : "—"}
                </b>
              </div>
              <div>
                <span>
                  Đề xuất {typeLabels[selectedRequest.type].toLowerCase()}
                </span>
                <strong>{selectedRequest.name}</strong>
                <b>{money(selectedRequest.price)}</b>
              </div>
            </div>
            {selectedRequest.reviewNote && (
              <p className="mg-info">
                Phản hồi Admin: {selectedRequest.reviewNote}
              </p>
            )}
            {admin && selectedRequest.status === "pending" && (
              <>
                <label className="mg-field">
                  Ghi chú / lý do từ chối
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={3}
                    placeholder="Bắt buộc nhập lý do khi từ chối"
                  />
                </label>
                <div className="mg-form-actions">
                  <button
                    className="mg-button danger"
                    disabled={!reason.trim()}
                    onClick={() => review(false)}
                  >
                    Từ chối
                  </button>
                  <button className="mg-button" onClick={() => review(true)}>
                    <Check size={17} /> Phê duyệt
                  </button>
                </div>
              </>
            )}
            {!admin && (
              <p className="mg-form-note">
                Nhân viên không có quyền tự duyệt yêu cầu.
              </p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
