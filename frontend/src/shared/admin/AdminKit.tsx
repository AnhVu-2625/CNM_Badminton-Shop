import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ProductArt } from "../../modules/catalog/components/Art";
import { pageNumbers, problemOf } from "./adminLogic";
import "./kit.css";
import downIcon from "./icons/down.svg";
import downloadIcon from "./icons/download.svg";
import leftIcon from "./icons/left.svg";
import rightIcon from "./icons/right.svg";
import searchIcon from "./icons/search.svg";
import type { useAdminList } from "./useAdminList";

export type Tone = "amber" | "red" | "blue" | "teal" | "green" | "grey";

export function AdminPage({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="ak-page">
      <header className="ak-head">
        <h1>{title}</h1>
        <div>{actions}</div>
      </header>
      <div className="ak-body">{children}</div>
    </div>
  );
}

export type Stat = { label: string; value: number | undefined; unit: string; icon: string; tone: Tone };
export function Stats({ items }: { items: Stat[] }) {
  return (
    <dl className="ak-stats">
      {items.map(({ label, value, unit, icon, tone }) => (
        <div key={label}>
          <dt>{label}<span className={`ak-tile is-${tone}`}><img src={icon} alt="" /></span></dt>
          <dd>{value === undefined ? "–" : value.toLocaleString("vi-VN")} <small>{unit}</small></dd>
        </div>
      ))}
    </dl>
  );
}

export type Pill = { id: string; label: string; count?: number; urgent?: boolean };
export function Pills({ items, value, onChange, label }: { items: Pill[]; value: string; onChange: (id: string) => void; label: string }) {
  return (
    <div className="ak-pills" role="group" aria-label={label}>
      {items.map((item) => (
        <button key={item.id} type="button" aria-pressed={item.id === value} className={item.urgent && item.count ? "is-urgent" : undefined} onClick={() => onChange(item.id)}>
          {item.label}{item.count !== undefined && <span>{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (text: string) => void; placeholder: string }) {
  return (
    <label className="ak-search">
      <img src={searchIcon} alt="" />
      <input type="search" maxLength={100} aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function Choice({ label, icon, value, options, onChange }: { label: string; icon?: string; value: string; options: [string, string][]; onChange: (value: string) => void }) {
  return (
    <span className="ak-choice">
      {icon && <img src={icon} alt="" />}
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={icon ? "has-icon" : undefined}>
        {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
      <img src={downIcon} alt="" />
    </span>
  );
}

export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`ak-tag is-${tone}`}>{children}</span>;
}

type Pictured = { name: string; thumbnail?: string | null; category?: { slug: string } | null };
export function Thumb({ product }: { product: Pictured }) {
  return (
    <span className="ak-thumb" aria-hidden="true">
      <ProductArt product={{ name: product.name, thumbnail: product.thumbnail ?? undefined, category: { slug: product.category?.slug ?? "" }, specs: { color: "#0b6e76" } }} />
    </span>
  );
}

/** Loading, failure, empty state and paging are the same for every list. */
export function ListState({ list, unit, empty, children }: {
  list: Pick<ReturnType<typeof useAdminList>, "result" | "problem" | "load" | "filter" | "reset" | "filtered">;
  unit: string; empty: string; children: ReactNode;
}) {
  const { result, problem, load, filter, reset, filtered } = list;
  if (problem) return <p className="ak-alert" role="alert">{problem} <button type="button" onClick={load}>Tải lại</button></p>;
  if (!result) return <p className="ak-empty" role="status">Đang tải…</p>;
  if (!result.data.length)
    return (
      <p className="ak-empty">
        {filtered ? "Không có dòng nào khớp bộ lọc." : empty}
        {filtered && <button type="button" className="ak-button" onClick={reset}>Xóa bộ lọc</button>}
      </p>
    );
  return (
    <>
      {children}
      <footer className="ak-foot">
        <span>Hiển thị {result.from}–{result.to} trong {result.total} {unit}</span>
        {result.last_page > 1 && <Pages current={result.current_page} last={result.last_page} onPage={(page) => filter({ page: String(page) })} />}
      </footer>
    </>
  );
}

function Pages({ current, last, onPage }: { current: number; last: number; onPage: (page: number) => void }) {
  return (
    <nav className="ak-pages" aria-label="Phân trang">
      <button type="button" aria-label="Trang trước" disabled={current <= 1} onClick={() => onPage(current - 1)}><img src={leftIcon} alt="" /></button>
      {pageNumbers(current, last).map((page, i) => page === null
        ? <span key={`gap-${i}`}>…</span>
        : <button key={page} type="button" aria-label={`Trang ${page}`} aria-current={page === current ? "page" : undefined} onClick={() => onPage(page)}>{page}</button>)}
      <button type="button" aria-label="Trang sau" disabled={current >= last} onClick={() => onPage(current + 1)}><img src={rightIcon} alt="" /></button>
    </nav>
  );
}

export function ExportButton({ label, run }: { label: string; run: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const start = async () => {
    setBusy(true);
    setProblem("");
    try { await run(); } catch (e) { setProblem(problemOf(e)); } finally { setBusy(false); }
  };
  return (
    <>
      {problem && <span className="ak-problem" role="alert">{problem}</span>}
      <button type="button" className="ak-button" disabled={busy} onClick={start}><img src={downloadIcon} alt="" />{busy ? "Đang xuất…" : label}</button>
    </>
  );
}

/** Modal on the native dialog element: focus is kept inside and Escape closes it. */
export function Dialog({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = box.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={box} className={`ak-dialog${wide ? " is-wide" : ""}`} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <header><h2 id={id}>{title}</h2><button type="button" aria-label="Đóng" onClick={onClose}><X size={18} /></button></header>
      {children}
    </dialog>
  );
}
