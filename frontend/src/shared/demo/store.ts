import type { ManagementState } from "./types";
export const managementKey = "badminton-management-demo-v1";
const seedModules = import.meta.glob<{ seed: () => Partial<ManagementState> }>(
  "../../modules/*/demo/management-seed.ts",
  { eager: true },
);
export function initialManagement(): ManagementState {
  return Object.assign(
    {
      logs: [
        {
          id: 1,
          text: "Đã tạo dữ liệu minh họa cho khu vực quản trị.",
          actor: "Hệ thống demo",
          date: "2026-12-16T08:00:00+07:00",
        },
      ],
    },
    ...Object.keys(seedModules)
      .sort()
      .map((key) => seedModules[key].seed()),
  ) as ManagementState;
}
export function readManagement(): ManagementState {
  try {
    const value = JSON.parse(localStorage.getItem(managementKey) || "null");
    if (
      value &&
      Array.isArray(value.products) &&
      Array.isArray(value.orders) &&
      Array.isArray(value.logs)
    )
      return value;
  } catch {
    /* Restore invalid sample data. */
  }
  return initialManagement();
}
