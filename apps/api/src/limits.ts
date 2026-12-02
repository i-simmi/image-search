/**
 * In-memory limits for one API process. They reset on restart and are not shared between
 * instances, which is fine for one small deployment and is written up in the README.
 */

export type RateDecision = { allowed: true } | { allowed: false; retryAfterSeconds: number };

export interface RateLimiter {
  consume(key: string): RateDecision;
}

/** A fixed one-minute window per key: simple to read, and enough to stop a loop of requests. */
export function createRateLimiter(options: { limitPerMinute: number; now?: () => number }): RateLimiter {
  const windowMs = 60_000;
  const now = options.now ?? Date.now;
  const windows = new Map<string, { start: number; count: number }>();

  return {
    consume(key) {
      const time = now();
      if (windows.size > 10_000) {
        for (const [name, window] of windows) {
          if (time - window.start >= windowMs) windows.delete(name);
        }
      }
      const current = windows.get(key);
      if (!current || time - current.start >= windowMs) {
        windows.set(key, { start: time, count: 1 });
        return { allowed: true };
      }
      if (current.count >= options.limitPerMinute) {
        const retryAfterMs = windowMs - (time - current.start);
        return { allowed: false, retryAfterSeconds: Math.ceil(retryAfterMs / 1000) };
      }
      current.count += 1;
      return { allowed: true };
    },
  };
}

export interface SpendCap {
  record(costUsd: number): void;
  isExceeded(): boolean;
  spentToday(): number;
}

/** Running total of Claude spend for the current UTC day. Resets at UTC midnight. */
export function createSpendCap(options: { capUsd: number; now?: () => number }): SpendCap {
  const now = options.now ?? Date.now;
  let day = "";
  let total = 0;

  const rollOver = () => {
    const today = new Date(now()).toISOString().slice(0, 10);
    if (today !== day) {
      day = today;
      total = 0;
    }
  };

  return {
    record(costUsd) {
      rollOver();
      total += costUsd;
    },
    isExceeded() {
      rollOver();
      return total >= options.capUsd;
    },
    spentToday() {
      rollOver();
      return total;
    },
  };
}
