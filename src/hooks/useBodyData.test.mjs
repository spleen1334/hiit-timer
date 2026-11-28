import test from 'node:test';
import assert from 'node:assert/strict';
import { state, effects, reset } from './testHarness.mjs';
import { writeBodyData } from '../data/bodyData.ts';
import { buildBodyCsvExport } from '../data/bodyCsv.ts';
import { BODY_HEIGHT_KEY, BODY_METRICS_KEY } from '../data/storageKeys.ts';
const { useBodyData } = await import('./useBodyData.ts');

const tick = () => new Promise((resolve) => setImmediate(resolve));
const entry = { id: 'real', date: '2026-01-01', weightKg: '80', bodyFatPercent: '' };
const empty = { entries: [], height: '', age: '' };

function database(initial) {
  let persisted = initial;
  let pending;
  globalThis.indexedDB = { open() {
    const request = { result: { transaction(_store, mode) {
      let staged;
      let read = false;
      const transaction = {
        objectStore: () => ({
          get(key) {
            assert.equal(key, 'body');
            const get = { result: structuredClone(persisted) };
            queueMicrotask(() => { read = true; get.onsuccess(); });
            return get;
          },
          put(value, key) {
            assert.equal(mode, 'readwrite');
            assert.equal(key, 'body');
            staged = structuredClone(value);
          },
        }),
        commit() {
          if (staged !== undefined) persisted = staged;
          transaction.oncomplete();
          return read;
        },
        abort() { transaction.onabort(); },
      };
      if (mode === 'readwrite') pending = transaction;
      return transaction;
    } } };
    queueMicrotask(() => request.onsuccess());
    return request;
  } };
  return { get persisted() { return persisted; }, get pending() { return pending; } };
}

async function load() {
  reset();
  const body = useBodyData();
  effects[0]();
  await tick();
  assert.equal(state[1], true);
  return body;
}

test('fresh profile and first measurement never persist demo entries', async () => {
  const db = database(undefined);
  const body = await load();
  assert.deepEqual(state[0], empty);
  const profile = body.setProfile({ height: '180', age: '30' });
  await tick();
  assert.equal(db.pending.commit(), true);
  await profile;
  assert.deepEqual(db.persisted, { ...empty, height: '180', age: '30' });
  const measurement = body.setEntries((entries) => [...entries, entry]);
  await tick();
  assert.equal(db.pending.commit(), true);
  await measurement;
  assert.deepEqual(db.persisted.entries, [entry]);
});

test('stale height edit uses the latest committed rows and publishes only after commit', async () => {
  const before = { ...empty, entries: [entry] };
  const db = database(before);
  const stale = await load();
  const otherTab = writeBodyData(empty);
  await tick();
  db.pending.commit();
  await otherTab;

  let finished = false;
  const save = stale.setHeight('180').then(() => { finished = true; });
  await tick();
  assert.equal(finished, false);
  assert.deepEqual(state[0], before);
  assert.deepEqual(db.persisted, empty);
  assert.equal(db.pending.commit(), true, 'the write transaction also performed the read');
  await save;
  assert.equal(finished, true);
  assert.deepEqual(db.persisted, { ...empty, height: '180' });
  assert.deepEqual(state[0], db.persisted);

  const aborted = stale.setHeight('181');
  const rejected = assert.rejects(aborted, /aborted/);
  await tick();
  db.pending.abort();
  await rejected;
  assert.equal(db.persisted.height, '180');
  assert.deepEqual(state[0], db.persisted);
});

test('CSV export includes legacy data before the Body screen is opened', async (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  const values = new Map([[BODY_METRICS_KEY, JSON.stringify([entry])], [BODY_HEIGHT_KEY, '180']]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => values.get(key) ?? null, removeItem: (key) => values.delete(key) },
  });
  const db = database(undefined);
  const csv = buildBodyCsvExport();
  await tick();
  assert.ok(db.pending, 'export starts migration without opening Body');
  db.pending.commit();
  assert.equal(await csv, 'date,weightKg,bodyFatPercent,heightCm,ageYears\n2026-01-01,80,,180,');
});
