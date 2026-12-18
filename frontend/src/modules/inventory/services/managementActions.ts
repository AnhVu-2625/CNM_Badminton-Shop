import type { FormEvent } from "react";
import "../../../shared/styles/management.css";
import type { ManagementBase } from "../../../shared/management/model";
export function createActions(core: ManagementBase) {
  const {
    stockChange,
    selectedProduct,
    admin,
    stockReason,
    update,
    selected,
    close,
  } = core;
  function saveStock(e: FormEvent) {
    e.preventDefault();
    const qty = Number(stockChange);
    if (
      !selectedProduct ||
      !Number.isInteger(qty) ||
      qty === 0 ||
      selectedProduct.stock + qty < 0 ||
      (!admin && qty < 0) ||
      !stockReason.trim()
    )
      return;
    update(
      (d) => {
        d.products.find((p) => p.id === selected)!.stock += qty;
      },
      `${qty > 0 ? "Nhập" : "Điều chỉnh"} kho ${selectedProduct.sku}: ${qty > 0 ? "+" : ""}${qty}. Lý do: ${stockReason}`,
    );
    close();
  }
  return { saveStock };
}
