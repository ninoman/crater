// Runs a keyed task at most once per interval per key, the last call of a burst included.

export interface Throttle<K> {
  /** Runs `key` now if it hasn't run within the interval, else once when the interval ends. */
  schedule(key: K): void;
}

export function createThrottle<K>(
  intervalMs: number,
  run: (key: K) => Promise<void>,
  now: () => number = Date.now,
): Throttle<K> {
  const lastRun = new Map<K, number>();
  const pending = new Set<K>();
  const fire = (key: K) => {
    pending.delete(key);
    lastRun.set(key, now());
    run(key).catch((error: unknown) => console.warn('crater: throttled task failed', error));
  };
  return {
    schedule(key) {
      if (pending.has(key)) return;
      const wait = (lastRun.get(key) ?? -Infinity) + intervalMs - now();
      if (wait <= 0) return fire(key);
      pending.add(key);
      setTimeout(() => fire(key), wait);
    },
  };
}
