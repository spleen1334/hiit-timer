import { useCallback, useEffect, useRef, useState } from 'react';
import { catchUpTimer } from '../timer/catchUp';
import { TICK_MS } from '../timer/constants';
import { getPhaseProgress, getRoundProgress } from '../timer/math';
import type { Phase, SessionMode, TimerSettings } from '../timer/types';

type TimerFeedback = {
  ensureAudioContext: () => Promise<void>;
  notifyTransition: (nextPhase: Phase) => void;
  playCountdownTone: (secondsLeft: number) => void;
};

type UseTimerSessionOptions = {
  settings: TimerSettings;
  feedback: TimerFeedback;
};

export function useTimerSession({ settings, feedback }: UseTimerSessionOptions) {
  const [mode, setMode] = useState<SessionMode>('setup');
  const [phase, setPhase] = useState<Phase>('delay');
  const [round, setRound] = useState(1);
  const [phaseDuration, setPhaseDuration] = useState(settings.initialDelay);
  const [remainingMs, setRemainingMs] = useState(settings.initialDelay * 1000);

  const settingsRef = useRef(settings);
  const phaseRef = useRef<Phase>('delay');
  const roundRef = useRef(1);
  const deadlineRef = useRef<number | null>(null);
  const remainingMsRef = useRef(settings.initialDelay * 1000);
  const wholeSecondsRef = useRef<number | null>(null);
  const feedbackRef = useRef(feedback);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    feedbackRef.current = feedback;
  }, [feedback]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    roundRef.current = round;
  }, [round]);

  useEffect(() => {
    remainingMsRef.current = remainingMs;
  }, [remainingMs]);

  const applyPhaseState = useCallback((nextPhase: Phase, nextRound: number, durationSeconds: number) => {
    phaseRef.current = nextPhase;
    roundRef.current = nextRound;
    remainingMsRef.current = durationSeconds * 1000;
    deadlineRef.current = Date.now() + durationSeconds * 1000;
    wholeSecondsRef.current = durationSeconds;

    setPhase(nextPhase);
    setRound(nextRound);
    setPhaseDuration(durationSeconds);
    setRemainingMs(durationSeconds * 1000);
  }, []);

  const finishSession = useCallback(() => {
    deadlineRef.current = null;
    phaseRef.current = 'complete';
    remainingMsRef.current = 0;
    wholeSecondsRef.current = 0;
    setMode('complete');
    setPhase('complete');
    setRemainingMs(0);
    setPhaseDuration(0);
    feedbackRef.current.notifyTransition('complete');
  }, []);

  const reconcileElapsed = useCallback(() => {
    if (deadlineRef.current === null) return null;
    const result = catchUpTimer(phaseRef.current, roundRef.current, deadlineRef.current, Date.now(), settingsRef.current);
    if (result.phase === 'complete') {
      finishSession();
      return result;
    }
    if (result.transitioned) {
      phaseRef.current = result.phase;
      roundRef.current = result.round;
      deadlineRef.current = result.deadline;
      setPhase(result.phase);
      setRound(result.round);
      setPhaseDuration(result.duration);
      feedbackRef.current.notifyTransition(result.phase);
    }
    remainingMsRef.current = result.remaining;
    setRemainingMs(result.remaining);
    return result;
  }, [finishSession]);

  useEffect(() => {
    if (mode !== 'running') {
      return;
    }

    const tick = () => {
      const result = reconcileElapsed();
      if (!result || result.phase === 'complete') return;

      const nextWholeSeconds = Math.ceil(result.remaining / 1000);
      const lastWholeSeconds = wholeSecondsRef.current;

      if (
        !result.transitioned &&
        lastWholeSeconds !== nextWholeSeconds &&
        nextWholeSeconds > 0 &&
        nextWholeSeconds <= 3 &&
        phaseRef.current !== 'complete'
      ) {
        feedbackRef.current.playCountdownTone(nextWholeSeconds);
      }

      wholeSecondsRef.current = nextWholeSeconds;

    };

    tick();
    const interval = window.setInterval(tick, TICK_MS);

    return () => {
      window.clearInterval(interval);
    };
  }, [reconcileElapsed, mode]);

  const startSession = useCallback(() => {
    void feedbackRef.current.ensureAudioContext().catch(() => undefined);

    const currentSettings = settingsRef.current;
    const nextPhase = currentSettings.initialDelay > 0 ? 'delay' : 'active';
    const durationSeconds = nextPhase === 'delay' ? currentSettings.initialDelay : currentSettings.activeSeconds;

    setMode('running');
    applyPhaseState(nextPhase, 1, durationSeconds);

    if (nextPhase === 'active') {
      feedbackRef.current.notifyTransition('active');
    }
  }, [applyPhaseState]);

  const pauseSession = useCallback(() => {
    if (mode !== 'running' || deadlineRef.current === null) {
      return;
    }

    // A pause event can arrive before a throttled interval: reconcile first.
    const result = reconcileElapsed();
    if (!result || result.phase === 'complete') return;
    deadlineRef.current = null;
    wholeSecondsRef.current = Math.ceil(result.remaining / 1000);
    setMode('paused');
  }, [mode, reconcileElapsed]);

  const resumeSession = useCallback(() => {
    if (mode !== 'paused') return;
    void feedbackRef.current.ensureAudioContext().catch(() => undefined);
    deadlineRef.current = Date.now() + remainingMsRef.current;
    wholeSecondsRef.current = Math.ceil(remainingMsRef.current / 1000);
    setMode('running');
  }, [mode]);

  const resetSession = useCallback(() => {
    const currentSettings = settingsRef.current;
    const nextPhase = currentSettings.initialDelay > 0 ? 'delay' : 'active';
    const nextDuration = nextPhase === 'delay' ? currentSettings.initialDelay : currentSettings.activeSeconds;

    deadlineRef.current = null;
    phaseRef.current = nextPhase;
    roundRef.current = 1;
    remainingMsRef.current = nextDuration * 1000;
    wholeSecondsRef.current = null;
    setMode('setup');
    setPhase(nextPhase);
    setPhaseDuration(nextDuration);
    setRemainingMs(nextDuration * 1000);
    setRound(1);
  }, []);

  const secondsLeft = Math.max(0, Math.ceil(remainingMs / 1000));
  const phaseProgress = getPhaseProgress(remainingMs, phaseDuration);
  const roundProgress = getRoundProgress({
    mode,
    phase,
    phaseProgress,
    round,
    rounds: settings.rounds,
  });
  const isWarning = mode === 'running' && phase !== 'complete' && secondsLeft <= 3 && secondsLeft > 0;

  return {
    mode,
    phase,
    round,
    secondsLeft,
    phaseProgress,
    roundProgress,
    isWarning,
    startSession,
    pauseSession,
    resumeSession,
    resetSession,
  };
}
