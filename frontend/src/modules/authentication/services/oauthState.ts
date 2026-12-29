export function beginOAuthState(storage: Pick<Storage, "setItem">): string {
  const state = crypto.randomUUID();
  storage.setItem("auth-oauth-state", state);
  return state;
}
export function consumeOAuthState(
  state: string | null,
  storage: Pick<Storage, "getItem" | "removeItem">,
): boolean {
  const expected = storage.getItem("auth-oauth-state");
  storage.removeItem("auth-oauth-state");
  return !!expected && !!state && expected === state;
}
