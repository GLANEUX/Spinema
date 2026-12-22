import type { Database } from '@spinema/db';
import { lt, schema } from '@spinema/db';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Deletes what no longer serves: expired sessions (with their IP address and device), expired
 * one-time links, and rate-limit counters (one IP address each) unused for a day. Better Auth only
 * removes them when someone uses them again.
 */
export async function purgeExpired(db: Database['db'], now = new Date()) {
  await db.delete(schema.session).where(lt(schema.session.expiresAt, now));
  await db.delete(schema.verification).where(lt(schema.verification.expiresAt, now));
  await db.delete(schema.rateLimit).where(lt(schema.rateLimit.lastRequest, now.getTime() - DAY_MS));
}

/** Purges now, then every day. Returns the function that stops it. */
export function schedulePurge(db: Database['db'], onError: (error: unknown) => void) {
  const run = () => void purgeExpired(db).catch(onError);
  run();
  const timer = setInterval(run, DAY_MS);
  timer.unref();
  return () => clearInterval(timer);
}
