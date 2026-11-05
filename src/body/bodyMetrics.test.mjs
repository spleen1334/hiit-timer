import test from 'node:test';
import assert from 'node:assert/strict';
import { validateBodyMetricEntries } from './bodyMetrics.ts';
const row = { id: 'a', date: '2024-02-29', weightKg: '80', bodyFatPercent: '20' };
test('ascending dates and reordered object fields normalize successfully', () => {
  const entries = validateBodyMetricEntries([row, { bodyFatPercent: '0', weightKg: '81', date: '2024-03-01', id: 'b' }]);
  assert.deepEqual(entries.map((entry) => entry.id), ['b', 'a']);
  assert.equal(validateBodyMetricEntries([{ ...row, bodyFatPercent: '100' }]).length, 1);
});
test('rejects impossible dates, malformed dates, invalid fat and duplicate dates', () => {
  for (const date of ['2023-02-29', '2024-02-30', '2024-04-31', '2024-13-01', '2024-2-01']) {
    assert.throws(() => validateBodyMetricEntries([{ ...row, date }]));
  }
  for (const bodyFatPercent of ['100.1', '-1', 'Infinity', 'NaN']) {
    assert.throws(() => validateBodyMetricEntries([{ ...row, bodyFatPercent }]));
  }
  assert.throws(() => validateBodyMetricEntries([row, { ...row, date: ` ${row.date} ` }]));
});
