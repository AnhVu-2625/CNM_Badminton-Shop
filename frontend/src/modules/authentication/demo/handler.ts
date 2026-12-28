import type { DemoHandler } from "../../../shared/api/demoTypes";
import {
  demoSession,
  loginDemo,
  logoutDemo,
} from "../../authentication/demo/session";
import { mergeGuestCart } from "../../cart-checkout/demo/cart";

export const handler: DemoHandler = async ({
  path,
  method,
  body,
  response,
  fail,
}) => {
  if (path === "/auth/login" && method === "post") {
    try {
      const session = await loginDemo(body.login || "", body.password || "");
      if (session.user.roles.includes("CUSTOMER")) mergeGuestCart();
      return response({ data: { token: session.token, user: session.user } });
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Đăng nhập thất bại.");
    }
  }
  if (path === "/auth/register" || path.startsWith("/auth/register/")) {
    return fail("Đăng ký cần xác minh email trên bản kết nối máy chủ.", 422);
  }
  if (path === "/auth/me") {
    const session = demoSession();
    if (!session) return fail("Phiên đăng nhập đã hết hạn.", 401);
    return response({ data: session.user });
  }
  if (path === "/auth/logout") {
    logoutDemo();
    return response({ message: "Đã đăng xuất." });
  }
  return undefined;
};
