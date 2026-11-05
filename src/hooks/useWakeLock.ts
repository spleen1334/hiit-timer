import { useEffect } from 'react';
import { canRequestWakeLock } from '../timer/platform';
import type { SessionMode } from '../timer/types';

export function useWakeLock(mode: SessionMode) {
  useEffect(() => {
    if (mode !== 'running' || !canRequestWakeLock()) return;
    let cancelled = false;
    let pending = false;
    let lock: WakeLockSentinel | null = null;
    const syncWakeLock = async () => {
      if (cancelled || pending || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      pending = true;
      let releasedWhileHidden = false;
      try {
        const acquired = await navigator.wakeLock.request('screen');
        if (cancelled || document.visibilityState !== 'visible') {
          releasedWhileHidden = !cancelled;
          await acquired.release().catch(() => undefined);
        } else {
          lock = acquired;
          acquired.addEventListener('release', () => {
            if (lock === acquired) lock = null;
          }, { once: true });
        }
      } catch {
        // Wake locks are best-effort (battery policy and permissions can deny them).
      } finally {
        pending = false;
        // A visible event during release was skipped while pending. Reconcile
        // that successful-but-hidden acquisition only; never retry denials.
        if (releasedWhileHidden && !cancelled && document.visibilityState === 'visible') {
          void syncWakeLock();
        }
      }
    };

    void syncWakeLock();
    document.addEventListener('visibilitychange', syncWakeLock);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', syncWakeLock);
      if (lock) void lock.release().catch(() => undefined);
      lock = null;
    };
  }, [mode]);
}
