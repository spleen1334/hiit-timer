import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSettings } from './math.ts';
import { DEFAULT_SETTINGS } from './constants.ts';
test('invalid numeric values use defaults without coercion', () => {
  for (const value of [NaN, Infinity, -Infinity, '12', '', null, {}, true, undefined]) {
    const result = sanitizeSettings({ activeSeconds: value, restSeconds: value, rounds: value, initialDelay: value });
    assert.deepEqual(result, DEFAULT_SETTINGS);
  }
  assert.equal(sanitizeSettings({ soundEnabled: 'false' }).soundEnabled, DEFAULT_SETTINGS.soundEnabled);
});
test('durations and rounds are bounded integers with zero delay supported', () => {
  assert.deepEqual(sanitizeSettings({ activeSeconds: 999, restSeconds: -1, rounds: 2.7, initialDelay: 0, soundEnabled: false }), {
    activeSeconds: 120, restSeconds: 1, rounds: 3, initialDelay: 0, soundEnabled: false,
  });
  assert.equal(sanitizeSettings({ rounds: 999 }).rounds, 20);
  assert.equal(sanitizeSettings({ rounds: -1 }).rounds, 1);
  assert.equal(sanitizeSettings({ initialDelay: 999 }).initialDelay, 60);
});
