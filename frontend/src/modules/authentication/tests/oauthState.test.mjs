import test from "node:test";
import assert from "node:assert/strict";
import { beginOAuthState, consumeOAuthState } from "../services/oauthState.ts";
function store() {
  const values = new Map();
  return {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
    removeItem: (k) => values.delete(k),
  };
}
test("OAuth callback accepts the initiating browser once", () => {
  const s = store();
  const state = beginOAuthState(s);
  assert.equal(consumeOAuthState(state, s), true);
  assert.equal(consumeOAuthState(state, s), false);
});
test("OAuth callback rejects another browser and a missing state", () => {
  const a = store(),
    b = store();
  const state = beginOAuthState(a);
  assert.equal(consumeOAuthState(state, b), false);
  assert.equal(consumeOAuthState(null, a), false);
});
test("Mismatched callback invalidates the pending browser state", () => {
  const s = store();
  const state = beginOAuthState(s);
  assert.equal(consumeOAuthState("wrong", s), false);
  assert.equal(consumeOAuthState(state, s), false);
});
