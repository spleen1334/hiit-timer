import test from 'node:test';
import assert from 'node:assert/strict';
import { catchUpTimer } from './catchUp.ts';
const settings = { initialDelay: 5, activeSeconds: 10, restSeconds: 3, rounds: 3, soundEnabled: true };
test('delayed tick crosses multiple phases using original deadlines', () => {
  const result = catchUpTimer('delay', 1, 5000, 20000, settings);
  assert.equal(result.phase, 'active');
  assert.equal(result.round, 2);
  assert.equal(result.deadline, 28000);
  assert.equal(result.remaining, 8000);
});
test('full session completes without adding a final rest', () => {
  assert.equal(catchUpTimer('delay', 1, 5000, 41000, settings).phase, 'complete');
  assert.equal(catchUpTimer('delay', 1, 5000, 999999, settings).remaining, 0);
});
test('exact boundaries advance, just before does not', () => {
  assert.equal(catchUpTimer('delay', 1, 5000, 4999, settings).transitioned, false);
  assert.equal(catchUpTimer('delay', 1, 5000, 5000, settings).remaining, 10000);
  assert.equal(catchUpTimer('active', 3, 41000, 41000, settings).phase, 'complete');
});
