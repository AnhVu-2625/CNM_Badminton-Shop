import { isSoldOut } from "../services/stock";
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
  if (method === "get" && path === "/products") {
    const products = catalog().filter(
      (p) =>
        (!params.get("category") ||
          p.category?.slug === params.get("category")) &&
        (!params.get("brand") || p.brand?.slug === params.get("brand")) &&
        p.name
          .toLocaleLowerCase("vi")
          .includes((params.get("q") || "").toLocaleLowerCase("vi")) &&
        p.base_price >= Number(params.get("min_price") || 0) &&
        p.base_price <= Number(params.get("max_price") || Infinity),
    );
    if (params.get("sort") === "price_asc")
      products.sort((a, b) => a.base_price - b.base_price);
    if (params.get("sort") === "price_desc")
      products.sort((a, b) => b.base_price - a.base_price);
    products.sort((a, b) => Number(isSoldOut(a)) - Number(isSoldOut(b)));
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
  if (method === "get" && path.startsWith("/products/")) {
    const product = catalog().find((p) => p.slug === path.split("/").pop());
    if (!product) return fail("Không tìm thấy sản phẩm demo.", 404);
    return response({ data: product });
  }
  return undefined;
};
