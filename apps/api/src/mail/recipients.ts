import { createKeyedLimiter, LIMITS } from '../limits';
import type { Mailer } from '../mail-contract';

/**
 * Stops writing to an address that already got several e-mails within the hour. The limits per
 * visitor are not enough: from many IP addresses, anyone could flood a stranger's mailbox and use
 * up the daily quota. The links already received still work.
 */
export function limitRecipients(
  mailer: Mailer,
  onRefused: () => void,
  limit: { max: number; windowMs: number } = LIMITS.mailsPerRecipient,
  clock: () => number = Date.now,
): Mailer {
  const maySend = createKeyedLimiter(limit);
  return {
    async send(message) {
      if (!maySend(message.to.toLowerCase(), clock())) return onRefused();
      await mailer.send(message);
    },
  };
}
