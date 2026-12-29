import type { DialogField } from "../components/ActionDialog";
import {
  answerCancelRequest,
  confirmTransfer,
  moveOrder,
  refundTransfer,
  reportFailedDelivery,
  voidCounterSale,
  type MovePayload,
  type StaffOrder,
} from "./orderApi";

// What staff can do with an order: the words in the dialog, the details it asks for, and the request it sends.

export type Saved = { data: StaffOrder; message: string };
export type OrderAction = {
  id: string;
  title: string;
  hint?: string;
  confirm: string;
  danger?: boolean;
  fields: DialogField[];
  run: (id: number, values: Record<string, string>, order: StaffOrder) => Promise<Saved>;
};
const move = (status: MovePayload["status"]) => (id: number, values: Record<string, string>) =>
  moveOrder(id, { status, ...values });
const note: DialogField = { name: "note", label: "Ghi chú nội bộ", multiline: true };

/** By the status the order moves to. */
export const MOVES: Record<string, OrderAction> = {
  confirmed: {
    id: "confirmed",
    title: "Xác nhận đơn",
    confirm: "Xác nhận đơn",
    fields: [note],
    run: move("confirmed"),
  },
  shipping: {
    id: "shipping",
    title: "Giao cho vận chuyển",
    confirm: "Chuyển sang đang giao",
    run: move("shipping"),
    fields: [
      { name: "carrier", label: "Đơn vị vận chuyển", required: true },
      { name: "tracking_code", label: "Mã vận đơn" },
      note,
    ],
  },
  completed: {
    id: "completed",
    title: "Hoàn thành đơn",
    confirm: "Hoàn thành đơn",
    fields: [note],
    run: move("completed"),
    hint: "Chỉ bấm khi khách đã nhận hàng. Đơn COD sẽ được ghi nhận đã thanh toán.",
  },
  cancelled: {
    id: "cancelled",
    title: "Hủy đơn",
    confirm: "Hủy đơn",
    danger: true,
    run: move("cancelled"),
    hint: "Hàng được trả lại kho. Khách sẽ thấy lý do này.",
    fields: [{ name: "note", label: "Lý do hủy", required: true, multiline: true }],
  },
};
export const APPROVE: OrderAction = {
  id: "approve",
  title: "Đồng ý hủy đơn",
  confirm: "Đồng ý hủy",
  danger: true,
  hint: "Hàng được trả lại kho.",
  fields: [{ name: "note", label: "Lời nhắn cho khách", multiline: true }],
  run: (id, values) => answerCancelRequest(id, true, values.note || ""),
};
export const RECEIVED: OrderAction = {
  id: "received",
  title: "Xác nhận đã nhận tiền",
  confirm: "Đã nhận đủ tiền",
  fields: [note],
  hint: "Chỉ bấm khi tiền đã vào tài khoản của shop, đúng số tiền và nội dung là mã đơn.",
  run: (id, values) => confirmTransfer(id, values.note || ""),
};
export const FAILED_DELIVERY: OrderAction = {
  id: "failed-delivery",
  title: "Báo giao không thành công",
  confirm: "Ghi nhận",
  hint: "Đơn vẫn đang giao để hẹn khách lần sau. Khách sẽ thấy lý do này.",
  fields: [{ name: "note", label: "Lý do", required: true, multiline: true }],
  run: (id, values, order) => reportFailedDelivery(id, values.note, order.failed_deliveries),
};
export const REFUND: OrderAction = {
  id: "refund",
  title: "Ghi nhận đã hoàn tiền",
  confirm: "Đã hoàn tiền",
  fields: [note],
  hint: "Chỉ bấm khi đã chuyển trả khách đủ số tiền của đơn.",
  run: (id, values) => refundTransfer(id, values.note || ""),
};
export const VOID_SALE: OrderAction = {
  id: "void",
  title: "Hủy đơn bán nhầm",
  confirm: "Hủy đơn và hoàn tiền",
  danger: true,
  hint: "Hàng trở lại kho và đơn không còn tính doanh thu. Chỉ bấm khi đã nhận lại hàng và trả đủ tiền cho khách.",
  fields: [{ name: "note", label: "Lý do", required: true, multiline: true }],
  run: (id, values) => voidCounterSale(id, values.note),
};
export const REJECT: OrderAction = {
  id: "reject",
  title: "Từ chối hủy đơn",
  confirm: "Từ chối",
  hint: "Khách sẽ thấy lý do này.",
  fields: [{ name: "note", label: "Lý do từ chối", required: true, multiline: true }],
  run: (id, values) => answerCancelRequest(id, false, values.note),
};
