import { ArrowRight, ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";

export function EmptyCart() {
  return (
    <section className="cc-empty">
      <span>
        <ShoppingCart size={38} />
      </span>
      <h2>Giỏ hàng của bạn đang trống</h2>
      <p>Khám phá vợt, giày và phụ kiện cầu lông để bắt đầu mua sắm.</p>
      <Link className="shop-button" to="/products">
        Khám phá sản phẩm <ArrowRight size={18} />
      </Link>
    </section>
  );
}
