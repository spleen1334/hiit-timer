import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SECTION_VISIBILITY, sanitizeSectionVisibility } from './persistedState.ts';

test('plan visibility defaults and stored choices', () => {
  assert.deepEqual(sanitizeSectionVisibility({}), DEFAULT_SECTION_VISIBILITY);
  assert.deepEqual(sanitizeSectionVisibility(null), DEFAULT_SECTION_VISIBILITY);
  assert.deepEqual(sanitizeSectionVisibility({ warmup: false, workout: true }), {
    warmup: false, workout: true, cardio: true, cooldown: true, notes: true,
  });
  assert.equal(sanitizeSectionVisibility({ workout: 'true' }).workout, false);
});
