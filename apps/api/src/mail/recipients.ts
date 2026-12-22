import { LIMITS } from '../limits';
import type { Mailer } from '../mail-contract';

/**
 * Stops writing to an address that already got several e-mails within the hour. The limits per
 * visitor are not enough: from many IP addresses, anyone could flood a stranger's mailbox and use
 * up the daily quota. The links already received still work.
 */
export function limitRecipients(
  mailer: Mailer,
  onRefused: () => void,
  { max, windowMs }: { max: number; windowMs: number } = LIMITS.mailsPerRecipient,
  clock: () => number = Date.now,
): Mailer {
  const sent = new Map<string, number[]>();
  return {
    async send(message) {
      const now = clock();
      for (const [address, times] of sent) {
        const recent = times.filter((time) => now - time < windowMs);
        if (recent.length > 0) sent.set(address, recent);
        else sent.delete(address);
      }
      const address = message.to.toLowerCase();
      const times = sent.get(address) ?? [];
      if (times.length >= max) return onRefused();
      sent.set(address, [...times, now]);
      await mailer.send(message);
    },
  };
}
