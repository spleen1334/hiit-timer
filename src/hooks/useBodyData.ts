import { useEffect, useRef, useState } from 'react';
import type { BodyMetricEntry } from '../body/bodyMetrics';
import { loadBodyData, updateBodyData, validateBodyAge, type BodyDataSnapshot, type BodyProfile } from '../data/bodyData';

export function useBodyData() {
  const [snapshot, setSnapshot] = useState<BodyDataSnapshot>({ entries: [], height: '', age: '' });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setError(null);
    loadBodyData().then((data) => {
      if (cancelled) return;
      const next = data ?? { entries: [], height: '', age: '' };
      setSnapshot(next);
      setReady(true);
    }).catch((cause: unknown) => {
      if (!cancelled) setError(cause instanceof Error ? cause : new Error('Unable to load body data.'));
    });
    return () => { cancelled = true; };
  }, [loadAttempt]);

  const update = (fn: (current: BodyDataSnapshot) => BodyDataSnapshot) => {
    const task = queue.current.then(async () => {
      setSnapshot(await updateBodyData(fn));
    });
    queue.current = task.catch(() => undefined);
    return task;
  };

  const setProfile = (profile: BodyProfile) => {
    let age: string;

    try {
      age = validateBodyAge(profile.age);
    } catch (error) {
      return Promise.reject(error);
    }

    return update((s) => ({ ...s, height: profile.height, age }));
  };

  return {
    ...snapshot,
    ready,
    error,
    retry: () => setLoadAttempt((attempt) => attempt + 1),
    setEntries: (fn: (entries: BodyMetricEntry[]) => BodyMetricEntry[]) => update((s) => ({ ...s, entries: fn(s.entries) })),
    setHeight: (height: string) => update((s) => ({ ...s, height })),
    setProfile,
  };
}
