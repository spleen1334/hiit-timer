import { useEffect, useRef, useState } from 'react';
import { readLocalStorageItem, writeLocalStorageItem } from '../data/localStorage';
import type { PersistedStateSpec } from '../data/persistedState';

type PersistentStateOptions<T> = {
  parse: (stored: string) => T;
  serialize?: (value: T) => string;
};

const defaultSerialize = <T,>(value: T) => JSON.stringify(value);

export function usePersistentState<T>(
  key: string,
  getFallback: () => T,
  options: PersistentStateOptions<T>,
) {
  const { parse, serialize = defaultSerialize } = options;
  const initialError = useRef<Error | null>(null);
  const unreadFallback = useRef<{ key: string; value: T } | null>(null);
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = readLocalStorageItem(key);
      if (stored === null || stored === undefined) return getFallback();
      return parse(stored);
    } catch (error) {
      initialError.current = error instanceof Error ? error : new Error('Unable to read saved data.');
      const fallback = getFallback();
      unreadFallback.current = { key, value: fallback };
      return fallback;
    }
  });
  const [persistenceError, setPersistenceError] = useState<Error | null>(initialError.current);

  useEffect(() => {
    // Never overwrite unread data with defaults, including StrictMode effect replays.
    const unread = unreadFallback.current;
    if (unread && unread.key === key && Object.is(unread.value, value)) return;
    unreadFallback.current = null;
    try {
      writeLocalStorageItem(key, serialize(value));
    } catch (error) {
      setPersistenceError((previous) => previous ?? (error instanceof Error ? error : new Error('Unable to save data.')));
    }
  }, [key, serialize, value]);

  // Additive third tuple member: callers may render a non-blocking storage warning.
  return [value, setValue, persistenceError] as const;
}

export function usePersistedState<T>(spec: PersistedStateSpec<T>) {
  return usePersistentState(spec.key, spec.fallback, spec);
}
