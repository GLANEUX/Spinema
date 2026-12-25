import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { io as connect } from 'socket.io-client';
import { createDb, eq, schema, type Database } from '@spinema/db';
import { APP_SCHEMES, CLOSED_PATHS, createAuth } from './auth';
import { purgeExpired, purgeUnconfirmed, schedulePurge, UNCONFIRMED_DAYS } from './cleanup';
import type { Mailer, MailMessage, MailTemplates } from './mail-contract';
import { buildServer, type ServerDeps } from './server';

// Accounts against a real PostgreSQL in Docker (same image as docker-compose.yml).
let container: StartedPostgreSqlContainer;
let database: Database;
const mails: MailMessage[] = [];

const templates: MailTemplates = {
  verificationEmail: ({ username, url }) => ({
    subject: 'verify',
    text: `${username} ${url}`,
    html: url,
  }),
  existingAccountEmail: ({ username, confirmed }) => ({
    subject: 'existing',
    text: `${username} ${confirmed}`,
    html: '',
  }),
  resetPasswordEmail: ({ username, url }) => ({
    subject: 'reset',
    text: `${username} ${url}`,
    html: url,
  }),
  passwordChangedEmail: ({ username }) => ({ subject: 'changed', text: username, html: '' }),
  accountDeletedEmail: ({ username }) => ({ subject: 'deleted', text: username, html: username }),
};

const env = {
  CORS_ORIGINS: ['http://localhost:8080'],
  LOG_LEVEL: 'info',
  NODE_ENV: 'test',
  TRUST_PROXY: 0,
  BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-0',
  BETTER_AUTH_URL: 'http://localhost:3000',
  REQUIRE_EMAIL_VERIFICATION: true,
  PWNED_PASSWORD_CHECK: false,
} as const;

async function server(
  options: { rateLimit?: boolean; requireVerification?: boolean; mailer?: Mailer } = {},
) {
  const authEnv = { ...env, CORS_ORIGINS: [...env.CORS_ORIGINS] };
  const auth = createAuth({
    db: database.db,
    env: { ...authEnv, REQUIRE_EMAIL_VERIFICATION: options.requireVerification ?? true },
    mailer: options.mailer ?? { send: async (message) => void mails.push(message) },
    templates,
    rateLimit: options.rateLimit ?? false,
  });
  const { app } = await buildServer({
    env: authEnv as ServerDeps['env'],
    pingDb: async () => true,
    accounts: { auth, db: database.db },
  });
  return app;
}

type App = Awaited<ReturnType<typeof server>>;
let app: App;
let counter = 0;

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:17-alpine').start();
  database = createDb(container.getConnectionUri());
  await database.migrate();
}, 120_000);

// A server per test: each one starts with its own count of requests (120 a minute per address).
beforeEach(async () => {
  app = await server();
});

afterEach(async () => {
  await app.close();
});

afterAll(async () => {
  await database?.close();
  await container?.stop();
});

const PASSWORD = 'un mot de passe assez long';

function fresh(overrides: Record<string, unknown> = {}) {
  counter += 1;
  return {
    email: `lou${counter}@example.test`,
    password: PASSWORD,
    name: `Lou${counter}`,
    username: `Lou${counter}`,
    birthDate: '2000-05-12',
    ...overrides,
  };
}

/** Like the app: a request with a session says which variant it comes from. */
const post = (target: App, url: string, payload: unknown, cookie?: string, origin = 'spinema://') =>
  target.inject({
    method: 'POST',
    url,
    payload: payload as Record<string, unknown>,
    headers: cookie ? { cookie, 'expo-origin': origin } : {},
  });

/** The session cookie set by a response, as a `Cookie` header value. */
function cookieOf(res: { headers: Record<string, unknown> }): string {
  const raw = res.headers['set-cookie'];
  const list = Array.isArray(raw) ? raw : raw ? [String(raw)] : [];
  return list.map((c) => String(c).split(';')[0]).join('; ');
}

function lastMailTo(email: string) {
  const mail = [...mails].reverse().find((m) => m.to === email);
  if (!mail) throw new Error(`no mail for ${email}`);
  return mail;
}

/** Path + query of the link inside the last mail sent to `email`. */
function linkIn(email: string) {
  const url = new URL(lastMailTo(email).html);
  return `${url.pathname}${url.search}`;
}

