import type { FastifyRequest } from 'fastify';

/**
 * The address of a request without its one-time tokens: the links of the e-mails carry them
 * (`/verify-email?token=…`, `/reset-password/<token>`), and logs are kept for 6 months.
 */
export function redactUrl(url: string): string {
  return url
    .replace(/(\/reset-password\/)[^/?#]+/i, '$1***')
    .replace(/([?&](?:token|cookie)=)[^&#]*/gi, '$1***');
}

/** What the logs keep of a request (privacy policy: address, date, page asked). */
export const requestForLog = (request: FastifyRequest) => ({
  method: request.method,
  url: redactUrl(request.url),
  host: request.host,
  remoteAddress: request.ip,
});
