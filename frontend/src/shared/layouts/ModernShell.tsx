import {
  ArrowUpRight,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { demoHome } from "../../modules/authentication/demo/session";
import { categories } from "../../modules/catalog/services/categories";
import { api } from "../../services/api";
import { demoMode } from "../../services/demo";
import type { User } from "../../types/index";
import "../styles/storefront.css";
import { store, storeDirections } from "../store";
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
  const accountMenu = useRef<HTMLDetailsElement>(null);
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

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (accountMenu.current && !accountMenu.current.contains(event.target as Node)) accountMenu.current.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && accountMenu.current?.open) {
        accountMenu.current.open = false;
        accountMenu.current.querySelector<HTMLElement>("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", closeOutside); document.removeEventListener("keydown", escape); };
  }, []);

  function submit(e: FormEvent) {
    e.preventDefault();
    navigate("/products?q=" + encodeURIComponent(q.trim()));
  }

  const accountPath = user ? (demoMode ? demoHome(user) : "/account") : "/login";
  const canManage = user?.roles.some((role) => role === "ADMIN" || role === "EMPLOYEE");
  const inCatalog = location.pathname === "/products" || location.pathname.startsWith("/products/");
  const selectedCategory = inCatalog ? new URLSearchParams(location.search).get("category") : null;
  const storeActive = inCatalog && !selectedCategory;

  return (
    <div className="shop">
      <a className="skip-content" href="#shop-main">Đến nội dung chính</a>
      <div className="shop-topbar"><div className="container-page"><span><Truck size={14} /> Miễn phí vận chuyển từ 1.000.000₫</span><a href={`tel:${store.phone}`}>Hotline: {store.phone}</a></div></div>
      <header className="shop-header">
        <div className="container-page shop-header-main">
          <Link className="shop-logo" to="/" aria-label="Badminton Shop - Trang chủ"><span className="original-wordmark">Badminton<span>Shop</span></span></Link>
          <form className="shop-search" onSubmit={submit}><Search size={19} /><input aria-label="Tìm sản phẩm" placeholder="Bạn đang tìm vợt, giày hay phụ kiện?" value={q} onChange={(e) => setQ(e.target.value)} /><button type="submit" aria-label="Tìm kiếm"><ArrowUpRight size={19} /></button></form>
          <div className="shop-actions">
            {user ? <details ref={accountMenu} className="shop-account-menu" key={location.pathname}>
              <summary aria-label="Menu tài khoản"><UserRound size={21} /><span><small>Tài khoản</small>{user.name}</span></summary>
              <div><strong>{user.name}</strong><Link to={accountPath}>Hồ sơ của tôi</Link><Link to="/my-orders">Đơn hàng của tôi</Link><Link to="/my-reviews">Đánh giá của tôi</Link>{canManage && <Link to={demoMode ? demoHome(user) : "/admin"}>Trang quản trị <ArrowUpRight size={15} /></Link>}<button type="button" onClick={logout}><LogOut size={15} /> Đăng xuất</button></div>
            </details> : <Link to="/login" className="account-action"><UserRound size={21} /><span>Đăng nhập</span></Link>}
            <Link to="/cart" className="bag-action" aria-label={`Giỏ hàng ${count} sản phẩm`}><ShoppingBag size={22} />{count > 0 && <b>{count}</b>}</Link>
            <button className="mobile-nav-toggle" aria-label={open ? "Đóng menu" : "Mở menu"} aria-expanded={open} aria-controls="mobile-shop-menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
          </div>
        </div>
        <div className="shop-navigation"><div className="container-page"><nav aria-label="Điều hướng chính"><NavLink end to="/">Trang chủ</NavLink><Link to="/products" className={storeActive ? "active" : undefined} aria-current={storeActive ? "page" : undefined}>Cửa hàng</Link>{categories.slice(0, 3).map((c) => <Link key={c.slug} to={"/products?category=" + c.slug} className={selectedCategory === c.slug ? "active" : undefined} aria-current={selectedCategory === c.slug ? "page" : undefined}>{c.name}</Link>)}<NavLink to="/utilities">Tiện ích cầu lông</NavLink></nav><a className="nav-caption" href="/#cua-hang">Địa chỉ cửa hàng ↗</a></div></div>
        {open && <div className="mobile-shop-menu" id="mobile-shop-menu"><form onSubmit={submit}><input className="input" aria-label="Tìm kiếm trên điện thoại" placeholder="Tìm sản phẩm…" value={q} onChange={(e) => setQ(e.target.value)} /><button aria-label="Tìm kiếm"><Search size={19} /></button></form><Link to="/">Trang chủ</Link><Link to="/products" className={storeActive ? "active" : undefined} aria-current={storeActive ? "page" : undefined}>Tất cả sản phẩm</Link>{categories.map((c) => <Link key={c.slug} to={"/products?category=" + c.slug} className={selectedCategory === c.slug ? "active" : undefined} aria-current={selectedCategory === c.slug ? "page" : undefined}>{c.name}<ChevronRight size={15} /></Link>)}<Link to="/utilities">Tiện ích cầu lông</Link><Link to={accountPath}>Tài khoản của tôi</Link></div>}
      </header>
      {demoMode && <div className="shop-demo"><span /> Bạn đang xem dữ liệu mẫu</div>}
      <main id="shop-main">{children}</main>
      <footer className="shop-footer"><div className="container-page footer-columns">
        <div><Link className="shop-logo" to="/"><span className="original-wordmark">Badminton<span>Shop</span></span></Link><p>Dụng cụ phù hợp cho từng lối chơi.</p><address>{store.address}</address><a href={`tel:${store.phone}`}>Hotline: {store.phone}</a><a href={storeDirections} target="_blank" rel="noopener noreferrer">Xem bản đồ & chỉ đường ↗</a></div>
        <div><h3>Cửa hàng</h3>{categories.slice(0, 4).map((c) => <Link key={c.slug} to={"/products?category=" + c.slug}>{c.name}</Link>)}</div>
        <div><h3>Tài khoản</h3><Link to={accountPath}>Hồ sơ của tôi</Link><Link to="/my-orders">Đơn hàng của tôi</Link><Link to="/cart">Giỏ hàng</Link>{!user && <Link to="/register">Tạo tài khoản</Link>}</div>
        <div><h3>Hỗ trợ chọn đồ</h3><Link to="/utilities">Tư vấn chọn vợt & size</Link><p>Thông tin phí vận chuyển và thanh toán được hiển thị khi đặt hàng.</p><div className="footer-payment"><span>COD</span><span>Stripe</span><ShieldCheck size={20} /></div></div>
      </div><div className="container-page footer-end"><span>© {new Date().getFullYear()} Badminton Shop</span><span>Chơi hết mình, theo cách của bạn.</span></div></footer>
      {chat}
    </div>
  );
}