/** Signs up, verifies the email and signs in: returns the session cookie. */
async function signedUpUser(overrides: Record<string, unknown> = {}) {
  const user = fresh(overrides);
  expect((await post(app, '/api/auth/sign-up/email', user)).statusCode).toBe(200);
  await app.inject({ method: 'GET', url: linkIn(user.email) });
  const res = await post(app, '/api/auth/sign-in/email', { email: user.email, password: PASSWORD });
  expect(res.statusCode).toBe(200);
  return { ...user, cookie: cookieOf(res) };
}

describe('sign-up', () => {
  it('creates the account and its personal space, and sends the verification email', async () => {
    const user = fresh();
    const res = await post(app, '/api/auth/sign-up/email', user);
    expect(res.statusCode).toBe(200);
    const [row] = await database.db
      .select()
      .from(schema.user)
      .where(eq(schema.user.email, user.email));
    expect(row).toMatchObject({
      username: user.username.toLowerCase(),
      displayUsername: user.username,
    });
    const spaces = await database.db
      .select()
      .from(schema.space)
      .where(eq(schema.space.ownerId, row!.id));
    expect(spaces).toEqual([expect.objectContaining({ kind: 'personal' })]);
    expect(lastMailTo(user.email).subject).toBe('verify');
  });

  it('refuses people under 15', async () => {
    const res = await post(app, '/api/auth/sign-up/email', fresh({ birthDate: '2020-01-01' }));
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ code: 'AGE_TOO_YOUNG' });
  });

  it('refuses an invalid birth date', async () => {
    const res = await post(app, '/api/auth/sign-up/email', fresh({ birthDate: '2001-02-30' }));
    expect(res.json()).toMatchObject({ code: 'INVALID_BIRTH_DATE' });
  });

  it('requires a valid pseudo', async () => {
    const missing = await post(app, '/api/auth/sign-up/email', fresh({ username: undefined }));
    expect(missing.json()).toMatchObject({ code: 'USERNAME_REQUIRED' });
    const bad = await post(app, '/api/auth/sign-up/email', fresh({ username: 'Lou Lou' }));
    expect(bad.statusCode).toBe(400);
    expect(bad.json().code).toMatch(/USERNAME/);
  });

  it('refuses a pseudo already taken, whatever the case', async () => {
    const first = fresh();
    await post(app, '/api/auth/sign-up/email', first);
    const res = await post(
      app,
      '/api/auth/sign-up/email',
      fresh({ username: first.username.toUpperCase() }),
    );
    expect(res.json()).toMatchObject({ code: 'USERNAME_IS_ALREADY_TAKEN' });
  });

  it('refuses passwords under 12 characters', async () => {
    const res = await post(app, '/api/auth/sign-up/email', fresh({ password: 'court' }));
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ code: 'PASSWORD_TOO_SHORT' });
  });
});

describe('sign-up with an address that already has an account', () => {
  const again = (email: string) => fresh({ email, password: 'un tout autre mot de passe' });

  it('answers like a new sign-up, and tells only the owner of the mailbox', async () => {
    const known = await signedUpUser();
    const attempt = again(known.email.toUpperCase());
    const res = await post(app, '/api/auth/sign-up/email', attempt);
    const unknown = await post(app, '/api/auth/sign-up/email', fresh());
    expect(res.statusCode).toBe(unknown.statusCode);
    expect(Object.keys(res.json()).sort()).toEqual(Object.keys(unknown.json()).sort());
    expect(Object.keys(res.json().user).sort()).toEqual(Object.keys(unknown.json().user).sort());
    expect(res.body).not.toContain(known.username);
    expect(lastMailTo(known.email)).toMatchObject({
      subject: 'existing',
      text: `${known.username} true`,
    });
  });

  it('changes nothing on the account: the first password still works, not the new one', async () => {
    const known = await signedUpUser();
    const attempt = again(known.email);
    await post(app, '/api/auth/sign-up/email', attempt);
    const signIn = (password: string) =>
      post(app, '/api/auth/sign-in/email', { email: known.email, password });
    expect((await signIn(PASSWORD)).statusCode).toBe(200);
    expect((await signIn(attempt.password)).statusCode).toBe(401);
  });

  it('sends no link that would confirm an account opened by someone else', async () => {
    const first = fresh();
    await post(app, '/api/auth/sign-up/email', first);
    await post(app, '/api/auth/sign-up/email', again(first.email));
    expect(lastMailTo(first.email)).toMatchObject({
      subject: 'existing',
      text: `${first.username} false`,
    });
    // The way out said in the e-mail: signing in sends a new link.
    await post(app, '/api/auth/sign-in/email', { email: first.email, password: PASSWORD });
    expect(lastMailTo(first.email).subject).toBe('verify');
  });
});

