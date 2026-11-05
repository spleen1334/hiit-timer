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
