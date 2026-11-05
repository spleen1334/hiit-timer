import type { Phase, TimerSettings } from './types';

/** Advance from the scheduled deadline, not the time a throttled tick arrived. */
export function catchUpTimer(phase: Phase, round: number, deadline: number, now: number, settings: TimerSettings) {
  let duration = phase === 'delay' ? settings.initialDelay : phase === 'active' ? settings.activeSeconds : settings.restSeconds;
  let transitioned = false;
  while (phase !== 'complete' && now >= deadline) {
    transitioned = true;
    if (phase === 'active' && round >= settings.rounds) {
      phase = 'complete';
      duration = 0;
      break;
    }
    if (phase === 'delay') phase = 'active';
    else if (phase === 'active') phase = 'rest';
    else { phase = 'active'; round += 1; }
    duration = phase === 'active' ? settings.activeSeconds : settings.restSeconds;
    deadline += duration * 1000;
  }
  return { phase, round, deadline, duration, transitioned, remaining: phase === 'complete' ? 0 : Math.max(0, deadline - now) };
}