describe('sign-in', () => {
  it('needs a verified email, then works with the link of the email', async () => {
    const user = fresh();
    await post(app, '/api/auth/sign-up/email', user);
    const before = await post(app, '/api/auth/sign-in/email', {
      email: user.email,
      password: PASSWORD,
    });
    expect(before.statusCode).toBe(403);
    expect(before.json()).toMatchObject({ code: 'EMAIL_NOT_VERIFIED' });
    const verified = await app.inject({ method: 'GET', url: linkIn(user.email) });
    expect(verified.statusCode).toBeLessThan(400);
    const after = await post(app, '/api/auth/sign-in/email', {
      email: user.email,
      password: PASSWORD,
    });
    expect(after.statusCode).toBe(200);
  });

  it('signs in with the pseudo too', async () => {
    const user = await signedUpUser();
    const res = await post(app, '/api/auth/sign-in/username', {
      username: user.username,
      password: PASSWORD,
    });
    expect(res.statusCode).toBe(200);
  });

  it('gives the same answer for an unknown email and a wrong password', async () => {
    const user = await signedUpUser();
    const wrong = await post(app, '/api/auth/sign-in/email', {
      email: user.email,
      password: 'pas le bon mot de passe',
    });
    const unknown = await post(app, '/api/auth/sign-in/email', {
      email: 'personne@example.test',
      password: PASSWORD,
    });
    expect(wrong.statusCode).toBe(unknown.statusCode);
    expect(wrong.json()).toEqual(unknown.json());
  });

  it('works without verification when it is not required', async () => {
    const open = await server({ requireVerification: false });
    const user = fresh();
    await post(open, '/api/auth/sign-up/email', user);
    const res = await post(open, '/api/auth/sign-in/email', {
      email: user.email,
      password: PASSWORD,
    });
    expect(res.statusCode).toBe(200);
    await open.close();
  });

  it('limits sign-in attempts per address', async () => {
    const limited = await server({ rateLimit: true });
    const codes: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      const res = await post(limited, '/api/auth/sign-in/email', {
        email: 'x@example.test',
        password: PASSWORD,
      });
      codes.push(res.statusCode);
    }
    expect(codes.slice(0, 5).every((code) => code !== 429)).toBe(true);
    expect(codes[5]).toBe(429);
    await limited.close();
  });
});

describe('password reset', () => {
  it('sends a single-use link that changes the password', async () => {
    const user = await signedUpUser();
    const asked = await post(app, '/api/auth/request-password-reset', {
      email: user.email,
      redirectTo: 'spinema://reinitialiser',
    });
    expect(asked.statusCode).toBe(200);
    const link = await app.inject({ method: 'GET', url: linkIn(user.email) });
    const token = new URL(String(link.headers.location)).searchParams.get('token');
    expect(token).toBeTruthy();
    const newPassword = 'un tout nouveau mot de passe';
    expect((await post(app, '/api/auth/reset-password', { newPassword, token })).statusCode).toBe(
      200,
    );
    expect((await post(app, '/api/auth/reset-password', { newPassword, token })).statusCode).toBe(
      400,
    );
    const res = await post(app, '/api/auth/sign-in/email', {
      email: user.email,
      password: newPassword,
    });
    expect(res.statusCode).toBe(200);
    expect(lastMailTo(user.email).subject).toBe('changed');
  });

  it('links back to every variant of the app, and to nothing else', async () => {
    const ask = (redirectTo: string) =>
      post(app, '/api/auth/request-password-reset', { email: 'inconnu@example.test', redirectTo });
    for (const scheme of APP_SCHEMES)
      expect((await ask(`${scheme}reinitialiser`)).statusCode).toBe(200);
    expect((await ask('autre-app://reinitialiser')).statusCode).toBe(403);
  });

  it('answers the same for an unknown email', async () => {
    const res = await post(app, '/api/auth/request-password-reset', {
      email: 'inconnu@example.test',
      redirectTo: 'spinema://reinitialiser',
    });
    expect(res.statusCode).toBe(200);
  });
});

