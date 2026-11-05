import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function worker() {
  const handlers = {};
  const deleted = [], added = [], put = [];
  const cache = { addAll: async (urls) => added.push(...urls), match: async () => undefined, put: async (...args) => put.push(args) };
  const context = {
    URL,
    self: { location: { pathname: '/hiit-timer/sw.js', origin: 'https://example.test' }, __PRECACHE_VERSION: 'new', __PRECACHE_ASSETS: ['assets/app.js', 'assets/app.css'], addEventListener: (name, fn) => { handlers[name] = fn; }, skipWaiting() {}, clients: { claim() {} } },
    importScripts() {},
    caches: { open: async () => cache, keys: async () => ['other-app', 'pulse-trainer:/other/:old', 'pulse-trainer:/hiit-timer/:old', 'pulse-trainer-v3:/hiit-timer/', 'pulse-trainer:/hiit-timer/:new'], delete: async (name) => deleted.push(name) },
    fetch: async () => ({ ok: true, type: 'basic', clone() { return this; } }),
  };
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), context);
  return { handlers, deleted, added, put, context };
}
test('installation includes compiled assets; activation only removes own base caches', async () => {
  const w = worker();
  let pending;
  w.handlers.install({ waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.ok(w.added.includes('/hiit-timer/assets/app.js'));
  assert.ok(w.added.includes('/hiit-timer/assets/app.css'));
  w.handlers.activate({ waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.deepEqual(w.deleted, ['pulse-trainer:/hiit-timer/:old', 'pulse-trainer-v3:/hiit-timer/']);
});
test('runtime caching excludes external, unrelated, failed and opaque requests', async () => {
  const w = worker();
  async function request(path, response) {
    let pending;
    const waits = [];
    w.context.fetch = async () => response;
    w.handlers.fetch({ request: { url: new URL(path, 'https://example.test').href, method: 'GET' }, respondWith: (promise) => { pending = promise; }, waitUntil: (promise) => waits.push(promise) });
    await pending;
    await Promise.all(waits);
    return pending;
  }
  const good = { ok: true, type: 'basic', clone() { return this; } };
  assert.equal(await request('https://external.test/hiit-timer/assets/app.js', good), undefined);
  assert.equal(await request('/elsewhere/data.json', good), undefined);
  assert.equal(await request('/hiit-timer/private.json', good), undefined);
  await request('/hiit-timer/assets/app.js', { ...good, ok: false });
  await request('/hiit-timer/assets/app.js', { ...good, type: 'opaque' });
  assert.equal(w.put.length, 0);
  await request('/hiit-timer/assets/app.js', good);
  assert.equal(w.put.length, 1);
});
