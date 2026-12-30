import { useState, useEffect, type FormEvent } from "react";
import { api } from "../../../services/api";
import {
  url,
  types,
  message,
  type Choice,
  type Draft,
  type Approval,
  type Variant,
} from "../services/approvals";
const blank = (): Variant => ({ sku: "", price: "", is_active: true });
const initial: Draft = {
  name: "",
  sku: "",
  category_id: "",
  brand_id: "",
  base_price: "",
  variants: [blank()],
};
const keys = [
  "name",
  "sku",
  "category_id",
  "brand_id",
  "base_price",
  "thumbnail",
  "short_description",
  "description",
] as const;
const vkeys = [
  "id",
  "sku",
  "name",
  "price",
  "compare_at_price",
  "color",
  "size",
  "grip_size",
  "weight_grams",
  "is_active",
] as const;
const labels = {
  name: "Tên sản phẩm",
  sku: "SKU",
  base_price: "Giá bán (₫)",
  thumbnail: "Đường dẫn ảnh đại diện",
  short_description: "Mô tả ngắn",
  description: "Mô tả sản phẩm",
  category_id: "Danh mục",
  brand_id: "Thương hiệu",
};
export const variantLabels = {
  sku: "SKU biến thể",
  name: "Tên biến thể",
  price: "Giá (₫)",
  compare_at_price: "Giá so sánh",
  color: "Màu",
  size: "Size",
  grip_size: "Cỡ cán",
  weight_grams: "Khối lượng (g)",
};
type Props = {
  type: Approval["type"];
  productId?: number;
  retry?: Approval;
  close: () => void;
  done: (s: string) => void;
};
export function ProposalForm({ type, productId, retry, close, done }: Props) {
  const [cats, setCats] = useState<Choice[]>([]),
    [brands, setBrands] = useState<Choice[]>([]);
  const [d, set] = useState<Draft>(),
    [reason, setReason] = useState(retry?.reason || ""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [specs, setSpecs] = useState<[string, string | number | boolean][]>([]);
  const [warning, warn] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    const get = (path: string) =>
      api.get(path, { signal: c.signal }).then((r) => r.data.data);
    Promise.all([
      get("/categories"),
      get("/brands"),
      productId ? get("/admin/products/" + productId) : initial,
    ])
      .then(([categories, brands, current]) => {
        setCats(categories);
        setBrands(brands);
        let next: Draft = current;
        if (retry && type !== "delete") {
          const normalize = (item: Draft) =>
            JSON.stringify([
              ...keys.map((k) => item[k] ?? null),
              item.specs,
              item.variants.map((v) => vkeys.map((k) => v[k] ?? null)),
            ]);
          if (
            retry.old_data &&
            normalize(current) !== normalize(retry.old_data)
          ) {
            warn(true);
          } else next = retry.proposed_data;
        }
        set(next);
        setSpecs(Object.entries(next.specs || {}));
      })
      .catch((e) => {
        if (!c.signal.aborted) fail(message(e));
      });
    return () => c.abort();
  }, [productId, retry, type]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!d || busy) return;
    fail("");
    if (!reason.trim()) return fail("Cần nhập lý do đề xuất.");
    if (
      type !== "delete" &&
      (specs.some(([k, v]) => !k.trim() || !String(v).trim()) ||
        new Set(specs.map(([k]) => k.trim())).size !== specs.length)
    )
      return fail("Tên thông số phải khác nhau và có giá trị.");
    const proposed_data =
      type === "delete"
        ? {}
        : {
            ...Object.fromEntries(keys.map((k) => [k, d[k]])),
            specs: Object.fromEntries(specs.map(([k, v]) => [k.trim(), v])),
            variants: d.variants.map((v) =>
              Object.fromEntries(vkeys.map((k) => [k, v[k]])),
            ),
          };
    wait(true);
    try {
      const r = await api.post(
        retry ? url + "/" + retry.id + "/resubmit" : url,
        { type, product_id: productId, reason, proposed_data },
      );
      done(r.data.message);
    } catch (e) {
      fail(message(e));
      wait(false);
    }
  }
  return (
    <form className="card m03-box" onSubmit={submit}>
      <div className="m03-bar">
        <h2>
          {retry ? "Gửi lại · " : ""}
          {types[type]}
        </h2>
        <button
          className="btn-outline"
          type="button"
          disabled={busy}
          onClick={close}
        >
          Quay lại
        </button>
      </div>
      {retry && <p>Phản hồi của Admin — {retry.feedback?.note}</p>}
      {warning && (
        <p role="alert">
          Sản phẩm đã thay đổi. Biểu mẫu dùng dữ liệu hiện tại, hãy nhập lại
          phần muốn đề xuất.
        </p>
      )}
      {!d && !error && "Đang tải thông tin…"}
      {d && (
        <fieldset disabled={busy}>
          {type === "delete" ? (
            <p>
              Đề nghị ngừng bán{" "}
              <strong>
                {d.name} · {d.sku}
              </strong>
              . Sản phẩm vẫn được bán cho đến khi Admin duyệt.
            </p>
          ) : (
            <>
              <div className="m03-grid">
                {keys.map((k) => (
                  <label key={k}>
                    {labels[k]}
                    {k === "brand_id" || k === "category_id" ? (
                      <select
                        className="input"
                        required
                        value={d[k] ?? ""}
                        onChange={(e) => set({ ...d, [k]: e.target.value })}
                      >
                        <option value="">Chọn…</option>
                        {(k === "brand_id" ? brands : cats).map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    ) : k === "description" || k === "short_description" ? (
                      <textarea
                        className="input"
                        rows={3}
                        value={d[k] ?? ""}
                        onChange={(e) => set({ ...d, [k]: e.target.value })}
                      />
                    ) : (
                      <input
                        className="input"
                        required={k !== "thumbnail"}
                        type={k === "base_price" ? "number" : "text"}
                        min="0.01"
                        step="0.01"
                        maxLength={k === "sku" ? 100 : 255}
                        value={d[k] ?? ""}
                        onChange={(e) => set({ ...d, [k]: e.target.value })}
                      />
                    )}
                  </label>
                ))}
              </div>
              {d.thumbnail && (
                <img src={d.thumbnail} alt="Xem trước ảnh đại diện" />
              )}
              <h3>Thông số kỹ thuật</h3>
              {specs.map(([key, value], i) => (
                <div key={i} className="m03-bar">
                  <input
                    className="input"
                    placeholder="Tên thông số"
                    required
                    readOnly={i < Object.keys(d.specs || {}).length}
                    value={key}
                    onChange={(e) =>
                      setSpecs(
                        specs.map((pair, j) =>
                          j === i ? [e.target.value, value] : pair,
                        ),
                      )
                    }
                  />
                  <input
                    className="input"
                    required
                    placeholder="Giá trị"
                    value={String(value)}
                    onChange={(e) =>
                      setSpecs(
                        specs.map((pair, j) =>
                          j === i ? [key, e.target.value] : pair,
                        ),
                      )
                    }
                  />
                  {i >= Object.keys(d.specs || {}).length && (
                    <button
                      type="button"
                      onClick={() => setSpecs(specs.filter((_, j) => j !== i))}
                    >
                      Bỏ
                    </button>
                  )}
                </div>
              ))}
              <button
                className="btn-outline"
                type="button"
                onClick={() => setSpecs([...specs, ["", ""]])}
              >
                Thêm thông số
              </button>
              <h3>Biến thể</h3>
              <small>
                Biến thể mới có tồn kho bằng 0. Bỏ chọn đang bán để vô hiệu hóa
                biến thể cũ.
              </small>
              {d.variants.map((v, i) => {
                const change = (item: Variant) =>
                  set({
                    ...d,
                    variants: d.variants.map((old, j) =>
                      i === j ? item : old,
                    ),
                  });
                return (
                  <section key={v.id || "new" + i}>
                    <strong>Biến thể {i + 1}</strong>
                    <div className="m03-grid">
                      {(
                        Object.keys(
                          variantLabels,
                        ) as (keyof typeof variantLabels)[]
                      ).map((k) => (
                        <label key={k}>
                          {variantLabels[k]}
                          <input
                            className="input"
                            required={k === "sku" || k === "price"}
                            type={
                              [
                                "price",
                                "compare_at_price",
                                "weight_grams",
                              ].includes(k)
                                ? "number"
                                : "text"
                            }
                            min={k === "price" ? 0.01 : 0}
                            step={k === "weight_grams" ? 1 : 0.01}
                            value={v[k] ?? ""}
                            onChange={(e) =>
                              change({ ...v, [k]: e.target.value })
                            }
                          />
                        </label>
                      ))}
                    </div>
                    <label>
                      <input
                        type="checkbox"
                        checked={v.is_active}
                        onChange={(e) =>
                          change({ ...v, is_active: e.target.checked })
                        }
                      />{" "}
                      Đang bán
                    </label>
                    {!v.id && d.variants.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          set({
                            ...d,
                            variants: d.variants.filter((_, j) => i !== j),
                          })
                        }
                      >
                        Bỏ biến thể
                      </button>
                    )}
                  </section>
                );
              })}
              <button
                type="button"
                className="btn-outline"
                onClick={() =>
                  set({ ...d, variants: [...d.variants, blank()] })
                }
              >
                Thêm biến thể
              </button>
            </>
          )}
          <label>
            Lý do đề xuất
            <textarea
              className="input"
              required
              maxLength={2000}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <button className="btn-primary" disabled={busy}>
            {busy ? "Đang gửi…" : retry ? "Gửi lại yêu cầu" : "Gửi yêu cầu"}
          </button>
        </fieldset>
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
