import { useCallback, useEffect, useRef, useState } from "react";
import {
  addToCart,
  clearCart,
  fetchCart,
  removeLine,
  setQuantity,
  toProblem,
  type CartData,
  type CartLineData,
} from "./cartApi";

/** How long to wait for the customer to stop clicking + or - before saving. */
const SAVE_DELAY = 350;

/** The cart on screen and every way to change it. It is loaded again when another person logs in. */
export function useCart(userId: number | undefined) {
  const [cart, setCart] = useState<CartData | null>(null);
  const [problem, setProblem] = useState("");
  // Quantities the customer chose that the server has not confirmed yet.
  const [drafts, setDrafts] = useState<Record<number, number>>({});
  const [lineErrors, setLineErrors] = useState<Record<number, string>>({});
  const [removed, setRemoved] = useState<CartLineData[]>([]);
  const [working, setWorking] = useState(false);
  // Quantity changes still waiting for the customer to stop clicking.
  const waiting = useRef(new Map<number, { timer: number; quantity: number }>());
  const latest = useRef(0);

  /** Runs a cart request; an older response never overwrites a newer one. */
  const run = useCallback(async (request: () => Promise<CartData>) => {
    const ticket = ++latest.current;
    const next = await request();
    if (ticket === latest.current) setCart(next);
  }, []);

  const load = useCallback(() => {
    setProblem("");
    run(fetchCart).catch((e) => setProblem(toProblem(e).message));
  }, [run]);

  useEffect(load, [load, userId]);
  useEffect(() => {
    const pending = waiting.current;
    return () => {
      // Leaving right after a click must not lose the change: save it now instead of dropping it.
      pending.forEach(({ timer, quantity }, id) => {
        clearTimeout(timer);
        setQuantity(id, quantity).catch(() => {});
      });
      pending.clear();
    };
  }, []);

  const changeQuantity = (id: number, quantity: number) => {
    setDrafts((all) => ({ ...all, [id]: quantity }));
    setLineErrors(({ [id]: _, ...rest }) => rest);
    clearTimeout(waiting.current.get(id)?.timer);
    const timer = window.setTimeout(async () => {
      waiting.current.delete(id);
      try {
        await run(() => setQuantity(id, quantity));
      } catch (e) {
        setLineErrors((all) => ({ ...all, [id]: toProblem(e).message }));
        await run(fetchCart).catch(() => {});
      }
      // Keep the draft if the customer has clicked again meanwhile.
      setDrafts((all) => {
        if (all[id] !== quantity) return all;
        const { [id]: _, ...rest } = all;
        return rest;
      });
    }, SAVE_DELAY);
    waiting.current.set(id, { timer, quantity });
  };

  const change = async (request: () => Promise<CartData>, undo: CartLineData[]) => {
    setWorking(true);
    setProblem("");
    try {
      await run(request);
      setRemoved(undo);
    } catch (e) {
      setProblem(toProblem(e).message);
    }
    setWorking(false);
  };
  const remove = async (lines: CartLineData[]) => {
    for (const { id } of lines) {
      clearTimeout(waiting.current.get(id)?.timer);
      waiting.current.delete(id);
    }
    setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([id]) => !lines.some((l) => l.id === Number(id)))));
    await change(async () => {
      if (lines.length === cart!.items.length) return clearCart();
      let next = cart!;
      for (const line of lines) next = await removeLine(line.id);
      return next;
    }, lines);
    // Several requests may stop halfway: show what is really left.
    if (lines.length > 1) await run(fetchCart).catch(() => {});
  };
  const undo = () =>
    change(async () => {
      let next = cart!;
      for (const line of removed) next = await addToCart(line.variant_id, line.quantity, line.stringing);
      return next;
    }, []);

  return {
    cart,
    problem,
    setProblem,
    load,
    /** What the customer sees: the number they just chose, even while it is being saved. */
    quantityOf: (line: CartLineData) => drafts[line.id] ?? line.quantity,
    errorOf: (line: CartLineData) => lineErrors[line.id],
    changeQuantity,
    add: (variantId: number) => run(() => addToCart(variantId, 1)),
    remove,
    removed,
    undo,
    working,
    saving: working || Object.keys(drafts).length > 0,
  };
}
