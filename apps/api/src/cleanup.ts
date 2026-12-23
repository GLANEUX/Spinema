import type { Database } from '@spinema/db';
import { and, eq, lt, notExists, schema } from '@spinema/db';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Said in the e-mails and in the privacy policy ("une semaine"). */
export const UNCONFIRMED_DAYS = 7;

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

/**
 * Deletes the accounts whose address was not confirmed within a week, with everything they hold:
 * they may carry the address of someone who never asked for anything, and they keep a pseudo busy.
 * An account with an open session is in use, so it stays (opened before confirming was required).
 */
export async function purgeUnconfirmed(db: Database['db'], now = new Date()) {
  const { session, user } = schema;
  await db
    .delete(user)
    .where(
      and(
        eq(user.emailVerified, false),
        lt(user.createdAt, new Date(now.getTime() - UNCONFIRMED_DAYS * DAY_MS)),
        notExists(db.select().from(session).where(eq(session.userId, user.id))),
      ),
    );
}

/**
 * Purges now, then every day. Returns the function that stops it. Unconfirmed accounts only go when
 * confirming is required: otherwise nobody confirms, and those accounts are the ones in use.
 */
export function schedulePurge(
  db: Database['db'],
  { confirmationRequired }: { confirmationRequired: boolean },
  onError: (error: unknown) => void,
) {
  const purge = async () => {
    await purgeExpired(db);
    if (confirmationRequired) await purgeUnconfirmed(db);
  };
  const run = () => void purge().catch(onError);
  run();
  const timer = setInterval(run, DAY_MS);
  timer.unref();
  return () => clearInterval(timer);
}
