import { useState, useEffect } from "react";
import { api } from "../../../services/api";
import { problem, type Named } from "../services/shared";

type Row = Record<string, number>;
type CategoryProduct = Named & { category?: { slug: string } };
const groups = {
  specs: "Thông số vợt",
  sizes: "Size giày",
  strings: "Cước và phí công",
  pairs: "Mua kèm",
};
type Group = keyof typeof groups;
type Config = Record<Group, Row[]> & {
  products: CategoryProduct[];
  brands: Named[];
  variants: { id: number; sku: string; product: Named }[];
};
type Field = {
  key: string;
  label: string;
  choices?: Named[];
  min?: number;
  max?: number;
  step?: number;
};

export function Settings() {
  const [group, setGroup] = useState<Group>("specs");
  const [data, setData] = useState<Config>();
  const [editing, setEditing] = useState<Row>();
  const [notice, notify] = useState("");
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const url = "/admin/utilities";
  async function refresh(change?: () => Promise<unknown>) {
    setBusy(true);
    setErr("");
    try {
      if (change) await change();
      notify("Đã lưu cấu hình.");
      setEditing(undefined);
      setData((await api.get(url)).data);
    } catch (e) {
      setErr(problem(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const c = new AbortController();
    api
      .get<Config>(url, { signal: c.signal })
      .then(({ data }) => setData(data))
      .catch((e) => {
        if (!c.signal.aborted) setErr(problem(e));
      })
      .finally(() => {
        if (!c.signal.aborted) setBusy(false);
      });
    return () => c.abort();
  }, []);
  if (!data) return <p role="status">{err || "Đang tải cấu hình…"}</p>;
  const uniqueKeys = {
    specs: ["product_id"],
    strings: ["variant_id"],
    sizes: ["brand_id", "cm"],
    pairs: ["product_id", "accessory_id"],
  };
  function findExisting(form: HTMLFormElement) {
    const values = new FormData(form);
    return data?.[group].find((row) =>
      uniqueKeys[group].every(
        (k) => values.get(k) && Number(values.get(k)) === Number(row[k]),
      ),
    );
  }
  const fields: Record<Group, Field[]> = {
    specs: [
      {
        key: "product_id",
        label: "Vợt",
        choices: data.products.filter(
          (p) => p.category?.slug === "vot-cau-long",
        ),
      },
      { key: "weight", label: "Trọng lượng (g)", min: 50, max: 110, step: 0.1 },
      { key: "balance", label: "Cân bằng (mm)", min: 240, max: 360 },
      { key: "stiffness", label: "Độ cứng (1–5)", min: 1, max: 5 },
      { key: "max_kg", label: "Căng tối đa (kg)", min: 5, max: 20, step: 0.1 },
    ],
    sizes: [
      { key: "brand_id", label: "Hãng", choices: data.brands },
      { key: "cm", label: "Dài (cm)", min: 10, max: 40, step: 0.1 },
      { key: "eu", label: "Size EU", min: 15, max: 60, step: 0.1 },
    ],
    strings: [
      {
        key: "variant_id",
        label: "Biến thể cước trong kho",
        choices: data.variants.map((v) => ({
          id: v.id,
          name: v.product.name + " · " + v.sku,
        })),
      },
      { key: "fee", label: "Phí công / vợt (₫)", min: 0, max: 10000000 },
    ],
    pairs: [
      { key: "product_id", label: "Sản phẩm", choices: data.products },
      {
        key: "accessory_id",
        label: "Mua kèm",
        choices: data.products.filter((p) =>
          ["phu-kien", "balo-tui-vot"].includes(p.category?.slug || ""),
        ),
      },
    ],
  };
  return (
    <div className="mu">
      <h1>Tiện ích cầu lông</h1>
      <div className="mu-row">
        {(Object.keys(groups) as Group[]).map((g) => (
          <button
            key={g}
            disabled={busy}
            className={g === group ? "btn-primary" : "btn-outline"}
            onClick={() => {
              notify("");
              setGroup(g);
              setEditing(undefined);
              setErr("");
            }}
          >
            {groups[g]}
          </button>
        ))}
      </div>
      <section className="card">
        <form
          className="mu-grid"
          key={group + "-" + editing?.id + "-" + data[group].length}
          onChange={(e) => {
            notify("");
            if (editing) return;
            const existing = findExisting(e.currentTarget);
            if (
              existing &&
              (group !== "sizes" ||
                (e.target as Element).getAttribute("name") !== "cm")
            ) {
              setEditing(existing);
              setErr("");
              notify("Đã tải cấu hình hiện có. Sửa thông tin rồi lưu.");
            }
          }}
          onBlur={(e) => {
            if (!editing && group === "sizes" && e.target.name === "cm") {
              const existing = findExisting(e.currentTarget);
              if (existing) {
                setEditing(existing);
                setErr("");
                notify("Đã tải size hiện có. Kiểm tra và lưu thay đổi.");
              }
            }
          }}
          onSubmit={(e) => {
            e.preventDefault();
            const existing = findExisting(e.currentTarget);
            if (existing && existing.id !== editing?.id) {
              setEditing(existing);
              notify("Đã tải cấu hình trùng. Kiểm tra và lưu thay đổi.");
              return;
            }
            const input = Object.fromEntries(new FormData(e.currentTarget));
            void refresh(() =>
              editing
                ? api.put(url + "/" + group + "/" + editing.id, input)
                : api.post(url + "/" + group, input),
            );
          }}
        >
          {fields[group].map((f) => (
            <label key={f.key}>
              {f.label}
              {f.choices ? (
                <select
                  name={f.key}
                  required
                  defaultValue={editing?.[f.key] ?? ""}
                >
                  <option value="">Chọn…</option>
                  {f.choices.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  name={f.key}
                  type="number"
                  required
                  min={f.min}
                  max={f.max}
                  step={f.step ?? 1}
                  defaultValue={editing?.[f.key]}
                />
              )}
            </label>
          ))}
          <button className="btn-primary" disabled={busy}>
            {busy ? "Đang lưu…" : editing ? "Lưu thay đổi" : "Thêm"}
          </button>
          {editing && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => setEditing(undefined)}
            >
              Bỏ sửa
            </button>
          )}
        </form>
        {notice && <p role="status">{notice}</p>}
        {err && <p role="alert">{err}</p>}
        <div className="mu-scroll">
          <table className="table">
            <thead>
              <tr>
                {fields[group].map((f) => (
                  <th key={f.key}>{f.label}</th>
                ))}
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {data[group].map((row) => (
                <tr key={row.id}>
                  {fields[group].map((f) => (
                    <td key={f.key}>
                      {f.choices?.find((c) => c.id === row[f.key])?.name ??
                        row[f.key]}
                    </td>
                  ))}
                  <td>
                    <div className="mu-row">
                      <button
                        className="btn-outline"
                        disabled={busy}
                        onClick={() => {
                          setEditing(row);
                          window.scrollTo(0, 0);
                        }}
                      >
                        Sửa
                      </button>
                      <button
                        className="btn-outline"
                        disabled={busy}
                        onClick={() => {
                          if (confirm("Xóa cấu hình này?"))
                            void refresh(() =>
                              api.delete(url + "/" + group + "/" + row.id),
                            );
                        }}
                      >
                        Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
