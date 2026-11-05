import test from 'node:test';
import assert from 'node:assert/strict';
import { effects, state, reset } from './testHarness.mjs';
const { usePersistentState } = await import('./usePersistentState.ts');
test('throwing storage getter falls back and exposes a warning', () => {
  reset();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('Storage denied'); } });
  const [value, , error] = usePersistentState('key', () => 42, { parse: JSON.parse });
  assert.equal(value, 42);
  assert.match(error.message, /Storage denied/);
  assert.doesNotThrow(() => effects[0]());
});
test('throwing getItem and invalid JSON fall back; writes expose warnings', () => {
  for (const getItem of [() => { throw new Error('Read denied'); }, () => '{bad']) {
    reset();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem, setItem() { throw new Error('Write denied'); } } });
    const [value, , error] = usePersistentState('key', () => [], { parse: JSON.parse });
    assert.deepEqual(value, []);
    assert.ok(error instanceof Error);
    effects[0]();
    assert.ok(state[1] instanceof Error);
  }
});
test('valid reads retain saved state without warnings', () => {
  reset();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => '12', setItem() {} } });
  const [value, , error] = usePersistentState('key', () => 0, { parse: JSON.parse });
  assert.equal(value, 12);
  assert.equal(error, null);
});
test('write failures expose a stable warning without replacing the value', () => {
  reset();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null, setItem() { throw new Error('Write denied'); } } });
  usePersistentState('key', () => 7, { parse: JSON.parse });
  effects[0]();
  const error = state[1];
  effects[0]();
  assert.match(error.message, /Write denied/);
  assert.equal(state[1], error);
  assert.equal(state[0], 7);
});
