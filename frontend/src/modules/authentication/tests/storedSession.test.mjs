import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readStoredSession } from '../../../shared/auth/storedSession.ts';

let values;
beforeEach(() => {
  values = new Map([['cart_token', 'keep-guest-cart']]);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => values.get(key) ?? null,
    removeItem: key => values.delete(key),
  }});
});
const user = { id: 1, name: 'Admin', email: 'admin@badminton.local', roles: ['ADMIN'] };
function save(value) {
  values.set('user', JSON.stringify(value));
  values.set('token', 'cached-token');
}
test('old user without roles is discarded without deleting guest cart', () => {
  save({ id: 1, name: 'Old user', role: 'ADMIN' });
  assert.equal(readStoredSession(), null);
  assert.equal(values.has('user'), false);
  assert.equal(values.has('token'), false);
  assert.equal(values.get('cart_token'), 'keep-guest-cart');
});
test('malformed JSON is discarded', () => {
  values.set('user', '{broken'); values.set('token', 'old-token');
  assert.equal(readStoredSession(), null);
  assert.equal(values.has('token'), false);
});
test('valid cached session remains available for server verification', () => {
  save(user);
  assert.deepEqual(readStoredSession(), { user, token: 'cached-token' });
});
test('role objects, strings and unknown roles are rejected', () => {
  for (const roles of [[{ name: 'ADMIN' }], 'ADMIN', ['SUPERUSER']]) {
    save({ ...user, roles });
    assert.equal(readStoredSession(), null);
  }
});
test('user without token does not become an authenticated session', () => {
  save(user); values.delete('token');
  assert.equal(readStoredSession(), null);
});
test('blocked browser storage keeps guest session usable', () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('Storage blocked'); } });
  assert.equal(readStoredSession(), null);
});
