import "../../../shared/styles/management.css";
import {
  initialManagement,
  managementKey,
} from "../../../shared/demo/index";
import { useManagement } from "../../../shared/management/context";
import { Modal } from "../../../shared/management/ui";
export function ManagementDialogs() {
  const { modal, close, setState, setNotice } = useManagement();
  return (
    <>
      {modal === "reset" && (
        <Modal title="Đặt lại dữ liệu demo?" close={close}>
          <div className="mg-modal-body">
            <p>
              Khôi phục dữ liệu mẫu của cả Admin và Nhân viên. Các thao tác bạn
              vừa thử trong khu vực quản trị demo sẽ được xóa.
            </p>
            <div className="mg-form-actions">
              <button className="mg-button secondary" onClick={close}>
                Giữ dữ liệu
              </button>
              <button
                className="mg-button"
                onClick={() => {
                  const data = initialManagement();
                  localStorage.setItem(managementKey, JSON.stringify(data));
                  setState(data);
                  close();
                  setNotice("Đã khôi phục dữ liệu mẫu.");
                }}
              >
                Đặt lại demo
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
