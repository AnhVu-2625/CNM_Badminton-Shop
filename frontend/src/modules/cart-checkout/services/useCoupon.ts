import { useCallback, useEffect, useState } from "react";
import { fetchCheckout, toProblem, type CheckoutPreview } from "./cartApi";
import { chosenVariants } from "./cartLogic";

/**
 * A discount code tried out in the cart, and the codes the shop suggests. The server prices both again whenever
 * the selected lines change. Only customers have offers: many codes depend on their earlier orders.
 */
export function useCoupon(
  subtotal: number,
  variantIds: number[] | undefined,
  isCustomer: boolean,
  onProblem: (message: string) => void,
) {
  const [code, setCode] = useState("");
  const [priced, setPriced] = useState<CheckoutPreview | null>(null);
  const [pricing, setPricing] = useState(false);
  const [round, setRound] = useState(0);
  // A new array on every render, so the effect compares its text.
  const chosen = variantIds?.join("-");

  useEffect(() => {
    if (!subtotal || (!code && !isCustomer)) return;
    let stale = false;
    setPricing(true);
    fetchCheckout(code || undefined, chosenVariants(chosen ?? null))
      .then((next) => !stale && setPriced(next))
      .catch((e) => !stale && code && onProblem(toProblem(e).message))
      .finally(() => !stale && setPricing(false));
    return () => {
      stale = true;
    };
  }, [code, subtotal, chosen, isCustomer, round, onProblem]);

  const apply = (next: string) => {
    onProblem("");
    setPriced(null);
    setPricing(false);
    setCode(next);
  };

  const coupon = code ? (priced?.coupon ?? null) : null;
  // A preview of an older cart must not show its totals next to the current lines.
  const discounted = coupon?.valid && priced?.cart.summary.subtotal === subtotal ? priced.cart.summary : null;
  /** Asks again, for when a golden hour ends while the cart is open. */
  const refresh = useCallback(() => setRound((n) => n + 1), []);
  const offers = isCustomer && subtotal ? (priced?.offers ?? []) : [];
  return { coupon, offers, discounted, pricing, apply, refresh };
}
