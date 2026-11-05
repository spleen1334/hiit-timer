import { registerHooks } from 'node:module';

// Minimal lifecycle harness: effects run explicitly; state setters retain values.
export const state = [];
export const effects = [];
const refs = [];
let stateCursor = 0;
let refCursor = 0;
export function reset() { state.length = 0; effects.length = 0; refs.length = 0; stateCursor = 0; refCursor = 0; }
export function render(hook) { stateCursor = 0; refCursor = 0; effects.length = 0; return hook(); }
globalThis.__hookHarness = {
  useState(initial) {
    const index = stateCursor++;
    if (index >= state.length) state.push(typeof initial === 'function' ? initial() : initial);
    return [state[index], (value) => { state[index] = typeof value === 'function' ? value(state[index]) : value; }];
  },
  useRef: (current) => refs[refCursor++] ??= { current },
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
