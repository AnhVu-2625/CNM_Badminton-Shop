// Rules for suggesting discount codes. No browser or React imports here, so tests can load it directly.

export type Offer = {
  code: string;
  name: string;
  /** ready: usable now. locked: needs a bigger order. upcoming: its golden hour has not started. */
  state: "ready" | "locked" | "upcoming";
  percent: number | null;
  /** What it takes off this order, or off the smallest order that qualifies. */
  discount: number;
  min_order: number;
  missing: number;
  golden_hour: { hours: string; is_open: boolean; starts: string; closes_in: number | null } | null;
};

/**
 * The one code worth pointing out: the best usable one unless the customer already has something as good,
 * otherwise the nearest one a bigger order unlocks. Offers arrive sorted by the server.
 */
export function suggestion(offers: Offer[], applied: string | null): Offer | null {
  const current = offers.find((offer) => offer.code === applied)?.discount ?? 0;
  const ready = offers.find((offer) => offer.state === "ready");
  if (ready && ready.code !== applied && ready.discount > current) return ready;
  return offers.find((offer) => offer.state === "locked" && offer.discount > current) ?? null;
}

/** 3725 becomes "01:02:05". */
export function countdown(seconds: number) {
  const left = Math.max(0, Math.ceil(seconds));
  return [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}
