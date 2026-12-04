// Regression test: JSON-file store (store.js)
// IDs are validated (no path tricks) and concurrent updates to one meeting are not lost.
// Uses a unique test ID and deletes its folder afterwards.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createSession, getSession, updateSession, getProject, sessionDir, chunksDir } from '../src/store.js';

const id = `regtest_${Date.now()}`;
after(() => fs.rm(sessionDir(id), { recursive: true, force: true }));

test('regression: unsafe or malformed IDs are refused', async () => {
  for (const bad of ['../../etc/passwd', '..', 'abc', 'a/b/c/d/e', 'x'.repeat(41), 'has space1', '%2e%2e%2f']) {
    assert.equal(await getSession(bad), null, `getSession(${bad})`);
    assert.equal(await getProject(bad), null, `getProject(${bad})`);
  }
  assert.equal(await updateSession('../oops', (s) => s), null);
});

test('regression: concurrent updates to one meeting are all kept', async () => {
  await createSession({ id, title: 'Regression', chunks: [], createdAt: new Date().toISOString() });
  assert.ok(existsSync(chunksDir(id)), 'chunks folder is created with the session');

  // 25 chunk uploads arriving at once must not overwrite each other
  await Promise.all(Array.from({ length: 25 }, (_, i) => updateSession(id, async (s) => {
    await new Promise((r) => setTimeout(r, Math.random() * 5));
    s.chunks.push(i);
  })));

  const s = await getSession(id);
  assert.equal(s.chunks.length, 25);
  assert.deepEqual([...s.chunks].sort((a, b) => a - b), Array.from({ length: 25 }, (_, i) => i));
  assert.ok(s.updatedAt, 'updatedAt is stamped');

  // a mutator that returns a new object replaces the session
  const replaced = await updateSession(id, (x) => ({ ...x, title: 'Renamed' }));
  assert.equal(replaced.title, 'Renamed');
  assert.equal((await getSession(id)).title, 'Renamed');

  assert.equal(await updateSession(`missing_${Date.now()}`, (x) => x), null, 'unknown session');
});