import "../../../shared/styles/storefront.css";
export function Skeletons() {
  return (
    <div
      className="modern-product-grid"
      aria-busy="true"
      aria-label="Đang tải sản phẩm"
    >
      {[1, 2, 3, 4].map((i) => (
        <div className="shop-skeleton" key={i} />
      ))}
    </div>
  );
}
