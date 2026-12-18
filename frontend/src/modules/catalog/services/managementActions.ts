import type { FormEvent } from "react";
import "../../../shared/styles/management.css";
import type {
  DemoProduct,
  DemoRequest,
} from "../../../shared/demo/index";
import type { ManagementBase } from "../../../shared/management/model";
import { nextId } from "../../../shared/management/ui";
export function createActions(core: ManagementBase) {
  const {
    setSelected,
    setForm,
    setModal,
    admin,
    form,
    state,
    selected,
    setNotice,
    update,
    actor,
    selectedProduct,
    close,
  } = core;
  function openProduct(product?: DemoProduct) {
    setSelected(product?.id || null);
    setForm({
      name: product?.name || "",
      sku: product?.sku || "",
      price: String(product?.price || 0),
      stock: String(product?.stock || 0),
      type: product ? "update" : "create",
      reason: "",
    });
    setModal(admin ? "product" : "request");
  }
  function saveProduct(e: FormEvent) {
    e.preventDefault();
    if (
      !form.name.trim() ||
      Number(form.price) < 0 ||
      !Number.isInteger(Number(form.stock)) ||
      Number(form.stock) < 0
    )
      return;
    if (admin) {
      if (
        state.products.some(
          (p) => p.sku === form.sku.trim() && p.id !== selected,
        )
      ) {
        setNotice("Mã SKU đã tồn tại. Vui lòng nhập mã khác.");
        return;
      }
      update(
        (d) => {
          if (selected) {
            const p = d.products.find((p) => p.id === selected);
            if (p) {
              p.name = form.name.trim();
              p.price = Number(form.price);
              p.sku = form.sku.trim();
            }
          } else
            d.products.push({
              id: nextId(d.products),
              name: form.name.trim(),
              sku: form.sku.trim(),
              price: Number(form.price),
              stock: 0,
              active: true,
              brand: "Demo",
            });
        },
        selected ? "Đã cập nhật sản phẩm" : "Đã thêm sản phẩm",
      );
    } else {
      update((d) => {
        d.requests.unshift({
          id: nextId(d.requests),
          author: actor,
          type: form.type as DemoRequest["type"],
          productId: selected || undefined,
          name: form.name.trim(),
          price: Number(form.price),
          stock: 0,
          reason: form.reason.trim(),
          status: "pending",
          oldName: selectedProduct?.name,
          oldPrice: selectedProduct?.price,
        });
      }, "Đã gửi yêu cầu, chờ Admin duyệt");
    }
    close();
  }
  return { openProduct, saveProduct };
}
