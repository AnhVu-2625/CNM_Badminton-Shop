import assert from "node:assert/strict";
import { test } from "node:test";
import { countdown, suggestion } from "../services/offerLogic.ts";

const offer = (code, state, discount) => ({ code, state, discount });

test("the best usable code is suggested, then the nearest one a bigger order unlocks", () => {
  const offers = [offer("A", "ready", 50_000), offer("B", "ready", 30_000), offer("C", "locked", 100_000)];
  assert.equal(suggestion(offers, null).code, "A");
  assert.equal(suggestion(offers, "B").code, "A");
  assert.equal(suggestion(offers, "A").code, "C");
});
test("nothing is suggested when it would not save more, or its golden hour has not started", () => {
  assert.equal(suggestion([], null), null);
  assert.equal(suggestion([offer("A", "ready", 50_000), offer("C", "locked", 40_000)], "A"), null);
  assert.equal(suggestion([offer("G", "upcoming", 50_000)], null), null);
});
test("the countdown shows hours, minutes and seconds and stops at zero", () => {
  assert.equal(countdown(3725), "01:02:05");
  assert.equal(countdown(0.2), "00:00:01");
  assert.equal(countdown(-5), "00:00:00");
});
