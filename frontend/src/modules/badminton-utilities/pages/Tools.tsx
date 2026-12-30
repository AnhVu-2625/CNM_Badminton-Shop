import { ComparePicker, type Choice } from "../components/ComparePicker";
import { ProductArt } from "../../catalog/components/Art";
import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  RadarChart,
  Radar,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from "recharts";
import { api } from "../../../services/api";
import { money } from "../../../shared/ui/format";
import { problem, type Named, type Racket } from "../services/shared";

const axes = [
  "Trọng lượng (g)",
  "Cân bằng (mm)",
  "Độ cứng /5",
  "Căng tối đa (kg)",
];
const keys = ["weight", "balance", "stiffness", "max_kg"] as const;
const colors = ["#087e8b", "#ce5c24", "#7252b4"];
function Comparison({ rows }: { rows: Racket[] }) {
  const data = axes.map((axis, i) => ({
    axis,
    ...Object.fromEntries(rows.map((r) => [String(r.id), r.radar?.[i]])),
  }));
  return (
    <>
      <div className="mu-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>Thông số</th>
              {rows.map((r) => (
                <th key={r.id}>
                  <Link to={"/products/" + r.slug}>{r.name}</Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {keys.map((k, i) => (
              <tr key={k}>
                <th>{axes[i]}</th>
                {rows.map((r) => (
                  <td key={r.id}>{r[k] ?? "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.every((r) => r.radar) ? (
        <ResponsiveContainer width="100%" height={360}>
          <RadarChart data={data} outerRadius="49%">
            <PolarGrid />
            <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11 }} />
            <PolarRadiusAxis domain={[0, 100]} tick={false} />
            {rows.map((r, i) => (
              <Radar
                key={r.id}
                name={r.name}
                dataKey={String(r.id)}
                stroke={colors[i]}
                fill={colors[i]}
                fillOpacity={0.15}
              />
            ))}
            <Tooltip />
            <Legend />
          </RadarChart>
        </ResponsiveContainer>
      ) : (
        <p>Thiếu thông số để vẽ radar cho đầy đủ các vợt đã chọn.</p>
      )}
      <small>
        Thang 0–100 theo các khoảng 50–110 g, 240–360 mm, 0–5 và 5–20 kg. Điểm
        cao hơn biểu thị thông số lớn hơn.
      </small>
    </>
  );
}

export function Tools() {
  const [params] = useSearchParams();
  const [options, setOptions] = useState<{
    comparison: { rackets: Choice[]; shoes: Choice[] };
    rackets: Racket[];
    brands: Named[];
  }>();
  const [results, setResults] = useState<Racket[]>();
  const [matches, setMatches] = useState<Choice[]>([]);
  const [size, setSize] = useState("");
  const [busy, setBusy] = useState("options");
  const [err, setErr] = useState("");
  const [errorSection, setErrorSection] = useState("");
  async function run(name: string, action: () => Promise<void>) {
    setBusy(name);
    setErr("");
    setErrorSection("");
    try {
      await action();
    } catch (e) {
      setErr(problem(e));
      setErrorSection(name);
    } finally {
      setBusy("");
    }
  }
  useEffect(() => {
    const c = new AbortController();
    api
      .get<{
        comparison: { rackets: Choice[]; shoes: Choice[] };
        rackets: Racket[];
        brands: Named[];
      }>("/utilities/options", {
        signal: c.signal,
      })
      .then(({ data }) => {
        setOptions(data);
      })
      .catch((e) => {
        if (!c.signal.aborted) setErr(problem(e));
      })
      .finally(() => {
        if (!c.signal.aborted) setBusy("");
      });
    return () => c.abort();
  }, []);
  useEffect(() => {
    if (options && location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [options]);
  return (
    <main className="mu container-page">
      <header className="utilities-photo-header">
        <div><h1>Tiện ích cầu lông</h1>
          <p>Tìm cây vợt hợp lối chơi, so sánh dụng cụ và chọn size giày vừa chân.</p>
        </div>
        <div className="utilities-photo-pair">
          <img src="/images/products/large/yonex-astrox-100zz.webp" alt="Vợt Yonex Astrox 100ZZ minh họa công cụ chọn và so sánh vợt" decoding="async" />
          <img src="/images/products/large/kumpoo-kh-g712.webp" alt="Giày Kumpoo KH G712 minh họa công cụ so sánh và chọn size giày" decoding="async" />
        </div>
      </header>
      <p className="utilities-data-note">Dữ liệu tham khảo để thử nghiệm: thông số vợt được quy đổi và bảng size mẫu chưa được đối chiếu đầy đủ với hãng. Hãy xác nhận thông số, giới hạn căng cước và thử size thực tế trước khi mua.</p>
      <nav className="mu-row">
        {["Chọn vợt", "So sánh vợt", "So sánh giày", "Size giày"].map(
          (name, i) => (
            <a
              className="btn-outline"
              key={name}
              href={"#" + ["quiz", "compare", "shoes", "size"][i]}
            >
              {name}
            </a>
          ),
        )}
      </nav>
      {busy === "options" && <p>Đang tải thông số…</p>}
      {err && !options && <p role="alert">{err}</p>}
      {options && (
        <>
          <section className="card" id="quiz">
            <h2>Vợt nào hợp với bạn?</h2>
            <form
              className="mu-grid"
              onChange={() => setResults(undefined)}
              onSubmit={(e) => {
                e.preventDefault();
                const input = Object.fromEntries(new FormData(e.currentTarget));
                void run("quiz", async () =>
                  setResults(
                    (await api.post("/utilities/quiz", input)).data.data,
                  ),
                );
              }}
            >
              <label>
                Trình độ
                <select name="level">
                  <option value="beginner">Mới chơi</option>
                  <option value="regular">Trung bình</option>
                  <option value="advanced">Nâng cao</option>
                </select>
              </label>
              <label>
                Lối chơi
                <select name="style">
                  <option value="mixed">Công thủ toàn diện</option>
                  <option value="defense">Phòng thủ</option>
                  <option value="attack">Tấn công</option>
                </select>
              </label>
              <label>
                Lực tay
                <select name="strength">
                  <option value="light">Yếu</option>
                  <option value="medium">Vừa</option>
                  <option value="strong">Mạnh</option>
                </select>
              </label>
              <label>
                Ngân sách (₫)
                <input
                  name="budget"
                  type="number"
                  min="1"
                  required
                  placeholder="5.000.000"
                  defaultValue={5000000}
                />
              </label>
              <button className="btn-primary" disabled={!!busy}>
                {busy === "quiz" ? "Đang tìm…" : "Gợi ý vợt"}
              </button>
            </form>
            {err && errorSection === "quiz" && <p role="alert" className="mu-error">{err}</p>}
            {results?.length === 0 && (
              <p>Chưa có mẫu còn hàng trong ngân sách này.</p>
            )}
            {!!results?.length && <div className="utilities-recommendations" aria-label="Vợt được gợi ý">
              {results.map((r) => {
                const product = options.comparison.rackets.find((item) => item.id === r.id);
                return <article key={r.id} className="utilities-recommendation">
                  <Link to={"/products/" + r.slug} className="utilities-recommendation-photo" aria-label={`Xem ${r.name}`}>
                    <ProductArt product={product ?? { name: r.name, slug: r.slug }} />
                  </Link>
                  <div className="utilities-recommendation-copy">
                    <Link to={"/products/" + r.slug}><h3>{r.name}</h3></Link>
                    <strong className="utilities-recommendation-price">Từ {money(r.price)}</strong>
                    <p>{r.reason}</p>
                    <Link to={"/products/" + r.slug} className="btn-outline">Xem sản phẩm</Link>
                  </div>
                </article>;
              })}
            </div>}
          </section>
          <ComparePicker
            items={options.comparison.rackets}
            initial={Number(params.get("compare"))}
            radar={(rows) => <Comparison rows={rows} />}
          />
          <ComparePicker shoe items={options.comparison.shoes} />
          <section className="card" id="size">
            <h2>Tìm size giày</h2>
            <form
              className="mu-grid"
              onChange={() => { setSize(""); setMatches([]); setErr(""); }}
              onSubmit={(e) => {
                e.preventDefault();
                setSize("");
                setMatches([]);
                const params = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                void run("size", async () => {
                  const { data } = await api.get("/utilities/size", { params });
                  setMatches(data.matches);
                  setSize(
                    "Gợi ý EU " +
                      data.data.eu +
                      " · chiều dài theo bảng " +
                      data.data.cm +
                      " cm",
                  );
                });
              }}
            >
              <label>
                Thương hiệu
                <select
                  name="brand_id"
                  defaultValue={params.get("brand") || ""}
                  required
                >
                  <option value="">Chọn hãng</option>
                  {options.brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Chiều dài bàn chân (cm)
                <input
                  required
                  type="number"
                  name="cm"
                  min="10"
                  max="40"
                  step=".1"
                  placeholder="25.5"
                />
              </label>
              <label>
                Ngân sách (₫)
                <input
                  type="number"
                  min="1"
                  name="budget"
                  placeholder="Không giới hạn"
                />
              </label>
              <button disabled={!!busy} className="btn-primary">
                {busy === "size" ? "Đang tìm…" : "Tra size"}
              </button>
            </form>
            <p aria-live="polite">{size}</p>
            {err && errorSection === "size" && <p role="alert" className="mu-error">{err}</p>}
            {size &&
              (matches.length ? (
                matches.map((p) => (
                  <article key={p.id}>
                    <Link
                      to={
                        "/products/" + p.slug + "?variant=" + p.variants[0].id
                      }
                    >
                      {p.name} · EU {p.variants[0].size} ·{" "}
                      {money(p.variants[0].price)}
                    </Link>
                  </article>
                ))
              ) : (
                <p>
                  Không tìm thấy giày còn hàng đúng hãng, size và ngân sách.
                </p>
              ))}
          </section>
          {err && !errorSection && (
            <div className="mu-error" role="alert">
              {err}
            </div>
          )}
        </>
      )}
    </main>
  );
}
