import type { DemoHandler } from "../../../shared/api/demoTypes";

const DEMO_REVIEWS = [
  {
    id: 1,
    user_id: 3,
    product_id: 1,
    order_item_id: 1,
    rating: 5,
    content: "Vợt đánh đầm tay, giao hàng đúng hẹn và đóng gói cẩn thận.",
    images: [],
    status: "approved",
    created_at: "2026-12-18T10:00:00Z",
    user: { id: 3, name: "Khách Hàng Demo", avatar: null },
    product: { id: 1, name: "Yonex Astrox 100ZZ", slug: "yonex-astrox-100zz" },
  },
];

export const handler: DemoHandler = async ({ method, path, response }) => {
  if (method === "GET" && /^\/products\/[^/]+\/reviews$/.test(path)) {
    return response({
      current_page: 1,
      data: DEMO_REVIEWS,
      total: DEMO_REVIEWS.length,
      per_page: 10,
      last_page: 1,
      summary: {
        average: 5,
        count: 1,
        distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 1 },
      },
    });
  }
  if (method === "GET" && path === "/reviews/eligible") {
    return response({ data: [] });
  }
  if (method === "GET" && path === "/reviews/mine") {
    return response({
      current_page: 1,
      data: DEMO_REVIEWS,
      total: DEMO_REVIEWS.length,
      per_page: 10,
      last_page: 1,
    });
  }
  if (method === "GET" && path === "/admin/reviews") {
    return response({
      current_page: 1,
      data: DEMO_REVIEWS,
      total: DEMO_REVIEWS.length,
      per_page: 15,
      last_page: 1,
    });
  }
  return undefined;
};
