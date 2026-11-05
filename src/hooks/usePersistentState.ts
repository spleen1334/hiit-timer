import { useEffect, useRef, useState } from 'react';
import { readLocalStorageItem, writeLocalStorageItem } from '../data/localStorage';
import type { PersistedStateSpec } from '../data/persistedState';

type PersistentStateOptions<T> = {
  parse: (stored: string) => T;
  serialize?: (value: T) => string;
  recover?: (value: T, error: unknown) => T | undefined;
  skipInitialPersist?: boolean;
};

const defaultSerialize = <T,>(value: T) => JSON.stringify(value);

export function usePersistentState<T>(
  key: string,
  getFallback: () => T,
  options: PersistentStateOptions<T>,
) {
  const { parse, serialize = defaultSerialize } = options;
  const isInitialPersist = useRef(true);
  const initialError = useRef<Error | null>(null);
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = readLocalStorageItem(key);
      if (stored === null || stored === undefined) return getFallback();
      return parse(stored);
    } catch (error) {
      initialError.current = error instanceof Error ? error : new Error('Unable to read saved data.');
      return getFallback();
    }
  });
  const [persistenceError, setPersistenceError] = useState<Error | null>(initialError.current);

  useEffect(() => {
    if (options.skipInitialPersist && isInitialPersist.current) {
      isInitialPersist.current = false;
      return;
    }

    isInitialPersist.current = false;

    try {
      writeLocalStorageItem(key, serialize(value));
    } catch (error) {
      setPersistenceError((previous) => previous ?? (error instanceof Error ? error : new Error('Unable to save data.')));
      if (!options.recover) {
        return;
      }

      let candidate = value;
      let recoveryError = error;

      while (true) {
        const recoveredValue = options.recover(candidate, recoveryError);

        if (recoveredValue === undefined || serialize(recoveredValue) === serialize(candidate)) {
          return;
        }

        try {
          writeLocalStorageItem(key, serialize(recoveredValue));
          setValue(recoveredValue);
          return;
        } catch (nextError) {
          candidate = recoveredValue;
          recoveryError = nextError;
        }
      }
    }
  }, [key, options, serialize, value]);

  // Additive third tuple member: callers may render a non-blocking storage warning.
  return [value, setValue, persistenceError] as const;
}

export function usePersistedState<T>(spec: PersistedStateSpec<T>) {
  return usePersistentState(spec.key, spec.fallback, spec);
}
