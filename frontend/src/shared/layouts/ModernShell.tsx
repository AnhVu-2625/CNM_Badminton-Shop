import {
  ArrowUpRight,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { demoHome } from "../../modules/authentication/demo/session";
import { categories } from "../../modules/catalog/services/categories";
import { api } from "../../services/api";
import { demoMode } from "../../services/demo";
import type { User } from "../../types/index";
import "../styles/storefront.css";
export function ModernShell({
  children,
  user,
  logout,
  chat,
}: {
  children: ReactNode;
  user: User | null;
  logout: () => void;
  chat: ReactNode;
}) {
  const [q, setQ] = useState(""),
    [open, setOpen] = useState(false),
    [count, setCount] = useState(0);

  const navigate = useNavigate(),
    location = useLocation();

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const refresh = () =>
      api
        .get("/cart")
        .then((r) => {
          if (r.data.cart_token)
            localStorage.setItem("cart_token", r.data.cart_token);
          setCount(
            (r.data.data.items || []).reduce(
              (s: number, i: { quantity: number }) => s + i.quantity,
              0,
            ),
          );
        })
        .catch(() => {});
    void refresh();
    window.addEventListener("shop-cart-change", refresh);
    return () => window.removeEventListener("shop-cart-change", refresh);
  }, [user, location.pathname]);

  function submit(e: FormEvent) {
    e.preventDefault();
    navigate("/products?q=" + encodeURIComponent(q.trim()));
  }

  return (
    <div className="shop">
      <a className="skip-content" href="#shop-main">
        Đến nội dung chính
      </a>

      <div className="shop-topbar">
        <div className="container-page">
          <span>
            <Truck size={13} /> Miễn phí vận chuyển cho đơn từ 1.000.000₫
          </span>
          <span>
            PLAY YOUR BEST. EVERY DAY. <span className="topbar-dot" />
          </span>
        </div>
      </div>

      <header className="shop-header">
        <div className="container-page shop-header-main">
          <Link
            className="shop-logo"
            to="/"
            aria-label="Badminton Shop - Trang chủ"
          >
            <span className="original-wordmark">
              Badminton<span>Shop</span>
            </span>
          </Link>
          <form className="shop-search" onSubmit={submit}>
            <Search size={18} />
            <input
              aria-label="Tìm sản phẩm"
              placeholder="Tìm vợt, giày hoặc người đồng đội mới..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button type="submit">Tìm kiếm</button>
          </form>
          <div className="shop-actions">
            {user && (
              <button className="shop-logout" onClick={logout}>
                <LogOut size={18} />
                <span>Đăng xuất</span>
              </button>
            )}
            <Link
              to={user ? (demoMode ? demoHome(user) : "/my-orders") : "/login"}
              className="account-action"
            >
              <UserRound size={21} />
              <span>
                <small>{user ? "Xin chào" : "Chào bạn!"}</small>
                {user?.name || "Đăng nhập"}
              </span>
            </Link>
            <Link
              to="/cart"
              className="bag-action"
              aria-label={`Giỏ hàng ${count} sản phẩm`}
            >
              <ShoppingBag size={22} />
              {count > 0 && <b>{count}</b>}
            </Link>
            <button
              className="mobile-nav-toggle"
              aria-label={open ? "Đóng menu" : "Mở menu"}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        <div className="shop-navigation">
          <div className="container-page">
            <nav aria-label="Điều hướng chính">
              <NavLink end to="/">
                Trang chủ
              </NavLink>
              <NavLink to="/utilities">Tiện ích cầu lông</NavLink>
              <NavLink to="/products">Tất cả sản phẩm</NavLink>
              {categories.slice(0, 3).map((c) => (
                <Link key={c.slug} to={"/products?category=" + c.slug}>
                  {c.name}
                </Link>
              ))}
              <a href="/#shop-benefits">Vì sao chọn chúng tôi?</a>
            </nav>
            <Link to="/products?category=phu-kien" className="nav-highlight">
              <Sparkles size={14} /> Sẵn sàng ra sân <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
        {open && (
          <div className="mobile-shop-menu">
            <form onSubmit={submit}>
              <input
                className="input"
                aria-label="Tìm kiếm trên điện thoại"
                placeholder="Tìm sản phẩm..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <button aria-label="Tìm kiếm">
                <Search size={19} />
              </button>
            </form>
            <Link to="/">Trang chủ</Link>
            <Link to="/products">Tất cả sản phẩm</Link>
            {categories.map((c) => (
              <Link key={c.slug} to={"/products?category=" + c.slug}>
                {c.name}
                <ChevronRight size={15} />
              </Link>
            ))}
            {user ? (
              <>
                <Link to="/my-orders">Đơn hàng của tôi</Link>
                <Link to="/my-reviews">Đánh giá của tôi</Link>
              </>
            ) : (
              <Link to="/login">Tài khoản</Link>
            )}
          </div>
        )}
      </header>

      {demoMode && (
        <div className="shop-demo">
          <span /> Dữ liệu mẫu · Trải nghiệm mua sắm và quản lý với tài khoản
          đăng nhập
        </div>
      )}

      {user && (
        <div className="container-page shop-userbar">
          {user.roles.some((r) => r === "ADMIN" || r === "EMPLOYEE") ? (
            <>
              <Link to={demoMode ? demoHome(user) : "/admin"}>
                Vào trang quản trị <ArrowUpRight size={13} />
              </Link>
              {user.roles.includes("ADMIN") && (
                <Link to="/admin/reviews">
                  <Star size={14} /> Kiểm duyệt đánh giá
                </Link>
              )}
            </>
          ) : (
            <>
              <Link to="/my-orders">Đơn hàng của tôi</Link>
              <Link to="/my-reviews">
                <Star size={14} /> Đánh giá của tôi
              </Link>
            </>
          )}
        </div>
      )}

      <main id="shop-main">{children}</main>

      <section className="shop-bottom-cta">
        <div className="container-page">
          <div>
            <span className="shop-eyebrow">MỖI NGÀY LÀ MỘT CƠ HỘI BỨT PHÁ</span>
            <h2>Trận đấu tiếp theo, bạn đã sẵn sàng?</h2>
          </div>
          <Link to="/products" className="shop-button lime">
            Lên đồ ra sân <ArrowUpRight size={19} />
          </Link>
        </div>
      </section>

      <footer className="shop-footer">
        <div className="container-page footer-columns">
          <div>
            <Link className="shop-logo" to="/">
              <span className="original-wordmark">
                Badminton<span>Shop</span>
              </span>
            </Link>
            <p>
              Đồng hành cùng đam mê cầu lông.
              <br />
              Chọn đúng dụng cụ. Chơi hết mình.
            </p>
            <span className="footer-caption">YOUR GAME. YOUR WAY.</span>
          </div>
          <div>
            <h3>Khám phá cửa hàng</h3>
            {categories.map((c) => (
              <Link key={c.slug} to={"/products?category=" + c.slug}>
                {c.name}
              </Link>
            ))}
          </div>
          <div>
            <h3>Đồng hành cùng bạn</h3>
            <Link to="/cart">Giỏ hàng của bạn</Link>
            <Link to="/my-orders">Theo dõi đơn hàng</Link>
            <Link to="/my-reviews">Đánh giá của tôi</Link>
            <Link to="/login">Đăng nhập tài khoản</Link>
            <Link to="/register">Trở thành thành viên</Link>
          </div>
          <div>
            <h3>Kết nối với shop</h3>
            <p>TP. Hồ Chí Minh, Việt Nam</p>
            <p>support@badmintonshop.local</p>
            <div className="footer-payment">
              <span>COD</span>
              <span>stripe</span>
              <ShieldCheck size={21} />
            </div>
            <small>Thông tin liên hệ minh họa cho đồ án.</small>
          </div>
        </div>
        <div className="container-page footer-end">
          <span>
            © {new Date().getFullYear()} Badminton Shop. Đồ án website cầu
            lông.
          </span>
          <span>
            ĐƯỢC TẠO NÊN TỪ ĐAM MÊ <ArrowUpRight size={12} />
          </span>
        </div>
      </footer>
      {chat}
    </div>
  );
}
