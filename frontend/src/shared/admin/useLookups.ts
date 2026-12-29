import { useEffect, useState } from "react";
import { api } from "../../services/api";

export type Lookup = { id: number; name: string; slug: string };

/** Categories and brands for filters and forms. A failure leaves the lists empty; the page itself still works. */
export function useLookups() {
  const [lookups, setLookups] = useState<{ categories: Lookup[]; brands: Lookup[] }>({ categories: [], brands: [] });
  useEffect(() => {
    let current = true;
    for (const name of ["categories", "brands"] as const)
      api.get<{ data: Lookup[] }>(`/${name}`).then(({ data }) => { if (current) setLookups((now) => ({ ...now, [name]: data.data })); }).catch(() => undefined);
    return () => { current = false; };
  }, []);
  return lookups;
}
