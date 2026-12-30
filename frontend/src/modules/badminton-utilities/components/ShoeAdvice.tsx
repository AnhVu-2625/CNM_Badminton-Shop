import { useState } from "react";
import { Link } from "react-router-dom";
import type { Choice } from "./ComparePicker";
import { ProductArt } from "../../catalog/components/Art";
import { money } from "../../../shared/ui/format";

export function ShoeAdvice({ rows }: { rows: Choice[] }) {
  const [size, setSize] = useState("");
  const [budget, setBudget] = useState("");
  const invalid = (size !== "" && (!Number.isFinite(Number(size)) || Number(size) < 20 || Number(size) > 55))
    || (budget !== "" && (!Number.isInteger(Number(budget)) || Number(budget) <= 0));
  const candidates = rows.map((p) => {
    const stocked = (p.variants ?? []).filter((v) => (v.inventory?.quantity ?? 0) > (v.inventory?.reserved_quantity ?? 0));
    const fitting = stocked.filter((v) => !size || Number(v.size) === Number(size));
    const best = [...fitting].sort((a,b) => Number(a.price) - Number(b.price))[0];
    return { p, best, price: Number(best?.price ?? p.price), stocked, fitting };
  });
  const available = candidates.filter((r) => r.best).sort((a,b) => a.price-b.price);
  const within = available.filter((r) => !budget || r.price <= Number(budget));
  const pool = within.length ? within : available;
  const winner = pool[0];
  const winners = winner ? pool.filter((r) => r.price === winner.price) : [];
  const overBudget = !!winner && !!budget && winner.price > Number(budget);

  return <div className="shoe-advice">
    <h3>Kết luận: nên chọn đôi nào?</h3>
    <div aria-live="polite">
      {invalid ? <p role="alert">Size EU phải từ 20–55; ngân sách phải là số nguyên lớn hơn 0.</p>
      : !winner ? <p>{size ? `Không đôi nào còn hàng đúng size EU ${size}. Chưa nên mua các mẫu này cho size bạn đã chọn.` : "Cả hai mẫu đều chưa có phiên bản còn hàng để mua."}</p>
      : <><h4>{overBudget ? "Nếu có thể tăng ngân sách, cân nhắc" : winners.length > 1 ? "Các đôi đáng cân nhắc tương đương về chi phí" : "Đáng cân nhắc mua hơn về chi phí"}</h4>
        {winners.map(({p,best,price}) => <div className="shoe-advice-choice" key={p.id}>
          <Link to={`/products/${p.slug}?variant=${best!.id}`} className="shoe-advice-photo"><ProductArt product={p} /></Link>
          <div><Link to={`/products/${p.slug}?variant=${best!.id}`}><strong>{p.name}</strong></Link>
            <p>{money(price)}{size ? ` · Đúng size EU ${best!.size} còn hàng` : " · Có phiên bản còn hàng"}</p>
            <p>{overBudget ? `Chưa có đôi nào trong ngân sách. Mẫu này vượt ít nhất: cần thêm ${money(price - Number(budget))}.` : `Giá thấp nhất trong các mẫu còn hàng${size ? " đúng size bạn chọn" : ""}${budget ? " và trong ngân sách" : ""}.`}</p>
            {!size && <p>Chưa đánh giá độ vừa chân. Nhập size EU bên dưới để kiểm tra trước khi mua.</p>}
            <Link className="btn-primary" to={`/products/${p.slug}?variant=${best!.id}`}>Xem và chọn mua</Link>
          </div>
        </div>)}
        <ul>{candidates.filter((r) => !winners.some((w) => w.p.id === r.p.id)).map((r) => <li key={r.p.id}><strong>{r.p.name}:</strong> {!r.stocked.length ? "hết hàng." : !r.fitting.length ? `không còn size EU ${size}.` : `đắt hơn ${money(r.price - winner.price)} ở phiên bản đang xét.`}</li>)}</ul>
      </>}
    </div>
    <details className="shoe-advice-filters"><summary>Điều chỉnh theo size và ngân sách của bạn</summary>
      <div className="mu-grid">
        <label>Size EU của bạn (không bắt buộc)<input type="number" min="20" max="55" step="0.5" value={size} onChange={(e) => setSize(e.target.value)} placeholder="Ví dụ: 40" /></label>
        <label>Ngân sách tối đa (₫)<input type="number" min="1" step="1" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Không giới hạn" /></label>
      </div>
    </details>
    <small>Kết luận dựa trên giá và phiên bản còn hàng, chưa đánh giá độ bám, độ êm hoặc độ phù hợp với lối chơi. Size giữa các hãng có thể khác nhau; hãy thử giày trước khi mua.</small>
  </div>;
}
