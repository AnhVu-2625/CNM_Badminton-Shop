import type { DemoHandler } from "../../../shared/api/demoTypes";
import { readManagement } from "../../../shared/demo/store";
import { demoSession } from "../../authentication/demo/session";

export const handler: DemoHandler = async ({
  path,
  method,
  response,
  fail,
}) => {
  if (path === "/my/orders" && method === "get") {
    const session = demoSession();
    if (!session) return fail("Vui lòng đăng nhập.", 401);

    return response({
      data: readManagement()
        .orders.filter((o) => o.userId === session.user.id)
        .map((o) => ({
          ...o,
          customer_name: o.customer,
          customer_phone: o.phone,
          created_at: o.date + "T12:00:00",
          payment_method: o.method.toLowerCase(),
          payment_status: o.paid ? "paid" : "unpaid",
        })),
    });
  }
  return undefined;
};
