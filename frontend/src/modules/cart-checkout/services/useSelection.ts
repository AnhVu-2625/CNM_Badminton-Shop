import { useState } from "react";
import type { CartData } from "./cartApi";
import { canOrder, chosenSummary } from "./cartLogic";

const KEY = "cart-left-out";

function readLeftOut(): number[] {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

/** After an order the products that stayed in the cart are selected again. */
export const forgetSelection = () => sessionStorage.removeItem(KEY);

/**
 * Which lines the customer wants to order now. Only the ones left out are remembered (by variant, for this
 * browser tab), so a product just added to the cart is always selected.
 */
export function useSelection(cart: CartData | null) {
  const [leftOut, setLeftOut] = useState(readLeftOut);
  const save = (next: number[]) => {
    sessionStorage.setItem(KEY, JSON.stringify(next));
    setLeftOut(next);
  };
  const orderable = (cart?.items ?? []).filter(canOrder);
  const chosen = orderable.filter((line) => !leftOut.includes(line.variant_id));

  return {
    orderable,
    chosen,
    isChosen: (variantId: number) => chosen.some((line) => line.variant_id === variantId),
    choose: (variantId: number, on: boolean) =>
      save(on ? leftOut.filter((id) => id !== variantId) : [...leftOut, variantId]),
    chooseAll: (on: boolean) => save(on ? [] : orderable.map((line) => line.variant_id)),
    /** Undefined when the whole cart is ordered. */
    variantIds: cart && chosen.length < cart.items.length ? chosen.map((line) => line.variant_id) : undefined,
    summary: chosenSummary(chosen),
  };
}
