import { ChevronRight } from "lucide-react";
import "../../../shared/styles/management.css";
import { typeLabels } from "../../../shared/demo/index";
import { useManagement } from "../../../shared/management/context";
import { Badge, money } from "../../../shared/management/ui";
export function ApprovalsPanel() {
  const {
    searchBox,
    filteredRequests,
    setSelected,
    setReason,
    setModal,
    admin,
    update,
  } = useManagement();
  return (
    <section className="mg-card">
      {searchBox("Tìm tên sản phẩm đề xuất", [
        ["pending", "Chờ duyệt"],
        ["approved", "Đã duyệt"],
        ["rejected", "Từ chối"],
        ["withdrawn", "Đã rút"],
      ])}
      <div className="mg-table-scroll">
        <table className="mg-table">
          <thead>
            <tr>
              <th>Yêu cầu</th>
              <th>Loại đề xuất</th>
              <th>Người gửi</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filteredRequests.map((r) => (
              <tr key={r.id}>
                <td>
                  <strong>{r.name}</strong>
                  <small>
                    YC-{String(r.id).padStart(3, "0")} · Giá đề xuất:{" "}
                    {money(r.price)}
                  </small>
                </td>
                <td>{typeLabels[r.type]}</td>
                <td>{r.author}</td>
                <td>
                  <Badge status={r.status} request />
                </td>
                <td>
                  <button
                    className="mg-text-button"
                    onClick={() => {
                      setSelected(r.id);
                      setReason("");
                      setModal("review");
                    }}
                  >
                    {admin && r.status === "pending"
                      ? "Xem & duyệt"
                      : "Xem chi tiết"}
                    <ChevronRight size={14} />
                  </button>
                  {!admin && r.status === "pending" && (
                    <button
                      className="mg-text-button muted"
                      onClick={() =>
                        update((d) => {
                          d.requests.find((i) => i.id === r.id)!.status =
                            "withdrawn";
                        }, "Đã rút yêu cầu đang chờ duyệt")
                      }
                    >
                      Rút yêu cầu
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!filteredRequests.length && (
              <tr>
                <td colSpan={5} className="mg-empty">
                  Chưa có yêu cầu phù hợp.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
