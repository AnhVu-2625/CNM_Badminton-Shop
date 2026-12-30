import { useState } from "react";
import { ShoeAdvice } from "./ShoeAdvice";
import { RacketAdvice } from "./RacketAdvice";
import { Link } from "react-router-dom";
import { api } from "../../../services/api";
import { money } from "../../../shared/ui/format";
import type { Product } from "../../../types";
import { ProductIllustration } from "../../catalog/components/ProductIllustration";
import { problem, type Racket } from "../services/shared";
import type { ReactNode } from "react";

export type Choice = Racket &
  Product & {
    sizes: string[];
    colors: string[];
    weights: number[];
    stock: number;
  };
function Picture({ p }: { p: Choice }) {
  const [failed, fail] = useState(false);
  const path =
    p.thumbnail ||
    p.images?.find((i) => i.is_primary)?.path ||
    p.images?.[0]?.path;
  return (
    <span
      style={{
        display: "inline-block",
        width: 62,
        height: 55,
        overflow: "hidden",
        flexShrink: 0,
      }}
    >
      {path && !failed && !path.includes("placeholder-") ? (
        <img
          width={60}
          height={52}
          style={{ objectFit: "contain" }}
          src={
            /^(https?:|\/)/.test(path)
              ? path
              : new URL(
                  "/storage/" + path,
                  new URL(api.defaults.baseURL || "/", location.origin),
                ).href
          }
          alt={p.name}
          onError={() => fail(true)}
        />
      ) : (
        <ProductIllustration product={p} />
      )}
    </span>
  );
}
function Picker({
  items,
  selected,
  choose,
  label,
}: {
  items: Choice[];
  selected?: Choice;
  choose: (p?: Choice) => void;
  label: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const id = label.replaceAll(" ", "-");
  const matches = items.filter((p) =>
    (p.name + " " + (p.brand?.name || ""))
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  function pick(p?: Choice) {
    choose(p);
    setOpen(false);
    setQuery("");
    setActive(0);
  }
  return (
    <div
      style={{ position: "relative" }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <label>
        {label}
        <input
          role="combobox"
          aria-expanded={open}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={
            open && matches[active] ? id + active : undefined
          }
          placeholder="Tìm tên hoặc hãng"
          value={query}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            if (e.key === "Enter" && open && matches[active]) {
              e.preventDefault();
              pick(matches[active]);
            }
            if (["ArrowUp", "ArrowDown"].includes(e.key)) {
              e.preventDefault();
              setOpen(true);
              const n = Math.max(
                0,
                Math.min(
                  matches.length - 1,
                  active + (e.key === "ArrowDown" ? 1 : -1),
                ),
              );
              setActive(n);
              document
                .getElementById(id + n)
                ?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
      </label>
      {open && (
        <div className="mu-list" role="listbox" id={id}>
          {matches.map((p, i) => (
            <button
              role="option"
              type="button"
              id={id + i}
              aria-selected={i === active}
              key={p.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(p)}
            >
              <Picture p={p} />
              <span>
                {p.name}
                <br />
                {money(p.price)}
              </span>
            </button>
          ))}
          {!matches.length && "Không có sản phẩm phù hợp"}
        </div>
      )}
      {selected && (
        <div className="mu-row">
          <Picture key={selected.id} p={selected} />
          <span>
            {selected.name}
            <br />
            {money(selected.price)}
          </span>
          <button
            className="btn-outline"
            aria-label={"Bỏ " + selected.name}
            onClick={() => pick()}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
export function ComparePicker({
  items,
  shoe = false,
  initial,
  radar,
}: {
  items: Choice[];
  shoe?: boolean;
  initial?: number;
  radar?: (rows: Choice[]) => ReactNode;
}) {
  const [slots, set] = useState<(Choice | undefined)[]>([
    items.find((p) => p.id === initial),
    undefined,
    undefined,
  ]);
  const [rows, show] = useState<Choice[]>([]);
  const [err, error] = useState("");
  const [busy, wait] = useState(false);
  const ids = slots.flatMap((p) => (p ? [p.id] : []));
  const title = shoe ? "giày" : "vợt";
  async function compare() {
    wait(true);
    error("");
    try {
      const r = await api.get("/utilities/compare", {
        params: { ids, type: shoe ? "shoes" : "rackets" },
      });
      show(ids.map((id) => r.data.data.find((p: Choice) => p.id === id)));
    } catch (e) {
      error(problem(e));
    } finally {
      wait(false);
    }
  }
  const fields: [string, (p: Choice) => ReactNode][] = [
    ["Thương hiệu", (p) => p.brand?.name],
    ["Giá từ", (p) => money(p.price)],
    ["Còn hàng", (p) => (p.stock ? "Có" : "Hết")],
  ];
  if (shoe)
    fields.push(
      ["Size", (p) => p.sizes.join(", ")],
      ["Màu", (p) => p.colors.join(", ")],
      ["Khối lượng (g)", (p) => p.weights.join(", ")],
    );
  return (
    <section className="card" id={shoe ? "shoes" : "compare"}>
      <h2>So sánh {title} cầu lông</h2>
      <p className="utilities-help">Bấm vào ô tìm kiếm bên dưới, chọn ít nhất 2 và tối đa 3 mẫu {title} để so sánh.</p>
      <fieldset
        className="mu-grid"
        style={{ alignItems: "start", border: 0, padding: 0 }}
        disabled={busy}
      >
        {slots.map((selected, i) => (
          <Picker
            key={i}
            label={(shoe ? "Giày " : "Vợt ") + (i + 1)}
            selected={selected}
            items={items.filter((p) => !ids.includes(p.id))}
            choose={(p) => {
              set(slots.map((v, j) => (i === j ? p : v)));
              show([]);
              error("");
            }}
          />
        ))}
      </fieldset>
      <button
        style={{ marginTop: 16 }}
        className="btn-primary"
        disabled={busy || ids.length < 2}
        onClick={compare}
      >
        {busy ? "Đang tải…" : "So sánh " + title + " (" + ids.length + "/3)"}
      </button>
      {err && <p role="alert">{err}</p>}
      {!!rows.length && (
        <>
          {shoe ? <ShoeAdvice rows={rows} /> : <RacketAdvice rows={rows} />}
          <div className="mu-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  {rows.map((p) => (
                    <th key={p.id}>
                      <Link to={"/products/" + p.slug}>{p.name}</Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fields
                  .filter(([, f]) => rows.some((p) => f(p)))
                  .map(([label, f]) => (
                    <tr key={label}>
                      <th>{label}</th>
                      {rows.map((p) => (
                        <td key={p.id}>{f(p) || "—"}</td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {radar?.(rows)}
        </>
      )}
    </section>
  );
}
