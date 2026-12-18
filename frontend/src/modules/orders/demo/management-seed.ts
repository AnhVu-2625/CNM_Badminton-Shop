import type { ManagementState } from "../../../shared/demo/types";
export const seed = (): Pick<ManagementState, "orders"> => ({
  orders: [
    4590000, 2980000, 2790000, 690000, 3690000, 1190000, 2590000, 890000,
  ].map((total, i) => ({
    id: i + 1,
    code: `BS-2612-${1048 - i}`,
    customer: [
      "Nguyễn Minh Anh",
      "Trần Hoàng Nam",
      "Lê Thu Hà",
      "Phạm Đức Huy",
      "Võ Ngọc Linh",
      "Đặng Quốc Bảo",
      "Bùi Thanh Tâm",
      "Đỗ Gia Hân",
    ][i],
    phone: `09000000${String(i + 1).padStart(2, "0")}`,
    total,
    status: [
      "pending",
      "pending",
      "confirmed",
      "shipping",
      "completed",
      "completed",
      "completed",
      "cancelled",
    ][i],
    paid: [false, true, true, false, true, true, true, false][i],
    method: i % 2 ? "Stripe test" : "COD",
    date: `2026-12-${String(16 - i).padStart(2, "0")}`,
    employeeId: i < 5 ? 2 : 3,
    stringing: i === 0 || i === 4,
  })),
});
