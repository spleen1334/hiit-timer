import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { state, effects, reset } from './testHarness.mjs';
let saved;
globalThis.__bodyMock = { loadBodyData: async () => undefined, validateBodyAge: (age) => age, writeBodyData: async (data) => { saved = data; } };
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '../data/bodyData') return { url: 'mock:body', shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === 'mock:body') return { format: 'module', source: 'export const { loadBodyData, validateBodyAge, writeBodyData } = globalThis.__bodyMock;', shortCircuit: true };
    return next(url, context);
  },
});
const { useBodyData } = await import('./useBodyData.ts');
test('fresh profile and first measurement never persist demo entries', async () => {
  reset();
  const body = useBodyData();
  effects[0]();
  await Promise.resolve();
  assert.deepEqual(state[0].entries, []);
  await body.setProfile({ height: '180', age: '30' });
  assert.deepEqual(saved.entries, []);
  const entry = { id: 'real', date: '2026-01-01', weightKg: '80', bodyFatPercent: '' };
  await body.setEntries((entries) => [...entries, entry]);
  assert.deepEqual(saved.entries, [entry]);
});
