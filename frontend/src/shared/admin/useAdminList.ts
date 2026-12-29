import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../../services/api";
import { problemOf, requestQuery, toCsv, withFilters, type Cell } from "./adminLogic";

export type AdminPage<T> = {
  data: T[];
  current_page: number;
  last_page: number;
  from: number | null;
  to: number | null;
  total: number;
  counts: Record<string, number>;
  summary: Record<string, number>;
};

/** An admin list whose filters live in the address bar, so a reload or a shared link shows the same rows. */
export function useAdminList<T, P extends AdminPage<T> = AdminPage<T>>(path: string, defaults = "") {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const [search, setSearch] = useState(params.get("q") || "");
  const [result, setResult] = useState<P | null>(null);
  const [problem, setProblem] = useState("");
  const latest = useRef(0);

  const load = useCallback(() => {
    const ticket = ++latest.current;
    return api
      .get<P>(`${path}?${requestQuery(query, defaults)}`)
      .then(({ data }) => { if (ticket === latest.current) { setResult(data); setProblem(""); } })
      .catch((e) => { if (ticket === latest.current) setProblem(problemOf(e)); });
  }, [path, query, defaults]);
  useEffect(() => {
    void load();
    // Someone else may have changed the list while this tab was in the background.
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  const filter = useCallback((change: Record<string, string>) => {
    setParams((now) => withFilters(now, change), { replace: true });
  }, [setParams]);
  useEffect(() => {
    if (search.trim() === (new URLSearchParams(query).get("q") || "")) return;
    const timer = setTimeout(() => filter({ q: search.trim() }), 350);
    return () => clearTimeout(timer);
  }, [search, query, filter]);

  const reset = () => {
    setSearch("");
    setParams("", { replace: true });
  };
  /** Every row that matches the filters, not only the page on screen. */
  const all = async (change: Record<string, string> = {}): Promise<T[]> => {
    const rows: T[] = [];
    for (let page = 1, last = 1; page <= last; page++) {
      const asked = withFilters(params, { ...change, per_page: "50", page: String(page) });
      const { data } = await api.get<P>(`${path}?${requestQuery(asked.toString(), defaults)}`);
      rows.push(...data.data);
      last = data.last_page;
    }
    return rows;
  };
  return { params, filtered: [...params.keys()].some((key) => key !== "page"), search, setSearch, result, problem, load, filter, reset, all };
}

export function saveCsv(name: string, rows: Cell[][]) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  link.download = `${name}_${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" })}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
