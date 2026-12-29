import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, ShieldCheck } from "lucide-react";
import courtHeartCutout from "../assets/auth-court-heart-cutout.webp";
import "../authentication.css";

export function AuthScene({ children, mode }: { children: ReactNode; mode: "login" | "register" }) {
  return (
    <section className={`tv1-auth-scene tv1-auth-scene--${mode}`} aria-label={mode === "register" ? "Đăng ký thành viên" : "Đăng nhập thành viên"}>
      <div className="tv1-auth-topbar">
        <Link to="/" className="tv1-auth-brand" aria-label="Badminton Shop - Trang chủ">Badminton<span>Shop</span><ArrowUpRight size={20} aria-hidden="true" /></Link>
        <Link className="tv1-auth-home" to="/"><ArrowLeft size={18} aria-hidden="true" /> Về trang chủ</Link>
      </div>
      <div className="tv1-auth-layout">
        <aside className="tv1-auth-story" aria-label="Vợt và quả cầu xếp thành trái tim">
          <span className="tv1-auth-eyebrow"><i aria-hidden="true" /> YOUR NEXT CHAPTER STARTS HERE</span>
          <img className="tv1-auth-cutout" src={courtHeartCutout} alt="" width={1166} height={1349} decoding="async" />
          <div className="tv1-auth-photo-caption">
            <span>CHUNG ĐAM MÊ · CÙNG BỨT PHÁ</span>
            <h2>Ra sân với đam mê.<br /><span>Kết nối bằng trái tim.</span></h2>
            <p>Đồng hành cùng bạn, từ cú đánh đầu tiên.</p>
          </div>
        </aside>
        <div className="tv1-auth-form-column">{children}<p className="tv1-auth-security"><ShieldCheck size={15} aria-hidden="true" /> Thông tin của bạn luôn được bảo vệ</p></div>
      </div>
    </section>
  );
}
