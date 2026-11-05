import { registerHooks } from 'node:module';

// Minimal lifecycle harness: effects run explicitly; state setters retain values.
export const state = [];
export const effects = [];
export function reset() { state.length = 0; effects.length = 0; }
globalThis.__hookHarness = {
  useState(initial) {
    const index = state.length;
    state.push(typeof initial === 'function' ? initial() : initial);
    return [state[index], (value) => { state[index] = typeof value === 'function' ? value(state[index]) : value; }];
  },
  useRef: (current) => ({ current }),
  useEffect: (effect) => { effects.push(effect); },
};
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react') return { url: 'mock:react', shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === 'mock:react') return { format: 'module', source: 'export const { useState, useRef, useEffect } = globalThis.__hookHarness;', shortCircuit: true };
    return next(url, context);
  },
});
