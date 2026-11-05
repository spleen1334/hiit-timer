import test from 'node:test';
import assert from 'node:assert/strict';
import { effects, state, reset, render } from './testHarness.mjs';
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
test('failed initial read never persists fallback; later edits may persist', () => {
  reset();
  let stored = '"valuable saved content"';
  const writes = [];
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem() { throw new Error('Read denied'); },
    setItem(_key, value) { writes.push(value); stored = value; },
  } });
  const hook = () => usePersistentState('key', () => 'default', { parse: JSON.parse });
  let [value, setValue, warning] = render(hook);
  assert.equal(value, 'default');
  assert.match(warning.message, /Read denied/);
  effects[0]();
  effects[0](); // StrictMode may replay mount effects.
  assert.deepEqual(writes, []);
  assert.equal(stored, '"valuable saved content"');
  setValue('intentional edit');
  [value, , warning] = render(hook);
  effects[0]();
  assert.deepEqual(writes, ['"intentional edit"']);
  assert.equal(value, 'intentional edit');
  assert.match(warning.message, /Read denied/);
});
test('normal missing-key initialization persists defaults', () => {
  reset();
  const writes = [];
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null, setItem: (_key, value) => writes.push(value) } });
  usePersistentState('key', () => 7, { parse: JSON.parse });
  effects[0]();
  assert.deepEqual(writes, ['7']);
});
