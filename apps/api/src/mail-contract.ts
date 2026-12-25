/**
 * What the accounts need from the email module (apps/api/src/mail/, see docs/comptes.md).
 * Kept apart so the auth code and its tests don't depend on how emails are sent.
 */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export type MailContent = Omit<MailMessage, 'to'>;

export interface MailTemplates {
  verificationEmail(params: { username: string; url: string }): MailContent;
  /** Someone signs up with an address that already has an account, confirmed or not. */
  existingAccountEmail(params: { username: string; confirmed: boolean }): MailContent;
  resetPasswordEmail(params: { username: string; url: string }): MailContent;
  /** After a change or a reset, so that its owner knows if it was someone else. */
  passwordChangedEmail(params: { username: string }): MailContent;
  accountDeletedEmail(params: { username: string }): MailContent;
}
