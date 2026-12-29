import type { Product } from "../../../types";
export const categories = [
  "Vợt cầu lông",
  "Giày cầu lông",
  "Quả cầu lông",
  "Áo quần thể thao",
  "Balo/Túi vợt",
  "Phụ kiện",
].map((name, i) => ({
  id: i + 1,
  name,
  slug: [
    "vot-cau-long",
    "giay-cau-long",
    "qua-cau-long",
    "ao-quan-the-thao",
    "balo-tui-vot",
    "phu-kien",
  ][i],
}));
export const brands = ["Yonex", "Victor", "Li-Ning", "Mizuno"].map(
  (name, i) => ({ id: i + 1, name, slug: name === "Li-Ning" ? "lining" : name.toLowerCase() }),
);

interface SeedRow {
  name: string;
  slug: string;
  sku: string;
  price: number;
  category: number;
  brand: number;
  featured: boolean;
  stock: number;
  description: string;
  specs: Record<string, string>;
  images: string[];
}

const rows: SeedRow[] = [
  {
    name: "Yonex Astrox 100ZZ",
    slug: "yonex-astrox-100zz",
    sku: "VOT-YX-100ZZ",
    price: 4890000,
    category: 0,
    brand: 0,
    featured: true,
    stock: 16,
    description:
      "Vợt tấn công đầu nặng dòng Astrox cao cấp của Yonex (Kurenai), đũa Extra Slim Shaft siêu cứng kết hợp công nghệ Namd cho cú smash uy lực.",
    specs: {
      weight_class: "4U (83g) / 3U (88g)",
      balance: "Đầu nặng (~301mm, Head Heavy)",
      flex: "Siêu cứng (Extra Stiff)",
      max_tension: "28 lbs",
      playing_style: "Tấn công mạnh mẽ, smash cắm cuối sân",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-yonex-astrox-100zz-kurenai-do-new-2021-5.webp",
      "https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-yonex-astrox-100zz-kurenai-do-new-2021-4.webp",
    ],
  },
  {
    name: "Victor Auraspeed 90K",
    slug: "victor-auraspeed-90k",
    sku: "VOT-VC-90K",
    price: 3990000,
    category: 0,
    brand: 1,
    featured: true,
    stock: 20,
    description:
      "Vợt tốc độ cao cấp của Victor, ứng dụng công nghệ Nano Fortify TR+ và khung khí động học giúp phản tạt nhanh, linh hoạt trên lưới.",
    specs: {
      weight_class: "4U (83g) / 3U (88g)",
      balance: "Cân bằng (~295mm)",
      flex: "Trung bình cứng",
      max_tension: "30 lbs",
      playing_style: "Công thủ toàn diện, thiên tốc độ & phản tạt",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-victor-ars-90k-ii_1742864225.jpg",
      "https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-victor-ars-90k-metallic_1743216145.jpg",
    ],
  },
  {
    name: "Li-Ning Axforce 80",
    slug: "lining-axforce-80",
    sku: "VOT-LN-AF80",
    price: 3590000,
    category: 0,
    brand: 2,
    featured: true,
    stock: 24,
    description:
      "Vợt công thủ mạnh mẽ dòng Axforce của Li-Ning, khung Box Wing Frame ổn định với Superb Carbon trợ lực và giảm rung cổ tay.",
    specs: {
      weight_class: "4U (83g) / 5U (78g)",
      balance: "Hơi nặng đầu (~300mm)",
      flex: "Trung bình",
      max_tension: "30 lbs",
      playing_style: "Toàn diện thiên công, trợ lực dễ làm quen",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-lining-axforce-80-chinh-hang-2.webp",
      "https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-lining-axforce-80-chinh-hang-1.webp",
    ],
  },
  {
    name: "Yonex Arcsaber 11 Pro",
    slug: "yonex-arcsaber-11-pro",
    sku: "VOT-YX-ARC11P",
    price: 4290000,
    category: 0,
    brand: 0,
    featured: true,
    stock: 14,
    description:
      "Yonex Arcsaber 11 Pro — dòng vợt điều cầu chính xác với Enhanced Arcsaber Frame và Pocketing Booster cho cảm giác cầu chắc chắn.",
    specs: {
      weight_class: "4U (83g) / 3U (88g)",
      balance: "Cân bằng (~295mm)",
      flex: "Cứng (Stiff)",
      max_tension: "28 lbs",
      playing_style: "Công thủ toàn diện, điều cầu chính xác",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-yonex-arcsaber-11-pro-chinh-hang-1.webp",
      "https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-yonex-arcsaber-11-pro_1743108741.jpg",
    ],
  },
  {
    name: "Yonex Nanoflare 700 Pro",
    slug: "yonex-nanoflare-700-pro",
    sku: "VOT-YX-NF700P",
    price: 4190000,
    category: 0,
    brand: 0,
    featured: true,
    stock: 18,
    description:
      "Vợt nhẹ đầu tốc độ Yonex Nanoflare 700 Pro với Sonic Flare System, vung vợt nhanh và hỗ trợ phòng thủ, chụp lưới linh hoạt.",
    specs: {
      weight_class: "4U (83g) / 5U (78g)",
      balance: "Nhẹ đầu (Head Light)",
      flex: "Trung bình",
      max_tension: "28 lbs",
      playing_style: "Tốc độ, phản tạt, dễ làm quen",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/gallery/vot-cau-long-yonex-nanoflare-700-pro-chinh-hang_1727042472.webp",
      "https://cdn.shopvnb.com/uploads/gallery/vot-cau-long-yonex-nanoflare-700-pro-chinh-hang-1_1724277329.webp",
    ],
  },
  {
    name: "Li-Ning Halbertec 8000",
    slug: "lining-halbertec-8000",
    sku: "VOT-LN-HB8000",
    price: 3790000,
    category: 0,
    brand: 2,
    featured: true,
    stock: 16,
    description:
      "Vợt cân bằng kiểm soát Li-Ning Halbertec 8000 carbon T1100 + ACC-Rif Tech, ổn định mặt vợt và phản công nhanh.",
    specs: {
      weight_class: "4U (83g) / 3U (88g)",
      balance: "Cân bằng (~295mm)",
      flex: "Trung bình cứng",
      max_tension: "30 lbs",
      playing_style: "Công thủ toàn diện, kiểm soát cầu tốt",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/gallery/vot-cau-long-lining-halbertec-8000-chinh-hang..webp",
      "https://cdn.shopvnb.com/uploads/gallery/vot-cau-long-lining-halbertec-8000-chinh-hang-1.jpg",
    ],
  },
  {
    name: "Yonex Power Cushion 65Z3",
    slug: "yonex-shb-65z3",
    sku: "GIAY-YX-65Z3",
    price: 3290000,
    category: 1,
    brand: 0,
    featured: true,
    stock: 27,
    description:
      "Giày thi đấu toàn diện Yonex SHB 65Z3 tích hợp đệm Power Cushion+ êm ái và đế Radial Blade Sole chống trượt đa hướng.",
    specs: {
      upper: "Synthetic Leather + Double Raschel Mesh",
      midsole: "Power Cushion+",
      outsole: "Radial Blade Sole",
      size_range: "EU 40 - 42",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/san_pham/giay-cau-long-yonex-65z3-slim_1741396950.webp",
      "https://cdn.shopvnb.com/uploads/san_pham/giay-cau-long-yonex-65z3-wide_1741397103.webp",
    ],
  },
  {
    name: "Victor A970NitroLite",
    slug: "victor-a970nl",
    sku: "GIAY-VC-A970",
    price: 2790000,
    category: 1,
    brand: 1,
    featured: false,
    stock: 21,
    description:
      "Giày cầu lông Victor A970 NitroLite siêu nhẹ, đàn hồi nhạy bén và cố định cổ chân chắc chắn.",
    specs: {
      upper: "Microfiber PU + V-Tough",
      midsole: "NitroLite Foam",
      outsole: "VSR Anti-Slip Rubber",
      size_range: "EU 40 - 42",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/gallery/giay-cau-long-victor-a970-nl-a-chinh-hang_1761591584.webp",
    ],
  },
  {
    name: "Mizuno Wave Fang 2",
    slug: "mizuno-wave-fang-2",
    sku: "GIAY-MZ-WF2",
    price: 2890000,
    category: 1,
    brand: 3,
    featured: false,
    stock: 12,
    description:
      "Giày cầu lông Mizuno Wave Fang 2 Nhật Bản, công nghệ Mizuno Wave ổn định cổ chân và đế XG Rubber bám sân.",
    specs: {
      upper: "Da nhân tạo + lưới thoáng khí",
      midsole: "Mizuno Wave + Enerzy",
      outsole: "XG Rubber",
      size_range: "EU 41 - 42",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/gallery/giay-cau-long-mizuno-wave-fang-2-trang-xanh-chinh-hang-71ga231351_1773713100.webp",
      "https://cdn.shopvnb.com/uploads/gallery/giay-cau-long-mizuno-wave-fang-2-trang-xanh-chinh-hang-71ga231351-1_1773713106.webp",
    ],
  },
  {
    name: "Ống cầu Yonex AS-30",
    slug: "yonex-as30",
    sku: "CAU-YX-AS30",
    price: 920000,
    category: 2,
    brand: 0,
    featured: true,
    stock: 30,
    description:
      "Ống cầu lông Yonex Aerosensa 30 (12 quả) làm từ 16 lông cánh ngỗng tuyển chọn chuẩn thi đấu quốc tế.",
    specs: {
      material: "16 lông cánh ngỗng tự nhiên",
      pack: "Ống 12 quả",
      speed: "77",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/san_pham/ong-cau-long-yonex-as30-1.webp",
    ],
  },
  {
    name: "Ống cầu Victor Master Ace",
    slug: "victor-master-ace",
    sku: "CAU-VC-MA",
    price: 560000,
    category: 2,
    brand: 1,
    featured: false,
    stock: 40,
    description:
      "Ống cầu lông Victor Master Ace (12 quả) đường bay đầm, bền lông, tối ưu cho phong trào và CLB.",
    specs: {
      material: "Lông gia cầm tuyển chọn",
      pack: "Ống 12 quả",
      speed: "77",
    },
    images: [
      "https://dkjulgymkya8y.cloudfront.net/victor/en_us/product-1451_0_20230419163841.webp",
    ],
  },
  {
    name: "Áo Yonex Tournament TRM3144",
    slug: "yonex-tournament-tee",
    sku: "AO-YX-TM",
    price: 590000,
    category: 3,
    brand: 0,
    featured: false,
    stock: 38,
    description:
      "Áo cầu lông thi đấu Yonex công nghệ VeryCOOL thoáng khí, thấm hút mồ hôi và co giãn 4 chiều.",
    specs: {
      material: "100% Polyester VeryCOOL",
      size_range: "M / L",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/gallery/ao-cau-long-yonex-trm3144-tw2-white-chinh-hang_1794942393.webp",
      "https://cdn.shopvnb.com/uploads/gallery/ao-cau-long-yonex-trm3144-tw2-aruba-blue-chinh-hang_1794942387.webp",
    ],
  },
  {
    name: "Túi vợt Victor BR9216EX (Dòng BR92)",
    slug: "victor-br9212",
    sku: "BALO-VC-9212",
    price: 1190000,
    category: 4,
    brand: 1,
    featured: false,
    stock: 12,
    description:
      "Túi vợt cầu lông Victor dòng BR92 (BR9216EX AB Trắng Xanh Dương) nhiều ngăn chuyên dụng: ngăn vợt cách nhiệt, ngăn giày riêng thoáng khí.",
    specs: {
      material: "Polyester + PU",
      capacity: "6 vợt + ngăn giày riêng",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/gallery/tui-cau-long-victor-br9216ex-ab-trang-xanh-duong-chinh-hang_1793752150.webp",
    ],
  },
  {
    name: "Quấn cán Yonex AC102EX",
    slug: "yonex-ac102ex",
    sku: "PK-YX-AC102",
    price: 120000,
    category: 5,
    brand: 0,
    featured: false,
    stock: 100,
    description:
      "Quấn cán vợt cầu lông Yonex Super Grap AC102EX (cuộn lẻ) chính hãng, êm tay, bám tốt và thấm mồ hôi.",
    specs: {
      material: "Polyurethane cao cấp",
      size: "25mm × 1200mm × 0.6mm",
      pack: "Cuộn lẻ (1 cái)",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/san_pham/quan-can-yonex-xin-ac102ex-cai--1.webp",
    ],
  },
  {
    name: "Dây cước căng vợt Yonex BG65",
    slug: "yonex-bg65",
    sku: "PK-YX-BG65",
    price: 145000,
    category: 5,
    brand: 0,
    featured: false,
    stock: 90,
    description:
      "Dây cước cầu lông Yonex BG-65 đường kính 0.70mm siêu bền, giữ lực căng ổn định cho phong trào và tập luyện.",
    specs: {
      material: "Multifilament Nylon",
      size: "0.70mm × 10m",
    },
    images: [
      "https://cdn.shopvnb.com/uploads/san_pham/day-cuoc-cang-vot-yonex-bg-65_1739748843.jpg",
    ],
  },
];

export const demoProducts: Product[] = rows.map((row, i) => ({
  id: i + 1,
  name: row.name,
  slug: row.slug,
  sku: row.sku,
  base_price: row.price,
  category: categories[row.category],
  brand: brands[row.brand],
  status: "active",
  is_featured: row.featured,
  thumbnail: row.images[0],
  short_description: row.description,
  description: row.description,
  specs: row.specs,
  images: row.images.map((path, idx) => ({
    id: (i + 1) * 100 + idx + 1,
    path,
    is_primary: idx === 0,
  })),
  variants: (row.category === 1
    ? ["40", "41", "42"]
    : row.category === 3
      ? ["M", "L"]
      : row.category === 0
        ? ["4U G5", "3U G5"]
        : ["Tiêu chuẩn"]
  ).map((vName, j) => ({
    id: (i + 1) * 10 + j,
    sku: `${row.sku}-${j + 1}`,
    name: vName,
    price: row.price,
    inventory: {
      quantity: row.stock,
      min_stock: 5,
    },
  })),
}));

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
