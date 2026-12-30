import { useState } from "react";
import { Link } from "react-router-dom";
import type { Choice } from "./ComparePicker";
import { ProductArt } from "../../catalog/components/Art";
import { money } from "../../../shared/ui/format";

export function RacketAdvice({ rows }: { rows: Choice[] }) {
  const [level, setLevel] = useState("beginner");
  const [style, setStyle] = useState("mixed");
  const [strength, setStrength] = useState("light");
  const [budget, setBudget] = useState("");
  const target = {
    weight: strength === "light" ? 78 : strength === "medium" ? 83 : 88,
    balance: style === "attack" ? 305 : style === "defense" ? 285 : 295,
    stiffness: level === "beginner" ? 2 : level === "regular" ? 3 : 5,
  };
  const invalid = budget !== "" && (!Number.isInteger(Number(budget)) || Number(budget) <= 0);
  const candidates = rows.flatMap((p) => {
    const best = [...(p.variants ?? [])].filter((v) => (v.inventory?.quantity ?? 0) > (v.inventory?.reserved_quantity ?? 0))
      .sort((a, b) => Number(a.price) - Number(b.price))[0];
    if (!best || [p.weight, p.balance, p.stiffness].some((v) => v == null || !Number.isFinite(Number(v)))) return [];
    const differences = [
      { text: `Trọng lượng ${p.weight} g, mục tiêu ${target.weight} g theo lực tay`, penalty: Math.abs(Number(p.weight) - target.weight) * 2 },
      { text: `Cân bằng ${p.balance} mm, mục tiêu ${target.balance} mm theo lối chơi`, penalty: Math.abs(Number(p.balance) - target.balance) },
      { text: `Độ cứng ${p.stiffness}/5, mục tiêu ${target.stiffness}/5 theo trình độ`, penalty: Math.abs(Number(p.stiffness) - target.stiffness) * 5 },
    ];
    return [{ p, best, price: Number(best.price), differences, score: differences.reduce((sum, d) => sum + d.penalty, 0) }];
  });
  const affordable = candidates.filter((r) => !budget || r.price <= Number(budget));
  const overBudget = !!budget && !affordable.length && !!candidates.length;
  const ranked = [...(overBudget ? candidates : affordable)].sort((a, b) => overBudget
    ? a.price - b.price || a.score - b.score : a.score - b.score || a.price - b.price);
  const first = ranked[0];
  const winners = first ? ranked.filter((r) => r.score === first.score && r.price === first.price) : [];

  return <div className="shoe-advice racket-advice">
    <h3>Kết luận: cây vợt nào hợp với bạn hơn?</h3>
    <p>Kết luận tự cập nhật theo trình độ, lối chơi, lực tay và ngân sách bạn chọn bên dưới.</p>
    <div className="mu-grid">
      <label>Trình độ<select value={level} onChange={(e) => setLevel(e.target.value)}><option value="beginner">Mới chơi</option><option value="regular">Trung bình</option><option value="advanced">Nâng cao</option></select></label>
      <label>Lối chơi<select value={style} onChange={(e) => setStyle(e.target.value)}><option value="mixed">Công thủ toàn diện</option><option value="attack">Tấn công</option><option value="defense">Phòng thủ</option></select></label>
      <label>Lực tay<select value={strength} onChange={(e) => setStrength(e.target.value)}><option value="light">Nhẹ</option><option value="medium">Trung bình</option><option value="strong">Mạnh</option></select></label>
      <label>Ngân sách tối đa (₫)<input type="number" min="1" step="1" placeholder="Không giới hạn" value={budget} onChange={(e) => setBudget(e.target.value)} /></label>
    </div>
    <div aria-live="polite">
      {invalid ? <p role="alert">Ngân sách phải là số nguyên lớn hơn 0.</p> : !first ? <p>Chưa có mẫu còn hàng và đủ thông số để đưa ra kết luận.</p>
        : <><h4>{overBudget ? "Nếu tăng ngân sách, cân nhắc mẫu ít vượt nhất" : winners.length > 1 ? "Các mẫu phù hợp tương đương" : "Đáng cân nhắc hơn theo nhu cầu đã chọn"}</h4>
          {winners.map(({ p, best, price, differences }) => <div key={p.id} className="shoe-advice-choice">
            <Link className="shoe-advice-photo" to={`/products/${p.slug}?variant=${best.id}`}><ProductArt product={p} /></Link>
            <div><Link to={`/products/${p.slug}?variant=${best.id}`}><strong>{p.name}</strong></Link><p>{money(price)} · Còn hàng</p>
              {overBudget && <p>Vượt ngân sách {money(price - Number(budget))}; chưa có mẫu trong ngân sách.</p>}
              <ul>{[...differences].sort((a, b) => a.penalty - b.penalty).map((d) => <li key={d.text}>{d.text}.</li>)}</ul>
              <Link className="btn-primary" to={`/products/${p.slug}?variant=${best.id}`}>Xem và chọn mua</Link>
            </div>
          </div>)}
          <ul>{rows.filter((p) => !winners.some((w) => w.p.id === p.id)).map((p) => {
            const other = candidates.find((r) => r.p.id === p.id);
            return <li key={p.id}><strong>{p.name}:</strong> {!other ? "hết hàng hoặc thiếu thông số." : budget && other.price > Number(budget) ? `vượt ngân sách ${money(other.price - Number(budget))}.` : other.score === first.score ? "mức phù hợp tương đương nhưng giá cao hơn." : "thông số xa nhu cầu đã chọn hơn theo cách tính tham khảo."}</li>;
          })}</ul>
        </>}
    </div>
    <small>Gợi ý dựa trên độ lệch trọng lượng, cân bằng và độ cứng so với hồ sơ bạn chọn, không phải xếp hạng chất lượng. Thông số quy đổi hiện là dữ liệu thử nghiệm, cần xác nhận với hãng và thử vợt trước khi mua.</small>
  </div>;
}
