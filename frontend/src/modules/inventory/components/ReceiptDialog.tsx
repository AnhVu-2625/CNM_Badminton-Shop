import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Dialog, SearchBox, Thumb } from "../../../shared/admin/AdminKit";
import { problemOf } from "../../../shared/admin/adminLogic";
import { newIdempotencyKey } from "../../cart-checkout/services/cartApi";
import { fetchSizes, findStock, receive, type StockItem } from "../services/stockApi";
import { receiptProblem, sellable } from "../services/stockLogic";
import "../inventory.css";

type Product = StockItem["variant"]["product"];
type Group = { product: Product; sizes: StockItem[] };
type Props = { first: StockItem | null; onClose: () => void; onSaved: (message: string) => void };

/** Goods arriving: pick a product, then type how many of each size came in. Sizes left empty are not received. */
export function ReceiptDialog({ first, onClose, onSaved }: Props) {
  const [groups, setGroups] = useState<Group[]>(() => (first ? [{ product: first.variant.product, sizes: [first] }] : []));
  /** Typed quantities by variant id. */
  const [amounts, setAmounts] = useState<Record<number, string>>(() =>
    first ? { [first.variant_id]: String(Math.max(1, first.min_stock * 2 - sellable(first))) } : {},
  );
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<Product[] | null>(null);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  /** The same for every try from this dialog, so sending again after a lost answer cannot add the goods twice. */
  const key = useRef(newIdempotencyKey());

  const loadSizes = async (product: Product) => {
    try {
      const sizes = await fetchSizes(product);
      setGroups((now) => now.map((group) => (group.product.id === product.id ? { product, sizes } : group)));
    } catch (e) {
      setProblem(problemOf(e));
    }
  };
  useEffect(() => {
    if (first) void loadSizes(first.variant.product);
  }, [first]);

  useEffect(() => {
    const text = search.trim();
    let current = true;
    setFound(null);
    const timer = setTimeout(() => {
      if (!text) return;
      findStock(text)
        .then((items) => {
          const products = new Map(items.map((item) => [item.variant.product.id, item.variant.product]));
          if (current) setFound([...products.values()]);
        })
        .catch((e) => current && setProblem(problemOf(e)));
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [search]);

  const addProduct = (product: Product) => {
    setSearch("");
    setProblem("");
    setGroups((now) => [...now, { product, sizes: [] }]);
    void loadSizes(product);
  };
  const removeProduct = ({ product, sizes }: Group) => {
    setGroups((now) => now.filter((group) => group.product.id !== product.id));
    setAmounts((now) => ({ ...now, ...Object.fromEntries(sizes.map((size) => [size.variant_id, ""])) }));
  };

  const lines = groups.flatMap(({ product, sizes }) =>
    sizes
      .filter((size) => amounts[size.variant_id])
      .map((size) => ({
        variant_id: size.variant_id,
        name: [product.name, size.variant.name].filter(Boolean).join(" "),
        quantity: amounts[size.variant_id],
      })),
  );
  const total = lines.reduce((sum, line) => sum + Number(line.quantity), 0);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const wrong = receiptProblem(lines);
    if (wrong || busy) return setProblem(wrong ?? "");
    setBusy(true);
    setProblem("");
    try {
      onSaved(await receive(lines.map(({ variant_id, quantity }) => ({ variant_id, quantity: Number(quantity) })), note, key.current));
    } catch (error) {
      setProblem(problemOf(error));
      setBusy(false);
    }
  };

  return (
    <Dialog title="Tạo phiếu nhập" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="ak-form">
          <SearchBox value={search} onChange={setSearch} placeholder="Tìm tên sản phẩm hoặc mã SKU…" />
          {search.trim() && (
            <ul className="iv-found">
              {!found && <li><small>Đang tìm…</small></li>}
              {found?.map((product) => {
                const added = groups.some((group) => group.product.id === product.id);
                return (
                  <li key={product.id}>
                    <button type="button" disabled={added} onClick={() => addProduct(product)}>
                      <Thumb product={product} />
                      <span><strong>{product.name}</strong><small>{product.category?.name}</small></span>
                      <b>{added ? "Đã thêm" : "Chọn"}</b>
                    </button>
                  </li>
                );
              })}
              {found && !found.length && <li><small>Chưa thấy sản phẩm nào khớp.</small></li>}
            </ul>
          )}
          {!groups.length && <p>Chọn sản phẩm, rồi nhập số lượng cho từng size hoặc phân loại.</p>}
          {groups.map((group) => (
            <section key={group.product.id} className="iv-group" aria-label={group.product.name}>
              <header>
                <span className="ak-item"><Thumb product={group.product} /><strong>{group.product.name}</strong></span>
                <button type="button" className="ak-button is-small" aria-label={`Bỏ ${group.product.name}`} onClick={() => removeProduct(group)}>Bỏ</button>
              </header>
              {!group.sizes.length && <p role="status">Đang tải phân loại…</p>}
              <ul>
                {group.sizes.map((size) => (
                  <li key={size.id} className={amounts[size.variant_id] ? "is-filled" : undefined}>
                    <label>
                      <span><strong>{size.variant.name || "Mặc định"}</strong><small>Còn {sellable(size)}{!size.variant.is_active && ", ngừng bán"}</small></span>
                      <input
                        inputMode="numeric"
                        placeholder="0"
                        aria-label={`Số lượng nhập ${group.product.name} ${size.variant.name ?? ""}`}
                        value={amounts[size.variant_id] ?? ""}
                        onChange={(e) => {
                          const typed = e.target.value.replace(/\D/g, "").slice(0, 5);
                          setAmounts((now) => ({ ...now, [size.variant_id]: typed }));
                        }}
                      />
                    </label>
                  </li>
                ))}
              </ul>
              <small>Chưa có size cần nhập? <Link to={`/admin/products?q=${encodeURIComponent(group.product.name)}`}>Thêm phân loại ở trang Sản phẩm</Link></small>
            </section>
          ))}
          <label>Ghi chú (nếu có)<input maxLength={500} placeholder="Nhà cung cấp, số phiếu giao" value={note} onChange={(e) => setNote(e.target.value)} /></label>
          {problem && <p className="ak-alert" role="alert">{problem}</p>}
        </div>
        <div className="ak-actions">
          <button type="button" className="ak-button" onClick={onClose}>Đóng</button>
          <button type="submit" className="ak-button is-primary" disabled={busy || !lines.length}>
            {busy ? "Đang nhập…" : total ? `Nhập ${total.toLocaleString("vi-VN")} sản phẩm` : "Nhập kho"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
