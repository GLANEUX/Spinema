/** Security limits of the API (PLAN.md §8 Sécurité). */
export const LIMITS = {
  /** Largest accepted request body, in bytes. */
  bodyBytes: 64 * 1024,
  /** Requests per address and per minute, on every route except /health. */
  requestsPerMinute: 120,
  /** Largest accepted Socket.IO message, in bytes. */
  socketMessageBytes: 64 * 1024,
  /** Socket.IO messages per connection: at most `max` per `windowMs`. */
  socketMessages: { max: 30, windowMs: 10_000 },
  /** E-mails to one address: at most `max` per `windowMs`, whoever asks for them. */
  mailsPerRecipient: { max: 5, windowMs: 60 * 60 * 1000 },
  /**
   * Passwords typed to confirm something on one account (a new password, its deletion): at most
   * `max` per `windowMs`, from any address. A stolen session cannot be used to guess it.
   */
  passwordChecks: { max: 5, windowMs: 15 * 60 * 1000 },
} as const;

/**
 * Counts the messages of one connection over a sliding window.
 * Returns false once the connection sends more than `max` messages in `windowMs`.
 */
export function createMessageLimiter({ max, windowMs }: { max: number; windowMs: number }) {
  const times: number[] = [];
  return (now: number): boolean => {
    while (times.length > 0 && now - (times[0] as number) >= windowMs) times.shift();
    if (times.length >= max) return false;
    times.push(now);
    return true;
  };
}

/** The same count, kept apart for each address or account, and forgotten once its window is over. */
export function createKeyedLimiter({ max, windowMs }: { max: number; windowMs: number }) {
  const seen = new Map<string, number[]>();
  return (key: string, now: number): boolean => {
    for (const [other, times] of seen) {
      const recent = times.filter((time) => now - time < windowMs);
      if (recent.length > 0) seen.set(other, recent);
      else seen.delete(other);
    }
    const times = seen.get(key) ?? [];
    if (times.length >= max) return false;
    seen.set(key, [...times, now]);
    return true;
  };
}
