import test from 'node:test';
import assert from 'node:assert/strict';
import { effects, reset } from './testHarness.mjs';
const { useWakeLock } = await import('./useWakeLock.ts');
function environment(request) {
  const doc = new EventTarget();
  doc.visibilityState = 'visible';
  globalThis.document = doc;
  globalThis.window = { isSecureContext: true };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { wakeLock: { request } } });
  return doc;
}
function sentinel() {
  const lock = new EventTarget();
  lock.released = false;
  lock.release = async () => { lock.released = true; lock.dispatchEvent(new Event('release')); };
  return lock;
}
test('pending request is released after cleanup', async () => {
  reset();
  let resolve;
  environment(() => new Promise((done) => { resolve = done; }));
  useWakeLock('running');
  const cleanup = effects[0]();
  cleanup();
  const lock = sentinel();
  resolve(lock);
  await Promise.resolve();
  assert.equal(lock.released, true);
});
test('released sentinel is reacquired on visibility restore without duplicate requests', async () => {
  reset();
  const locks = [];
  const doc = environment(async () => { const lock = sentinel(); locks.push(lock); return lock; });
  useWakeLock('running');
  const cleanup = effects[0]();
  doc.dispatchEvent(new Event('visibilitychange'));
  await Promise.resolve();
  assert.equal(locks.length, 1);
  doc.visibilityState = 'hidden';
  await locks[0].release();
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  await Promise.resolve();
  assert.equal(locks.length, 2);
  cleanup();
  assert.equal(locks[1].released, true);
});
test('visibility restored during delayed release reacquires once', async () => {
  reset();
  let resolveRequest, resolveRelease;
  let requests = 0;
  const replacement = sentinel();
  const doc = environment(() => {
    requests += 1;
    if (requests === 1) return new Promise((resolve) => { resolveRequest = resolve; });
    return Promise.resolve(replacement);
  });
  useWakeLock('running');
  const cleanup = effects[0]();
  doc.visibilityState = 'hidden';
  doc.dispatchEvent(new Event('visibilitychange'));
  const lock = sentinel();
  lock.release = () => new Promise((resolve) => { resolveRelease = resolve; });
  resolveRequest(lock);
  await Promise.resolve();
  assert.equal(typeof resolveRelease, 'function');
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(requests, 1);
  resolveRelease();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(requests, 2);
  cleanup();
  assert.equal(replacement.released, true);
});
test('request denial does not trigger an automatic retry loop', async () => {
  reset();
  let requests = 0;
  environment(async () => { requests += 1; throw new Error('Denied'); });
  useWakeLock('running');
  const cleanup = effects[0]();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(requests, 1);
  cleanup();
});
test('cleanup during hidden-acquisition release prevents late reacquisition', async () => {
  reset();
  let resolveRequest, resolveRelease;
  let requests = 0;
  const doc = environment(() => { requests += 1; return new Promise((resolve) => { resolveRequest = resolve; }); });
  useWakeLock('running');
  const cleanup = effects[0]();
  doc.visibilityState = 'hidden';
  const lock = sentinel();
  lock.release = () => new Promise((resolve) => { resolveRelease = resolve; });
  resolveRequest(lock);
  await Promise.resolve();
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  cleanup();
  resolveRelease();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(requests, 1);
});
