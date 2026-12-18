import type { DemoHandler } from "../../../shared/api/demoTypes";

export const handler: DemoHandler = async ({ path, response }) => {
  if (path === "/chatbot/message")
    return response({
      data: {
        reply:
          "Trợ lý demo: bạn có thể tìm vợt Yonex, Victor, Li-Ning và thử giỏ hàng với 12 sản phẩm mẫu. Tài khoản, email và thanh toán cần kết nối Backend thật.",
      },
    });
  return undefined;
};
