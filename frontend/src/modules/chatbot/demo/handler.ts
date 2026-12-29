import type { DemoHandler } from "../../../shared/api/demoTypes";

export const handler: DemoHandler = async ({ path, body, response }) => {
  if (path === "/chatbot/message") {
    const text = String((body as { message?: string })?.message || "").trim();
    const askingOrder = /đơn|order|ord-/i.test(text);
    return response({
      data: {
        reply: askingOrder
          ? "Chế độ demo không lưu đơn cá nhân. Vui lòng kết nối Backend thật và đăng nhập để tra cứu đơn của riêng bạn."
          : "Trợ lý demo: bạn có thể tìm vợt Yonex, Victor, Li-Ning và xem giá/tồn kho thực tế khi nối Backend Laravel.",
        mode: "rule-based",
        products: [],
        orders: [],
      },
    });
  }
  return undefined;
};
