import { useState } from "react";
import type { Product } from "../../../types/index";

// Real product photographs from the sourced catalog, used for category banners only.
const categoryPhotos: Record<string, string> = {
  "vot-cau-long": "/images/products/large/yonex-astrox-100zz.webp",
  "giay-cau-long": "/images/products/large/kumpoo-kh-g712.webp",
  "qua-cau-long": "/images/products/large/ba-sao.webp",
  "ao-quan-the-thao": "/images/products/large/hundred-6m125-1-nam-den.webp",
  "phu-kien": "/images/products/large/gosen-ryzonic-65.webp",
  "balo-tui-vot": "/images/products/large/kamito-elite-max.webp"
};

export function ProductArt({ product, hero = false }: {
  product?: Partial<Omit<Product, "category">> & { category?: { slug: string } };
  hero?: boolean;
}) {
  const [failed, setFailed] = useState("");
  const photo = product?.images?.find((image) => image.is_primary)?.path
    || product?.thumbnail || product?.images?.[0]?.path
    || (!product?.name && !product?.slug ? categoryPhotos[product?.category?.slug || "vot-cau-long"] : undefined);
  if (!photo || failed === photo) {
    return <span className="product-photo-missing" role="img" aria-label="Chưa có ảnh sản phẩm">Chưa có ảnh sản phẩm</span>;
  }
  return <img className="product-photo" src={photo} alt={product?.name || "Dụng cụ cầu lông thực tế"}
    loading={hero ? "eager" : "lazy"} decoding="async" onError={() => setFailed(photo)} />;
}