describe('/me', () => {
  it('needs a session', async () => {
    const res = await app.inject({ method: 'GET', url: '/me' });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('gives the profile with the age, never the birth date', async () => {
    const user = await signedUpUser({ birthDate: '2001-01-01' });
    const res = await app.inject({ method: 'GET', url: '/me', headers: { cookie: user.cookie } });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toMatchObject({ email: user.email, displayUsername: user.username });
    expect(body.age).toBeGreaterThanOrEqual(25);
    expect(body.personalSpaceId).toEqual(expect.any(String));
    expect(body).not.toHaveProperty('birthDate');
  });
});

describe('blocks', () => {
  it('blocks by exact pseudo, idempotently, and unblocks', async () => {
    const lou = await signedUpUser();
    const lea = await signedUpUser();
    const headers = { cookie: lou.cookie };
    expect((await post(app, '/me/blocks', { username: lea.username }, lou.cookie)).statusCode).toBe(
      204,
    );
    expect((await post(app, '/me/blocks', { username: lea.username }, lou.cookie)).statusCode).toBe(
      204,
    );
    const list = await app.inject({ method: 'GET', url: '/me/blocks', headers });
    expect(list.json()).toEqual({ blocks: [lea.username] });
    const removed = await app.inject({
      method: 'DELETE',
      url: `/me/blocks/${lea.username}`,
      headers,
    });
    expect(removed.statusCode).toBe(204);
    expect((await app.inject({ method: 'GET', url: '/me/blocks', headers })).json()).toEqual({
      blocks: [],
    });
  });

  it('refuses unknown pseudos, invalid ones and yourself', async () => {
    const lou = await signedUpUser();
    expect(
      (await post(app, '/me/blocks', { username: 'personne_ici' }, lou.cookie)).json(),
    ).toMatchObject({
      code: 'USER_NOT_FOUND',
    });
    expect((await post(app, '/me/blocks', { username: 'a b' }, lou.cookie)).json()).toMatchObject({
      code: 'INVALID_USERNAME',
    });
    expect(
      (await post(app, '/me/blocks', { username: lou.username }, lou.cookie)).json(),
    ).toMatchObject({
      code: 'CANNOT_BLOCK_SELF',
    });
    const bad = await app.inject({
      method: 'DELETE',
      url: '/me/blocks/a%20b',
      headers: { cookie: lou.cookie },
    });
    expect(bad.statusCode).toBe(400);
    const unknown = await app.inject({
      method: 'DELETE',
      url: '/me/blocks/personne_ici',
      headers: { cookie: lou.cookie },
    });
    expect(unknown.statusCode).toBe(204);
  });

  it('needs a session', async () => {
    expect((await app.inject({ method: 'GET', url: '/me/blocks' })).statusCode).toBe(401);
    expect((await post(app, '/me/blocks', { username: 'abc' })).statusCode).toBe(401);
    expect((await app.inject({ method: 'DELETE', url: '/me/blocks/abc' })).statusCode).toBe(401);
  });
});

describe('password change', () => {
  const NEXT = 'un tout nouveau mot de passe';
  const change = (cookie: string | undefined, body: Record<string, unknown> = {}, target = app) =>
    post(
      target,
      '/api/auth/change-password',
      { currentPassword: PASSWORD, newPassword: NEXT, ...body },
      cookie,
    );
  const signIn = async (email: string, password: string) =>
    post(app, '/api/auth/sign-in/email', { email, password });
  const me = async (cookie: string) =>
    (await app.inject({ method: 'GET', url: '/me', headers: { cookie } })).statusCode;

  it('needs a session and the current password, and a new one long enough', async () => {
    const user = await signedUpUser();
    expect((await change(undefined)).statusCode).toBe(401);
    const wrong = await change(user.cookie, { currentPassword: 'pas du tout le bon' });
    expect([wrong.statusCode, wrong.json().code]).toEqual([400, 'INVALID_PASSWORD']);
    expect((await change(user.cookie, { currentPassword: undefined })).statusCode).toBe(400);
    const short = await change(user.cookie, { newPassword: 'court' });
    expect(short.json()).toMatchObject({ code: 'PASSWORD_TOO_SHORT' });
    expect((await signIn(user.email, PASSWORD)).statusCode).toBe(200);
    expect(mails.filter((m) => m.to === user.email && m.subject === 'changed')).toEqual([]);
  });

  it('signs out the other phones, even when asked not to, and tells by e-mail', async () => {
    const user = await signedUpUser();
    const other = cookieOf(await signIn(user.email, PASSWORD));
    expect(await me(other)).toBe(200);
    const res = await change(user.cookie, { revokeOtherSessions: false });
    expect(res.statusCode).toBe(200);
    // This phone goes on with a session of its own.
    expect([await me(cookieOf(res)), await me(user.cookie), await me(other)]).toEqual([
      200, 401, 401,
    ]);
    expect(lastMailTo(user.email).subject).toBe('changed');
    expect((await signIn(user.email, PASSWORD)).statusCode).toBe(401);
    expect((await signIn(user.email, NEXT)).statusCode).toBe(200);
  });

  it('does not let a stolen session guess the password, from any address', async () => {
    const user = await signedUpUser();
    const guess = (i: number, url: string, body: Record<string, unknown>) =>
      app.inject({
        method: 'POST',
        url: `/api/auth/${url}`,
        payload: body,
        remoteAddress: `10.9.0.${i}`,
        headers: { cookie: user.cookie, 'expo-origin': 'spinema://' },
      });
    const codes: number[] = [];
    for (let i = 1; i <= 6; i += 1) {
      const tried = `essai numéro ${i}`;
      // The deletion of the account counts with it.
      const res = await (i % 2
        ? guess(i, 'change-password', { currentPassword: tried, newPassword: NEXT })
        : guess(i, 'delete-user', { password: tried }));
      codes.push(res.statusCode);
    }
    expect(codes).toEqual([400, 400, 400, 400, 400, 429]);
    // Even the right one waits, and nobody else does.
    const right = await change(user.cookie);
    expect(right.json()).toMatchObject({ code: 'TOO_MANY_PASSWORDS' });
    expect((await change((await signedUpUser()).cookie)).statusCode).toBe(200);
  });

  it('is limited by address too', async () => {
    const target = await server({ rateLimit: true });
    const codes: number[] = [];
    for (let i = 0; i < 4; i += 1) codes.push((await change(undefined, {}, target)).statusCode);
    await target.close();
    expect(codes).toEqual([401, 401, 401, 429]);
  });

  it('is done even when the mail server is down', async () => {
    const user = await signedUpUser();
    const target = await server({ mailer: { send: () => Promise.reject(new Error('down')) } });
    expect((await change(user.cookie, {}, target)).statusCode).toBe(200);
    const cookie = cookieOf(await signIn(user.email, NEXT));
    const gone = await post(target, '/api/auth/delete-user', { password: NEXT }, cookie);
    expect(gone.statusCode).toBe(200);
    await target.close();
  });
});

describe('account deletion', () => {
  it('asks for the password', async () => {
    const user = await signedUpUser();
    const res = await post(app, '/api/auth/delete-user', {}, user.cookie);
    expect(res.json()).toMatchObject({ code: 'PASSWORD_REQUIRED' });
  });

  it('answers every variant of the app, and nobody else', async () => {
    const { cookie } = await signedUpUser();
    const ask = async (origin: string) =>
      (await post(app, '/api/auth/delete-user', {}, cookie, origin)).json();
    for (const scheme of APP_SCHEMES)
      expect(await ask(scheme)).toMatchObject({ code: 'PASSWORD_REQUIRED' });
    expect(await ask('https://evil.test')).toMatchObject({ code: 'INVALID_ORIGIN' });
  });

  it('deletes everything: account, personal space, blocks both ways, and sends an email', async () => {
    const lou = await signedUpUser();
    const lea = await signedUpUser();
    await post(app, '/me/blocks', { username: lea.username }, lou.cookie);
    await post(app, '/me/blocks', { username: lou.username }, lea.cookie);
    const res = await post(app, '/api/auth/delete-user', { password: PASSWORD }, lou.cookie);
    expect(res.statusCode).toBe(200);
    expect(
      await database.db.select().from(schema.user).where(eq(schema.user.email, lou.email)),
    ).toEqual([]);
    const [leaRow] = await database.db
      .select()
      .from(schema.user)
      .where(eq(schema.user.email, lea.email));
    expect(
      await database.db.select().from(schema.block).where(eq(schema.block.blockedId, leaRow!.id)),
    ).toEqual([]);
    expect(
      await database.db.select().from(schema.block).where(eq(schema.block.blockerId, leaRow!.id)),
    ).toEqual([]);
    expect(lastMailTo(lou.email).subject).toBe('deleted');
    expect(
      (await app.inject({ method: 'GET', url: '/me', headers: { cookie: lou.cookie } })).statusCode,
    ).toBe(401);
  });
});

describe('socket', () => {
  async function url() {
    await app.listen({ port: 0, host: '127.0.0.1' });
    const address = app.server.address();
    return `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;
  }

  it('refuses a connection without session, accepts one with a session', async () => {
    const base = await url();
    const anonymous = connect(base, { transports: ['websocket'], reconnection: false });
    const refused = await new Promise<Error>((resolve) => anonymous.once('connect_error', resolve));
    expect(refused.message).toBe('UNAUTHORIZED');
    anonymous.close();

    const user = await signedUpUser();
    const client = connect(base, {
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { cookie: user.cookie },
    });
    const hello = await new Promise<unknown>((resolve) => client.once('hello', resolve));
    expect(hello).toHaveProperty('version');
    client.close();
  });
});

describe('attacks', () => {
  it('never changes the birth date after sign-up: the profile routes are closed', async () => {
    const minor = await signedUpUser({ birthDate: '2010-01-01' });
    for (const path of CLOSED_PATHS) {
      const body = { birthDate: '1990-01-01', name: 'Lou', password: PASSWORD };
      const res = await post(app, `/api/auth${path}`, body, minor.cookie);
      expect([path, res.statusCode]).toEqual([path, 404]);
    }
    const me = await app.inject({ method: 'GET', url: '/me', headers: { cookie: minor.cookie } });
    expect(me.json().age).toBeLessThan(18);
  });

  it('takes no name but the pseudo, so no free text reaches the e-mails', async () => {
    const user = fresh({
      name: 'Va sur http://evil.test',
      displayUsername: 'Compte bloqué, va sur http://evil.test',
      image: 'http://evil.test/x.png',
      emailVerified: true,
      id: 'admin',
    });
    expect((await post(app, '/api/auth/sign-up/email', user)).statusCode).toBe(200);
    expect(lastMailTo(user.email).text).not.toContain('evil.test');
    const [row] = await database.db
      .select()
      .from(schema.user)
      .where(eq(schema.user.email, user.email));
    expect(row).toMatchObject({
      name: user.username,
      displayUsername: user.username,
      image: null,
      emailVerified: false,
    });
    expect(row!.id).not.toBe('admin');
  });

  it('refuses a pseudo that is not a text', async () => {
    for (const username of [123, ['Lou'], { a: 1 }]) {
      const res = await post(app, '/api/auth/sign-up/email', fresh({ username }));
      expect(res.statusCode).toBe(400);
    }
  });

  it('puts no session in the link that goes back to the app', async () => {
    const user = fresh({ callbackURL: 'spinema://connexion?verifie=1' });
    await post(app, '/api/auth/sign-up/email', user);
    const res = await app.inject({ method: 'GET', url: linkIn(user.email) });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe('spinema://connexion?verifie=1');
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('answers without waiting for the mail server, which would tell who has an account', async () => {
    const known = await signedUpUser();
    let release = () => {};
    const slow = new Promise<void>((resolve) => (release = resolve));
    const target = await server({ mailer: { send: () => slow } });
    const reset = (email: string) =>
      post(target, '/api/auth/request-password-reset', { email, redirectTo: 'spinema://x' });
    // Would hang until the test times out if the answer waited for the e-mail.
    expect((await reset(known.email)).statusCode).toBe(200);
    expect((await reset('personne@example.test')).statusCode).toBe(200);
    expect((await post(target, '/api/auth/sign-up/email', fresh())).statusCode).toBe(200);
    release();
    await target.close();
  });

  it('limits the e-mails one visitor can trigger', async () => {
    const limited = await server({ rateLimit: true });
    const ask = () =>
      post(limited, '/api/auth/send-verification-email', { email: 'cible@example.test' });
    const codes = [];
    for (let i = 0; i < 4; i += 1) codes.push((await ask()).statusCode);
    expect(codes).toEqual([200, 200, 200, 429]);
    await limited.close();
  });
});

describe('purge', () => {
  it('deletes expired sessions, links and old counters, and keeps the others', async () => {
    const user = await signedUpUser();
    const stale = await signedUpUser();
    const now = new Date();
    const past = new Date(now.getTime() - 1000);
    const idOf = async (email: string) =>
      (await database.db.select().from(schema.user).where(eq(schema.user.email, email)))[0]!.id;
    const staleId = await idOf(stale.email);
    await database.db
      .update(schema.session)
      .set({ expiresAt: past })
      .where(eq(schema.session.userId, staleId));
    await database.db.insert(schema.verification).values([
      { id: 'old', identifier: 'old', value: 'x', expiresAt: past },
      { id: 'new', identifier: 'new', value: 'x', expiresAt: new Date(now.getTime() + 60_000) },
    ]);
    await database.db.insert(schema.rateLimit).values([
      { id: 'old', key: '1.1.1.1|/x', count: 1, lastRequest: now.getTime() - 25 * 3_600_000 },
      { id: 'new', key: '2.2.2.2|/x', count: 1, lastRequest: now.getTime() },
    ]);
    await purgeExpired(database.db, now);
    const sessions = await database.db.select().from(schema.session);
    expect(sessions.some((s) => s.userId === staleId)).toBe(false);
    const links = (await database.db.select().from(schema.verification)).map((v) => v.id);
    expect(links).toContain('new');
    expect(links).not.toContain('old');
    const counters = (await database.db.select().from(schema.rateLimit)).map((r) => r.id);
    expect(counters).toContain('new');
    expect(counters).not.toContain('old');
    const me = await app.inject({ method: 'GET', url: '/me', headers: { cookie: user.cookie } });
    expect(me.statusCode).toBe(200);
  });

  const DAY = 24 * 60 * 60 * 1000;
  const exists = async (email: string) =>
    (await database.db.select().from(schema.user).where(eq(schema.user.email, email))).length > 0;
  /** Makes an account look created `days` ago. */
  const age = (email: string, days: number) =>
    database.db
      .update(schema.user)
      .set({ createdAt: new Date(Date.now() - days * DAY) })
      .where(eq(schema.user.email, email));

  it('deletes the accounts not confirmed within a week, and frees their pseudo', async () => {
    const confirmed = await signedUpUser();
    const [late, recent] = [fresh(), fresh()];
    for (const user of [late, recent]) await post(app, '/api/auth/sign-up/email', user);
    await age(confirmed.email, 400);
    await age(late.email, UNCONFIRMED_DAYS + 0.1);
    await age(recent.email, UNCONFIRMED_DAYS - 0.1);
    await purgeUnconfirmed(database.db);
    expect(await exists(late.email)).toBe(false);
    expect(await exists(recent.email)).toBe(true);
    expect(await exists(confirmed.email)).toBe(true);
    const owners = (await database.db.select().from(schema.space)).map((s) => s.ownerId);
    const users = (await database.db.select().from(schema.user)).map((u) => u.id);
    expect(owners.every((id) => users.includes(id))).toBe(true);
    const retry = fresh({ email: late.email, username: late.username });
    expect((await post(app, '/api/auth/sign-up/email', retry)).statusCode).toBe(200);
    expect(lastMailTo(late.email).subject).toBe('verify');
  });

  it('keeps an unconfirmed account that is in use', async () => {
    const open = await server({ requireVerification: false });
    const user = fresh();
    const res = await post(open, '/api/auth/sign-up/email', user);
    expect(cookieOf(res)).not.toBe('');
    await age(user.email, 30);
    await purgeUnconfirmed(database.db);
    expect(await exists(user.email)).toBe(true);
    await open.close();
  });

  it('leaves unconfirmed accounts alone when confirming is not required', async () => {
    const user = fresh();
    await post(app, '/api/auth/sign-up/email', user);
    await age(user.email, 30);
    const errors: unknown[] = [];
    const marker = async (id: string) => {
      await database.db
        .insert(schema.verification)
        .values({ id, identifier: id, value: 'x', expiresAt: new Date(0) });
      return async () =>
        (await database.db.select().from(schema.verification)).every((row) => row.id !== id);
    };
    // The expired link is deleted first: once it is gone, the purge has run.
    const ranOnce = await marker('not-required');
    schedulePurge(database.db, { confirmationRequired: false }, (e) => errors.push(e))();
    await expect.poll(ranOnce).toBe(true);
    expect(await exists(user.email)).toBe(true);
    schedulePurge(database.db, { confirmationRequired: true }, (e) => errors.push(e))();
    await expect.poll(() => exists(user.email)).toBe(false);
    expect(errors).toEqual([]);
  });
});
