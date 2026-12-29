import type { Product } from "../../../types";
export const categories = [
  "Vợt cầu lông",
  "Giày cầu lông",
  "Quả cầu lông",
  "Áo quần thể thao",
  "Phụ kiện",
].map((name, i) => ({
  id: i + 1,
  name,
  slug: [
    "vot-cau-long",
    "giay-cau-long",
    "qua-cau-long",
    "ao-quan-the-thao",
    "phu-kien",
  ][i],
}));
export const brands = ["Yonex", "Victor", "Li-Ning", "Mizuno"].map(
  (name, i) => ({ id: i + 1, name, slug: name.toLowerCase() }),
);
const rows: [string, number, number, number][] = [
  ["Yonex Astrox 100 ZZ", 4590000, 0, 0],
  ["Victor Thruster K 220H", 1490000, 0, 1],
  ["Li-Ning Axforce 80", 3690000, 0, 2],
  ["Yonex Nanoflare Play", 1190000, 0, 0],
  ["Yonex Power Cushion 65 Z3", 2790000, 1, 0],
  ["Mizuno Wave Claw 3", 2590000, 1, 3],
  ["Quả cầu Yonex Aerosensa 30", 690000, 2, 0],
  ["Áo cầu lông Victor Training", 390000, 3, 1],
  ["Cước Yonex BG65", 150000, 4, 0],
  ["Quấn cán Yonex Super Grap", 85000, 4, 0],
  ["Li-Ning Windstorm 72", 1990000, 0, 2],
  ["Túi vợt Victor BR League", 890000, 4, 1],
];
/** Photos of the same or a similar product, in the order of the rows above. */
const photos = [
  "yonex-astrox-100zz", "victor-thruster-k-220h", "lining-axforce-80", "yonex-nanoflare-play", "yonex-shb-65z3", "mizuno-wave-claw-3",
  "yonex-as30", "victor-at-7500m-xanh", "yonex-bg65", "yonex-ac102ex", "lining-windstorm-72", "victor-br7603e",
];
export const demoProducts: Product[] = rows.map(
  ([name, price, category, brand], i) => ({
    id: i + 1,
    name,
    slug: name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "-"),
    sku: `DEMO-${i + 1}`,
    thumbnail: `/images/products/${photos[i]}.webp`,
    base_price: price,
    category: categories[category],
    brand: brands[brand],
    status: "active",
    is_featured: i < 8,
    description: `${name}. Sản phẩm minh họa dành cho tập luyện và thi đấu cầu lông. Giá và tồn kho là dữ liệu demo.`,
    variants: (category === 1
      ? ["Size 39", "Size 40", "Size 41", "Size 42"]
      : category === 3
        ? ["M", "L", "XL"]
        : category === 0
          ? ["4U / G5", "3U / G5"]
          : ["Tiêu chuẩn"]
    ).map((name, j) => ({
      id: (i + 1) * 10 + j,
      sku: `DEMO-${i + 1}-${j}`,
      name,
      price,
      inventory: {
        quantity: [18, 4, 12, 25, 3, 15, 36, 22, 40, 60, 9, 6][i],
        min_stock: 3,
      },
    })),
  }),
);

export function catalog(): Product[] {
  try {
    const state = JSON.parse(
      localStorage.getItem("badminton-management-demo-v1") || "null",
    );
    if (!state?.products) return demoProducts;
    return (
      state.products as {
        id: number;
        name: string;
        sku: string;
        price: number;
        stock: number;
        active: boolean;
        brand: string;
      }[]
    )
      .filter((p) => p.active)
      .map((p) => {
        const original = demoProducts.find((item) => item.id === p.id);
        return {
          ...original,
          id: p.id,
          name: p.name,
          sku: p.sku,
          slug: original?.slug || "san-pham-" + p.id,
          base_price: p.price,
          status: "active",
          category: original?.category || categories[0],
          brand: original?.brand || { id: 99, name: p.brand, slug: "demo" },
          variants: (
            original?.variants || [
              {
                id: 10000 + p.id * 10,
                sku: p.sku,
                name: "Tiêu chuẩn",
                price: p.price,
              },
            ]
          ).map((v) => ({
            ...v,
            price: p.price,
            inventory: { quantity: p.stock, min_stock: 3 },
          })),
        } as Product;
      });
  } catch {
    return demoProducts;
  }
}
