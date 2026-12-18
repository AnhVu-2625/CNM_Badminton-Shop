import type { ManagementState } from "../../../shared/demo/types";
export const seed = (): Pick<ManagementState, "requests"> => ({
  requests: [
    {
      id: 1,
      author: "Trần Minh Khoa",
      type: "update",
      productId: 2,
      name: "Victor Thruster K 220H",
      price: 1390000,
      stock: 4,
      reason: "Đề xuất điều chỉnh giá theo chương trình tháng 12.",
      status: "pending",
      oldName: "Victor Thruster K 220H",
      oldPrice: 1490000,
    },

    {
      id: 2,
      author: "Trần Minh Khoa",
      type: "create",
      name: "Yonex Arcsaber 7 Play",
      price: 1290000,
      stock: 0,
      reason: "Bổ sung lựa chọn công thủ toàn diện cho người mới.",
      status: "pending",
    },

    {
      id: 3,
      author: "Trần Minh Khoa",
      type: "update",
      productId: 1,
      name: "Yonex Astrox 100 ZZ",
      price: 4590000,
      stock: 18,
      reason: "Cập nhật mô tả thông số.",
      status: "approved",
      reviewNote: "Thông tin đã được kiểm tra.",
    },
  ],
});
