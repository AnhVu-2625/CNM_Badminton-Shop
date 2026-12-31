import type { DemoHandler } from "../../../shared/api/demoTypes";
import { brands, catalog, categories } from "../../catalog/demo/catalog";

export const handler: DemoHandler = async ({
  path,
  method,
  params,
  response,
  fail,
}) => {
  if (method === "get" && path === "/categories")
    return response({ data: categories });
  if (method === "get" && path === "/brands") return response({ data: brands });
  if (method === "get" && path === "/shop-info") {
    return response({
      data: {
        name: "Badminton Shop",
        address: "105 đường 3/2, Hải Châu, Đà Nẵng",
        phone: "0345678989",
        email: "support@badminton.local",
        hours: "08:00 - 21:00 (Thứ 2 - Chủ nhật)",
        shipping_note: "Giao hàng toàn quốc, miễn phí cho đơn từ 1.000.000đ.",
      },
    });
  }
  if (method === "get" && path === "/products") {
    const featuredParam = params.get("featured");
    const products = catalog().filter(
      (p) =>
        (!params.get("category") ||
          p.category?.slug === params.get("category")) &&
        (!params.get("brand") || p.brand?.slug === params.get("brand")) &&
        (!featuredParam ||
          Boolean(p.is_featured) ===
            (featuredParam === "1" || featuredParam === "true")) &&
        p.name
          .toLocaleLowerCase("vi")
          .includes((params.get("q") || "").toLocaleLowerCase("vi")) &&
        p.base_price >= Number(params.get("min_price") || 0) &&
        p.base_price <= Number(params.get("max_price") || Infinity),
    );
    const sort = params.get("sort");
    if (sort === "price_asc")
      products.sort((a, b) => a.base_price - b.base_price);
    else if (sort === "price_desc")
      products.sort((a, b) => b.base_price - a.base_price);
    else if (sort === "name")
      products.sort((a, b) => a.name.localeCompare(b.name, "vi"));
    else if (sort === "name_desc")
      products.sort((a, b) => b.name.localeCompare(a.name, "vi"));
    const total = products.length,
      perPage = Math.max(1, Math.min(50, Number(params.get("per_page") || 12))),
      page = Math.max(1, Number(params.get("page") || 1));
    return response({
      data: products.slice((page - 1) * perPage, page * perPage),
      total,
      current_page: page,
      last_page: Math.ceil(total / perPage),
    });
  }
  if (method === "get" && /^\/products\/[^/]+$/.test(path)) {
    const slug = path.split("/").pop();
    const product = catalog().find((p) => p.slug === slug);
    if (!product) return fail("Không tìm thấy sản phẩm demo.", 404);
    return response({ data: product });
  }
  return undefined;
};
