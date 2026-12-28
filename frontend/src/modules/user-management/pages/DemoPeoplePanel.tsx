import "../../../shared/styles/management.css";
import { useManagement } from "../../../shared/management/context";
export function DemoPeoplePanel() {
  const { searchBox, admin, state, matches, update } = useManagement();
  return (
    <section className="mg-card">
      {searchBox("Tìm tên, email hoặc số điện thoại")}
      <div className="mg-table-scroll">
        <table className="mg-table">
          <thead>
            <tr>
              <th>Người dùng</th>
              <th>Liên hệ</th>
              {admin && <th>Vai trò</th>}
              <th>Trạng thái</th>
              {admin && <th>Thao tác</th>}
            </tr>
          </thead>
          <tbody>
            {state.people
              .filter(
                (p) =>
                  (admin || p.role === "CUSTOMER") &&
                  matches(p.name + p.email + p.phone),
              )
              .map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    <small>UID-{p.id}</small>
                  </td>
                  <td>
                    {p.email}
                    <small>{p.phone}</small>
                  </td>
                  {admin && (
                    <td>
                      {
                        {
                          ADMIN: "Quản trị viên",
                          EMPLOYEE: "Nhân viên",
                          CUSTOMER: "Khách hàng",
                        }[p.role]
                      }
                    </td>
                  )}
                  <td>
                    <span
                      className={
                        "mg-badge " +
                        (p.active ? "status-approved" : "status-rejected")
                      }
                    >
                      {p.active ? "Hoạt động" : "Đã khóa"}
                    </span>
                  </td>
                  {admin && (
                    <td>
                      {p.role === "ADMIN" ? (
                        <span className="mg-subtle">Tài khoản đang dùng</span>
                      ) : (
                        <button
                          className="mg-text-button"
                          onClick={() =>
                            update(
                              (d) => {
                                d.people.find((i) => i.id === p.id)!.active =
                                  !p.active;
                              },
                              p.active
                                ? `Đã khóa tài khoản ${p.name}`
                                : `Đã mở tài khoản ${p.name}`,
                            )
                          }
                        >
                          {p.active ? "Khóa tài khoản" : "Mở khóa"}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
