import { ProductArt } from "../../catalog/components/Art";

type Props = { name: string; thumbnail: string | null; category: string | null };

/** The product's photo, or a drawing of its category when it has none. */
export function ProductPhoto({ name, thumbnail, category }: Props) {
  const product = {
    name,
    thumbnail: thumbnail ?? undefined,
    category: { slug: category ?? "" },
    specs: { color: "#0b6e76" },
  };
  return (
    <div className="rp-photo">
      <ProductArt product={product} />
    </div>
  );
}
