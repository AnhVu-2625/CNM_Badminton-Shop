import { useState } from "react";
import { toProblem } from "./cartApi";

/** State of an "add to cart" button: busy while the request runs, then the reason if it was refused. */
export function useAdd(onAdd: (variantId: number) => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const add = async (variantId: number) => {
    setBusy(true);
    setProblem("");
    try {
      await onAdd(variantId);
    } catch (e) {
      setProblem(toProblem(e).message);
    }
    setBusy(false);
  };
  return { add, busy, problem, clearProblem: () => setProblem("") };
}
