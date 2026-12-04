// Regression test: account checks (auth.js)
// Only uses paths that reject before anything is written, so the real backend/data
// folder (users.json, tokens.json) is never changed by this test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register, login, userFromRequest, AuthError } from '../src/auth.js';

const req = (authorization) => ({ get: (h) => (h.toLowerCase() === 'authorization' ? authorization : undefined) });

test('regression: register rejects bad email and short password with 400', async () => {
  for (const email of ['', 'no-at-sign', 'a@b', 'two words@x.com']) {
    await assert.rejects(register({ email, password: 'secret123' }), (e) => e instanceof AuthError && e.status === 400 && /valid email/.test(e.message));
  }
  await assert.rejects(register({ email: 'test@example.com', password: '12345' }), (e) => e.status === 400 && /at least 6/.test(e.message));
  await assert.rejects(register({ email: 'test@example.com' }), (e) => e.status === 400, 'missing password');
});

test('regression: login with an unknown account fails with 401', async () => {
  const email = `nobody-${Date.now()}@example.invalid`;
  await assert.rejects(login({ email, password: 'whatever1' }), (e) => e instanceof AuthError && e.status === 401 && e.message === 'Wrong email or password');
  await assert.rejects(login({}), (e) => e.status === 401, 'empty body');
});

test('regression: requests without a valid bearer token have no user', async () => {
  assert.equal(await userFromRequest(req(undefined)), null);
  assert.equal(await userFromRequest(req('')), null);
  assert.equal(await userFromRequest(req('Bearer ')), null);
  assert.equal(await userFromRequest(req(`Bearer not-a-real-token-${Date.now()}`)), null);
  assert.equal(await userFromRequest(req('Basic dXNlcjpwYXNz')), null);
});