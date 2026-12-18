import type { ManagementState } from "../../../shared/demo/types";
export const seed = (): Pick<ManagementState, "people"> => ({
  people: [
    {
      id: 1,
      name: "Nguyễn Hoàng An",
      email: "admin@badminton.local",
      phone: "0900000091",
      role: "ADMIN",
      active: true,
    },

    {
      id: 2,
      name: "Trần Minh Khoa",
      email: "staff@badminton.local",
      phone: "0900000092",
      role: "EMPLOYEE",
      active: true,
    },

    {
      id: 3,
      name: "Lê Mai Phương",
      email: "staff2@badminton.local",
      phone: "0900000093",
      role: "EMPLOYEE",
      active: true,
    },

    {
      id: 4,
      name: "Nguyễn Minh Anh",
      email: "customer@badminton.local",
      phone: "0900000001",
      role: "CUSTOMER",
      active: true,
    },

    {
      id: 5,
      name: "Trần Hoàng Nam",
      email: "nam@example.test",
      phone: "0900000002",
      role: "CUSTOMER",
      active: true,
    },

    {
      id: 6,
      name: "Lê Thu Hà",
      email: "ha@example.test",
      phone: "0900000003",
      role: "CUSTOMER",
      active: false,
    },
  ],
});
