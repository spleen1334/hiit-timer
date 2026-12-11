import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSeriesSegments, CHART_PADDING_X, CHART_WIDTH, closestChartDot, getPointX, getSeriesBounds, sampleChartEntries } from './chartGeometry.ts';

const entry = (day, weight = 70, bodyFat = 20) => ({
  id: String(day),
  date: new Date(Date.UTC(2026, 10, day)),
  weight,
  bodyFat,
});

test('keeps small changes in perspective and adds headroom for wider changes', () => {
  assert.deepEqual(getSeriesBounds([70]), { min: 65, max: 75 });
  assert.deepEqual(getSeriesBounds([70, 70.1]), { min: 65, max: 76 });
  assert.deepEqual(getSeriesBounds([60, 100]), { min: 54, max: 106 });
});

test('respects percentage limits without clipping existing out-of-range values', () => {
  assert.deepEqual(getSeriesBounds([0, 0.5], 100), { min: 0, max: 10 });
  assert.deepEqual(getSeriesBounds([99.9, 100], 100), { min: 90, max: 100 });
  assert.deepEqual(getSeriesBounds([105.2], 100), { min: 96, max: 106 });
});

test('positions both series by elapsed date and breaks missing values', () => {
  const entries = [entry(1), entry(2, null), entry(27)];
  const expected = CHART_PADDING_X + (CHART_WIDTH - 2 * CHART_PADDING_X) / 26;
  assert.ok(Math.abs(getPointX(entries[1].date, entries) - expected) < 1e-10);
  const weight = buildSeriesSegments(entries, (item) => item.weight, 60, 80);
  const fat = buildSeriesSegments(entries, (item) => item.bodyFat, 10, 30);
  assert.deepEqual(weight.map((segment) => segment.length), [1, 1]);
  assert.deepEqual(fat.map((segment) => segment.length), [3]);
  assert.equal(fat[0][1].x, getPointX(entries[1].date, entries));
  assert.equal(weight[0][0].x, CHART_PADDING_X);
  assert.equal(weight[1][0].x, CHART_WIDTH - CHART_PADDING_X);
});

test('centers a single or repeated date and retains sampled endpoints', () => {
  const sameDate = [entry(1), entry(1)];
  assert.equal(getPointX(sameDate[0].date, sameDate), CHART_WIDTH / 2);
  assert.equal(getPointX(sameDate[0].date, [sameDate[0]]), CHART_WIDTH / 2);
  const entries = Array.from({ length: 150 }, (_, index) => entry(index + 1));
  const sampled = sampleChartEntries(entries);
  assert.equal(sampled.length, 120);
  assert.equal(sampled[0], entries[0]);
  assert.equal(sampled.at(-1), entries.at(-1));
  assert.equal(getPointX(sampled.at(-1).date, sampled), CHART_WIDTH - CHART_PADDING_X);
});

test('overlapping touch targets select the closest plotted point in screen coordinates', () => {
  const dots = [
    { entryId: 'nov-1', left: 5.625, top: 50 },
    { entryId: 'nov-2', left: 9.038, top: 50 },
    { entryId: 'nov-27', left: 94.375, top: 50 },
  ];
  assert.equal(closestChartDot(dots, 18, 110, 320, 220).entryId, 'nov-1');
  assert.equal(closestChartDot(dots, 29, 110, 320, 220).entryId, 'nov-2');
  assert.equal(closestChartDot(dots, 302, 110, 320, 220).entryId, 'nov-27');
});
