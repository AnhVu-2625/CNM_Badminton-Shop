import type { ManagementState } from "../../../shared/demo/types";
export const seed = (): Pick<ManagementState, "coupons"> => ({
  coupons: [
    { id: 1, code: "BADMINTON10", percent: 10, minimum: 500000, active: true },
    { id: 2, code: "WELCOME15", percent: 15, minimum: 1500000, active: false },
  ],
});
