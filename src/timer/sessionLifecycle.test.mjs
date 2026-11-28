import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Rerender-capable hook harness; timers only fire when explicitly requested.
let slots, cursor, pendingEffects, interval, now;
const sameDeps = (a, b) => a && b && a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
globalThis.__timerHooks = {
  useState(initial) {
    const index = cursor++;
    if (!slots[index]) slots[index] = { value: typeof initial === 'function' ? initial() : initial };
    return [slots[index].value, (value) => { slots[index].value = typeof value === 'function' ? value(slots[index].value) : value; }];
  },
  useRef(value) {
    const index = cursor++;
    return slots[index] ??= { current: value };
  },
  useCallback(callback, deps) {
    const index = cursor++;
    if (!sameDeps(slots[index]?.deps, deps)) slots[index] = { callback, deps };
    return slots[index].callback;
  },
  useEffect(effect, deps) {
    const index = cursor++;
    if (!sameDeps(slots[index]?.deps, deps)) {
      const previous = slots[index];
      const slot = slots[index] = { deps };
      pendingEffects.push(() => { previous?.cleanup?.(); slot.cleanup = effect(); });
    }
  },
};
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react') return { url: 'mock:timer-react', shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === 'mock:timer-react') return { format: 'module', source: 'export const { useState, useRef, useCallback, useEffect } = globalThis.__timerHooks;', shortCircuit: true };
    return next(url, context);
  },
});
const { useTimerSession } = await import('../hooks/useTimerSession.ts');
const settings = { initialDelay: 5, activeSeconds: 10, restSeconds: 3, rounds: 3, soundEnabled: true };
function setup(t, ensureAudioContext = async () => {}) {
  slots = []; cursor = 0; pendingEffects = []; interval = null; now = 0;
  const originalNow = Date.now;
  const originalWindow = globalThis.window;
  Date.now = () => now;
  globalThis.window = { setInterval: (tick) => { interval = tick; return 1; }, clearInterval: () => { interval = null; } };
  t.after(() => { Date.now = originalNow; globalThis.window = originalWindow; });
  const transitions = [], tones = [];
  const feedback = { ensureAudioContext, notifyTransition: (phase) => transitions.push(phase), playCountdownTone: (seconds) => tones.push(seconds) };
  function render() {
    cursor = 0; pendingEffects = [];
    const session = useTimerSession({ settings, feedback });
    pendingEffects.forEach((effect) => effect());
    return session;
  }
  return { render, transitions, tones };
}
test('start and resume do not wait for audio and handle rejection', async (t) => {
  let rejectAudio;
  const { render } = setup(t, () => new Promise((_resolve, reject) => { rejectAudio = reject; }));
  render().startSession();
  assert.equal(render().mode, 'running');
  rejectAudio(new Error('Audio denied'));
  render().pauseSession();
  assert.equal(render().mode, 'paused');
  render().resumeSession();
  assert.equal(render().mode, 'running');
  rejectAudio(new Error('Audio denied'));
  await new Promise((resolve) => setImmediate(resolve));
});

test('pause before delayed tick reconciles phases and resume preserves remaining time', async (t) => {
  const { render, transitions, tones } = setup(t);
  await render().startSession();
  let session = render();
  now = 20000; // Delay, first work and first rest elapsed; no interval fired.
  session.pauseSession();
  session = render();
  assert.equal(session.mode, 'paused');
  assert.equal(session.phase, 'active');
  assert.equal(session.round, 2);
  assert.equal(session.secondsLeft, 8);
  assert.deepEqual(transitions, ['active']);
  assert.deepEqual(tones, []);
  now = 100000;
  await session.resumeSession();
  session = render();
  assert.equal(session.secondsLeft, 8);
  now = 108000;
  interval();
  session = render();
  assert.equal(session.phase, 'rest');
  assert.equal(session.round, 2);
  assert.equal(session.secondsLeft, 3);
  assert.deepEqual(transitions, ['active', 'rest']);
  assert.deepEqual(tones, []);
});
test('pause after full elapsed session completes once and cannot resume it', async (t) => {
  const { render, transitions, tones } = setup(t);
  await render().startSession();
  let session = render();
  now = 41000;
  session.pauseSession();
  session = render();
  assert.equal(session.mode, 'complete');
  assert.equal(session.phase, 'complete');
  assert.equal(session.secondsLeft, 0);
  await session.resumeSession();
  session.pauseSession();
  session = render();
  assert.equal(session.mode, 'complete');
  assert.deepEqual(transitions, ['complete']);
  assert.deepEqual(tones, []);
});
test('pause at an exact phase boundary freezes the new phase', async (t) => {
  const { render, transitions } = setup(t);
  await render().startSession();
  let session = render();
  now = 5000;
  session.pauseSession();
  session = render();
  assert.equal(session.mode, 'paused');
  assert.equal(session.phase, 'active');
  assert.equal(session.secondsLeft, 10);
  assert.deepEqual(transitions, ['active']);
  session.resetSession();
  session = render();
  assert.equal(session.mode, 'setup');
  assert.equal(session.round, 1);
  assert.equal(session.secondsLeft, 5);
});
