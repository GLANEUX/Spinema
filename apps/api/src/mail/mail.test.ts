import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { GenericContainer, Wait, type StartedTestContainer } from 'testcontainers';
import { createMailer, createTemplates, limitRecipients } from './index';
import { escapeHtml } from './templates';

const url = 'https://api.example.test/api/auth/verify-email?token=abc&callbackURL=spinema://x';
const baseEnv = {
  NODE_ENV: 'development' as const,
  SMTP_HOST: undefined,
  SMTP_PORT: 587,
  SMTP_USER: undefined,
  SMTP_PASSWORD: undefined,
  MAIL_FROM: 'Spinema <noreply@spinema.fr>',
  MAIL_REPLY_TO: undefined,
};

const templates = createTemplates('https://api.example.test');

describe('templates', () => {
  it('puts the striped wall image, served by the API, behind every e-mail', () => {
    const wall = 'https://api.example.test/mail/mur.png';
    for (const mail of [
      templates.verificationEmail({ username: 'Lou', url }),
      templates.resetPasswordEmail({ username: 'Lou', url }),
      templates.accountDeletedEmail({ username: 'Lou' }),
      templates.passwordChangedEmail({ username: 'Lou' }),
      templates.existingAccountEmail({ username: 'Lou', confirmed: true }),
    ]) {
      expect(mail.html).toContain(`background="${wall}"`);
      expect(mail.html).toContain(`url('${wall}')`);
    }
  });

  it('verification: French, link in text and html, 24 h validity', () => {
    const mail = templates.verificationEmail({ username: 'Lou', url });
    expect(mail.subject).toBe('Confirme ton adresse e-mail');
    expect(mail.text).toContain('Salut Lou,');
    expect(mail.text).toContain(url);
    expect(mail.text).toContain('24 heures');
    expect(mail.text).toContain("Si ce n'est pas toi, ignore ce message");
    expect(mail.html).toContain(escapeHtml(url));
    expect(mail.html).toContain('<html lang="fr">');
  });

  it('reset: link valid 1 h, used once', () => {
    const mail = templates.resetPasswordEmail({ username: 'Lou', url });
    expect(mail.subject).toBe('Choisis un nouveau mot de passe');
    expect(mail.text).toContain(url);
    expect(mail.text).toContain('1 heure');
    expect(mail.html).toContain(escapeHtml(url));
    expect(mail.html).toContain('Nouveau mot de passe');
  });

  it('existing account: the pseudo, how to sign in, and no link to click', () => {
    const confirmed = templates.existingAccountEmail({ username: 'Lou', confirmed: true });
    expect(confirmed.subject).toBe('Tu as déjà un compte Spinema');
    const waiting = templates.existingAccountEmail({ username: 'Lou', confirmed: false });
    for (const mail of [confirmed, waiting]) {
      expect(mail.text).toContain('ton pseudo est Lou.');
      expect(mail.text).toContain('Tu as oublié ton mot de passe ?');
      expect(mail.html).toContain('<strong>Lou</strong>');
      expect(mail.html).not.toContain('<a ');
    }
    expect(confirmed.text).toContain('rien ne change sur ton compte');
    expect(waiting.text).toContain('tu recevras un nouveau lien');
    expect(waiting.text).toContain('effacé au bout d’une semaine');
  });

  it('password changed: what to do when it was someone else, and no link to click', () => {
    const mail = templates.passwordChangedEmail({ username: 'Lou' });
    expect(mail.subject).toBe('Ton mot de passe a changé');
    for (const text of [mail.text, mail.html]) expect(text).toContain('Ce n’est pas toi ?');
    expect(mail.html).not.toContain('<a ');
  });

  it('deletion: no link, mentions the 14-day backups', () => {
    const mail = templates.accountDeletedEmail({ username: 'Lou' });
    expect(mail.subject).toBe('Ton compte Spinema est supprimé');
    expect(mail.text).toContain('14 jours');
    expect(mail.html).not.toContain('<a ');
  });

  it('every html e-mail says why it was received, with a preview line', () => {
    for (const mail of [
      templates.verificationEmail({ username: 'Lou', url }),
      templates.resetPasswordEmail({ username: 'Lou', url }),
      templates.accountDeletedEmail({ username: 'Lou' }),
      templates.passwordChangedEmail({ username: 'Lou' }),
      templates.existingAccountEmail({ username: 'Lou', confirmed: true }),
    ]) {
      expect(mail.html).toContain('Tu reçois cet e-mail parce que tu ');
      expect(mail.html).toContain('display:none');
      expect(mail.html).toContain(`<title>${mail.subject}</title>`);
    }
  });

  it('escapes the username in the html', () => {
    const evil = '<script>alert("x")</script>';
    for (const mail of [
      templates.verificationEmail({ username: evil, url }),
      templates.resetPasswordEmail({ username: evil, url }),
      templates.accountDeletedEmail({ username: evil }),
      templates.passwordChangedEmail({ username: evil }),
      templates.existingAccountEmail({ username: evil, confirmed: false }),
    ]) {
      expect(mail.html).not.toContain('<script>');
      expect(mail.html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    }
    expect(escapeHtml(`a&b'c`)).toBe('a&amp;b&#39;c');
  });
});

describe('log transport (no SMTP)', () => {
  const mail = { to: 'lou@example.test', ...templates.verificationEmail({ username: 'Lou', url }) };

  it('writes the whole email in development, so the link can be clicked', async () => {
    const log = { info: vi.fn() };
    await createMailer(baseEnv, log).send(mail);
    expect(log.info).toHaveBeenCalledOnce();
    expect(JSON.stringify(log.info.mock.calls[0])).toContain('token=abc');
  });

  it('never writes the body (one-time links) nor the address in production', async () => {
    const log = { info: vi.fn() };
    await createMailer({ ...baseEnv, NODE_ENV: 'production' }, log).send(mail);
    const logged = JSON.stringify(log.info.mock.calls[0]);
    expect(logged).not.toContain('lou@example.test');
    expect(logged).toContain('Confirme ton adresse e-mail');
    expect(logged).not.toContain('token=abc');
  });
});

describe('SMTP transport (Mailpit)', () => {
  let mailpit: StartedTestContainer;
  let api: string;

  beforeAll(async () => {
    mailpit = await new GenericContainer(
      'axllent/mailpit:v1.34.0@sha256:23a2ef85bc50853ab3093645d1d64679afd8887e89da5e48a88940c172591a4e',
    )
      .withExposedPorts(1025, 8025)
      // Accept any login without TLS, to exercise the authenticated path like Brevo.
      .withEnvironment({ MP_SMTP_AUTH_ACCEPT_ANY: '1', MP_SMTP_AUTH_ALLOW_INSECURE: '1' })
      .withWaitStrategy(Wait.forHttp('/livez', 8025))
      .start();
    api = `http://${mailpit.getHost()}:${mailpit.getMappedPort(8025)}/api/v1`;
  }, 120_000);

  afterAll(async () => {
    await mailpit?.stop();
  });

  it('delivers the email with the sender, text and html', async () => {
    const mailer = createMailer(
      {
        ...baseEnv,
        SMTP_HOST: mailpit.getHost(),
        SMTP_PORT: mailpit.getMappedPort(1025),
        SMTP_USER: 'spinema',
        SMTP_PASSWORD: 'secret',
        MAIL_REPLY_TO: 'contact@spinema.fr',
      },
      { info: vi.fn() },
    );
    await mailer.send({
      to: 'lou@example.test',
      ...templates.resetPasswordEmail({ username: 'Lou', url }),
    });
    const list = (await (await fetch(`${api}/messages`)).json()) as {
      messages: { ID: string; Subject: string; From: { Address: string; Name: string } }[];
    };
    expect(list.messages).toHaveLength(1);
    const [message] = list.messages;
    expect(message?.Subject).toBe('Choisis un nouveau mot de passe');
    expect(message?.From).toMatchObject({ Name: 'Spinema', Address: 'noreply@spinema.fr' });
    const full = (await (await fetch(`${api}/message/${message?.ID}`)).json()) as {
      Text: string;
      HTML: string;
      ReplyTo: { Address: string }[];
    };
    expect(full.ReplyTo).toMatchObject([{ Address: 'contact@spinema.fr' }]);
    expect(full.Text).toContain(url);
    expect(full.HTML).toContain('Nouveau mot de passe');
  }, 30_000);
});

describe('limitRecipients', () => {
  it('stops after a few e-mails to the same address, then starts again an hour later', async () => {
    const sent: string[] = [];
    let refused = 0;
    let now = 0;
    const mailer = limitRecipients(
      { send: async ({ to }) => void sent.push(to) },
      () => (refused += 1),
      { max: 2, windowMs: 1000 },
      () => now,
    );
    const write = (to: string) => mailer.send({ to, subject: '', text: '', html: '' });
    await write('cible@example.test');
    await write('Cible@Example.test');
    await write('cible@example.test');
    await write('autre@example.test');
    expect(sent).toEqual(['cible@example.test', 'Cible@Example.test', 'autre@example.test']);
    expect(refused).toBe(1);
    now = 1000;
    await write('cible@example.test');
    expect(sent).toHaveLength(4);
  });
});
