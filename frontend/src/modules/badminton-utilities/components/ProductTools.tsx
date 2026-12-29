import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../services/api";
import { money } from "../../../shared/ui/format";
import { problem, type Racket, type Selection, type Service } from "../services/shared";
import type { Product } from "../../../types";

interface Details {
  spec: Racket | null;
  strings: Pick<Service, "variant_id" | "name" | "sku" | "price" | "fee">[];
  related: Product[];
}
interface Props {
  product: Product;
  variantId: number;
  qty: number;
  selection?: Selection;
  onChange: (s?: Selection) => void;
}
export function ProductTools({
  product,
  variantId,
  qty,
  selection,
  onChange,
}: Props) {
  const [info, setInfo] = useState<Details>();
  const [loadError, setLoadError] = useState("");
  const [result, setResult] = useState<{
    key: string;
    quote?: Service;
    error?: string;
  }>();
  const key = JSON.stringify([selection, variantId, qty]);
  const { quote, error } = result?.key === key ? result : {};
  useEffect(() => {
    const c = new AbortController();
    api
      .get("/utilities/products/" + product.id, { signal: c.signal })
      .then((r) => setInfo(r.data))
      .catch((e) => {
        if (!c.signal.aborted) setLoadError(problem(e));
      });
    return () => c.abort();
  }, [product.id]);
  useEffect(() => {
    if (!selection) return;
    const c = new AbortController();
    const timer = setTimeout(
      () =>
        api
          .post(
            "/utilities/quote",
            { variant_id: variantId, quantity: qty, stringing: selection },
            { signal: c.signal },
          )
          .then((r) => setResult({ key, quote: r.data.data }))
          .catch((e) => {
            if (!c.signal.aborted) setResult({ key, error: problem(e) });
          }),
      250,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [selection, variantId, qty, key]);
  if (!info) return <p>{loadError || "Đang tải tiện ích…"}</p>;
  const { spec, strings, related } = info;
  return (
    <div className="mu">
      {product.category?.slug === "giay-cau-long" && (
        <Link
          className="mu-link"
          to={"/utilities?brand=" + product.brand?.id + "#size"}
        >
          Tra size theo chiều dài bàn chân
        </Link>
      )}
      {spec && (
        <section className="mu-box">
          <b>
            {spec.weight} g · {spec.balance} mm · Độ cứng {spec.stiffness}/5 ·
            Tối đa {spec.max_kg} kg
          </b>
          <div className="mu-row">
            <Link
              className="mu-link"
              to={"/utilities?compare=" + product.id + "#compare"}
            >
              So sánh vợt
            </Link>
            <Link className="mu-link" to="/utilities#quiz">
              Tư vấn chọn vợt
            </Link>
          </div>
          <div className="mu-grid">
            <label>
              Căng cước theo yêu cầu
              <select
                value={selection?.variant_id ?? ""}
                onChange={(e) =>
                  onChange(
                    e.target.value
                      ? {
                          variant_id: Number(e.target.value),
                          kg: Math.min(10, Number(spec.max_kg)),
                        }
                      : undefined,
                  )
                }
              >
                <option value="">Không căng cước</option>
                {strings.map((s) => (
                  <option key={s.variant_id} value={s.variant_id}>
                    {s.name} · {s.sku}
                  </option>
                ))}
              </select>
            </label>
            {selection && (
              <label>
                Mức căng (kg)
                <input
                  type="number"
                  required
                  step=".1"
                  min="1"
                  max={spec.max_kg}
                  value={selection.kg || ""}
                  onChange={(e) =>
                    onChange({ ...selection, kg: Number(e.target.value) })
                  }
                />
              </label>
            )}
          </div>
          {error ? (
            <p role="alert">{error}</p>
          ) : (
            selection && (
              <p aria-live="polite">
                {quote
                  ? "Cước " +
                    money(quote.price) +
                    " + công " +
                    money(quote.fee) +
                    " / vợt · Tổng phụ thu " +
                    money(quote.extra * qty)
                  : "Đang báo giá…"}
              </p>
            )
          )}
        </section>
      )}
      {related.length > 0 && (
        <section>
          <h3>Thường mua kèm</h3>
          {related.map((p) => (
            <article key={p.id}>
              <Link to={"/products/" + p.slug}>
                {p.name} · {money(p.variants[0].price)}
              </Link>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
