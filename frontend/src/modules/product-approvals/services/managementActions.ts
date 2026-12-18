import "../../../shared/styles/management.css";
import type { ManagementBase } from "../../../shared/management/model";
import { nextId } from "../../../shared/management/ui";
export function createActions(core: ManagementBase) {
  const { admin, selectedRequest, reason, update, close } = core;
  function review(approved: boolean) {
    if (
      !admin ||
      !selectedRequest ||
      selectedRequest.status !== "pending" ||
      (!approved && !reason.trim())
    )
      return;
    const request = selectedRequest;
    update(
      (d) => {
        const r = d.requests.find((r) => r.id === request.id)!;
        r.status = approved ? "approved" : "rejected";
        r.reviewNote = reason.trim() || "Đã kiểm tra và phê duyệt.";
        if (!approved) return;
        if (r.type === "create")
          d.products.push({
            id: nextId(d.products),
            name: r.name,
            sku: `REQ-${r.id}`,
            price: r.price,
            stock: 0,
            active: true,
            brand: "Demo",
          });
        else {
          const p = d.products.find((p) => p.id === r.productId);
          if (p) {
            if (r.type === "deactivate") p.active = false;
            else {
              p.name = r.name;
              p.price = r.price;
            }
          }
        }
      },
      approved ? "Đã duyệt yêu cầu sản phẩm" : "Đã từ chối yêu cầu sản phẩm",
    );
    close();
  }
  return { review };
}
