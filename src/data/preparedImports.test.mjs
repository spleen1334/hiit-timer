import test from 'node:test';
import assert from 'node:assert/strict';
import { preparePlanTimerImport, commitPlanTimerImport } from './planTimerData.ts';
import { prepareBodyCsvImport, commitBodyCsvImport } from './bodyCsv.ts';
import { persistedState } from './persistedState.ts';

const payload = (localStorage) => JSON.stringify({ type: 'pulse-trainer-plan-timer', version: 1, localStorage });
const csv = 'date,weightKg,bodyFatPercent,heightCm,ageYears\n2026-01-01,80,20,180,30';
function storage(fail = () => false) {
  const values = new Map([['pulse-hiit-locale', 'uk'], ['pulse-trainer-timer-tool', 'stopwatch'], ['pulse-trainer-body-height', '170'], ['unrelated', 'keep']]);
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem(key, value) { if (fail(key)) throw Error('storage failure'); values.set(key, value); },
    removeItem(key) { if (fail(key)) throw Error('storage failure'); values.delete(key); },
  };
  return values;
}

test('preparation is inert; commit replaces only scoped keys and removes omissions', async () => {
  const values = storage(); const before = [...values];
  const prepared = preparePlanTimerImport(payload({ 'pulse-hiit-locale': 'en' }));
  assert.deepEqual([...values], before);
  assert.equal(prepared.count, 1);
  assert.ok(prepared.removedKeys.includes('pulse-trainer-timer-tool'));
  await commitPlanTimerImport(prepared);
  assert.equal(values.get('pulse-hiit-locale'), 'en');
  assert.equal(values.has('pulse-trainer-timer-tool'), false);
  assert.equal(values.get('pulse-trainer-body-height'), '170');
  assert.equal(values.get('unrelated'), 'keep');
});

test('malformed imports never change storage', () => {
  const values = storage(); const before = [...values];
  for (const input of ['null', payload({ 'pulse-hiit-settings': '{"rounds":"bad"}' }), payload({ 'pulse-hiit-locale': 'no-such-locale' }), payload({ unrelated: 'oops' })]) {
    assert.throws(() => preparePlanTimerImport(input));
  }
  for (const input of [csv.replace('180', '-1'), csv.replace('80,20', 'bad,20'), csv.replace('30', '999'), csv.replace('80', '"80"oops')]) assert.throws(() => prepareBodyCsvImport(input));
  assert.deepEqual([...values], before);
});

test('direct and wrapped programs round-trip through the actual persisted-state parser', async () => {
  const program = { warmup: 'Custom warmup', workout: 'Unfinished workout text preserved verbatim', cardio: 'Custom cardio', cooldown: 'Custom cooldown', notes: 'My custom notes' };
  for (const candidate of [program, { schemaVersion: 3, trainingProgram: program }]) {
    const values = storage(); const before = new Map(values);
    const prepared = preparePlanTimerImport(payload({ 'pulse-trainer-program': JSON.stringify(candidate) }));
    assert.deepEqual(values, before);
    await commitPlanTimerImport(prepared);
    const restored = persistedState.trainingProgram.parse(values.get('pulse-trainer-program'));
    assert.deepEqual(restored, program);
  }
});

test('partial write failure restores exact previous values, including missing keys', async () => {
  let failed = false;
  const values = storage((key) => key === 'pulse-trainer-timer-tool' && !failed && (failed = true));
  const before = new Map(values);
  await assert.rejects(commitPlanTimerImport(preparePlanTimerImport(payload({ 'pulse-hiit-locale': 'en' }))), /storage failure/);
  assert.deepEqual(values, before);
});

test('rollback failure is explicitly reported', async () => {
  storage((key) => key === 'pulse-trainer-timer-tool');
  await assert.rejects(commitPlanTimerImport(preparePlanTimerImport(payload({}))), (error) => /rollback failed/.test(error.message) && error.rollbackErrors.length > 0 && error.cause instanceof Error);
});

test('body preparation is inert and commit waits for transaction completion', async () => {
  const values = storage(); const before = [...values];
  let transaction; let written;
  globalThis.indexedDB = { open() {
    const request = {};
    queueMicrotask(() => {
      request.result = { transaction() {
        transaction = { objectStore: () => ({ put(value) { written = value; } }) };
        return transaction;
      } };
      request.onsuccess();
    });
    return request;
  } };
  const prepared = prepareBodyCsvImport(csv);
  assert.equal(prepared.count, 1);
  assert.deepEqual([...values], before);
  let complete = false;
  const commit = commitBodyCsvImport(prepared).then(() => { complete = true; });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(complete, false);
  assert.equal(written.entries.length, 1);
  assert.equal(written.height, '180');
  assert.equal(written.age, '30');
  transaction.oncomplete(); await commit;
  assert.equal(values.has('pulse-trainer-body-height'), false);
  assert.equal(values.get('unrelated'), 'keep');
  const aborted = commitBodyCsvImport(prepareBodyCsvImport(csv));
  await new Promise((resolve) => setImmediate(resolve));
  transaction.error = Error('transaction aborted'); transaction.onabort();
  await assert.rejects(aborted, /transaction aborted/);
});
