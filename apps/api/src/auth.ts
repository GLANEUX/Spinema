import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { haveIBeenPwned, username } from 'better-auth/plugins';
import { expo } from '@better-auth/expo';
import type { Database } from '@spinema/db';
import { schema } from '@spinema/db';
import {
  birthDateSchema,
  isOldEnough,
  MINIMUM_AGE,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  usernameSchema,
} from '@spinema/shared';
import type { Env } from './env';
import type { Mailer, MailTemplates } from './mail-contract';

/** Deep-link schemes of the app variants (apps/mobile/app.config.ts). */
export const APP_SCHEMES = [
  'spinema://',
  'spinema-preview://',
  'spinema-refonte://',
  'spinema-development://',
];

/**
 * Header carrying the visitor's address to Better Auth. The Fastify bridge sets it from
 * `request.ip` (which honours TRUST_PROXY) and drops any value sent by the client.
 */
export const CLIENT_IP_HEADER = 'x-spinema-client-ip';

export type AuthEnv = Pick<
  Env,
  | 'BETTER_AUTH_SECRET'
  | 'BETTER_AUTH_URL'
  | 'CORS_ORIGINS'
  | 'REQUIRE_EMAIL_VERIFICATION'
  | 'PWNED_PASSWORD_CHECK'
>;

export interface AuthDeps {
  db: Database['db'];
  env: AuthEnv;
  mailer: Mailer;
  templates: MailTemplates;
  /** Rate limits (on by default; tests turn them off to create many accounts quickly). */
  rateLimit?: boolean;
}

/**
 * Better Auth routes the app never calls: closed, so they cannot be used to change a profile behind
 * the app's rules (birth date, pseudo) or to guess a password with a stolen session. Open one only
 * with the screen that needs it, its limits and its tests.
 */
export const CLOSED_PATHS = [
  '/update-user',
  '/update-session',
  '/change-email',
  '/change-password',
  '/verify-password',
  '/sign-in/social',
  '/link-social',
  '/unlink-account',
  '/list-accounts',
  '/account-info',
  '/refresh-token',
  '/get-access-token',
  '/expo-authorization-proxy',
];

const badRequest = (code: string, message: string) =>
  new APIError('BAD_REQUEST', { code, message });

/** Better Auth options shared by the server and the schema generator. */
export function authOptions({ db, env, mailer, templates, rateLimit = true }: AuthDeps) {
  const nameOf = (user: { name: string; displayUsername?: string | null }) =>
    user.displayUsername ?? user.name;

  return {
    appName: 'Spinema',
    basePath: '/api/auth',
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [...env.CORS_ORIGINS, ...APP_SCHEMES],
    disabledPaths: CLOSED_PATHS,
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      requireEmailVerification: env.REQUIRE_EMAIL_VERIFICATION,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      // Signing up with a known address gets the same answer as a new one, so that nobody learns who
      // is registered. Only the owner of the mailbox is told. No link that confirms the address: the
      // password of an unconfirmed account may be someone else's.
      onExistingUserSignUp: async ({ user }) => {
        await mailer.send({
          to: user.email,
          ...templates.existingAccountEmail({
            username: nameOf(user),
            confirmed: user.emailVerified,
          }),
        });
      },
      sendResetPassword: async ({ user, url }) => {
        await mailer.send({
          to: user.email,
          ...templates.resetPasswordEmail({ username: nameOf(user), url }),
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      // The link only confirms the address, then the person signs in. Opening a session here would
      // put it in the spinema:// link, readable by any app that registers the same scheme.
      autoSignInAfterVerification: false,
      expiresIn: 24 * 60 * 60,
      sendVerificationEmail: async ({ user, url }) => {
        await mailer.send({
          to: user.email,
          ...templates.verificationEmail({ username: nameOf(user), url }),
        });
      },
    },
    user: {
      additionalFields: {
        // Only ever returned to its owner (session); never exposed to other users.
        birthDate: { type: 'string', required: true, input: true },
      },
      deleteUser: {
        enabled: true,
        afterDelete: async (user) => {
          await mailer.send({
            to: user.email,
            ...templates.accountDeletedEmail({ username: nameOf(user) }),
          });
        },
      },
    },
    plugins: [
      username({
        minUsernameLength: 3,
        maxUsernameLength: 20,
        usernameValidator: (value) => usernameSchema.safeParse(value).success,
      }),
      ...(env.PWNED_PASSWORD_CHECK
        ? [
            haveIBeenPwned({
              customPasswordCompromisedMessage:
                'Ce mot de passe a déjà fuité sur Internet. Choisis-en un autre.',
            }),
          ]
        : []),
      expo(),
    ],
    hooks: {
      // Deleting the account always asks for the password, even with a fresh session.
      before: createAuthMiddleware(async (ctx) => {
        // The pseudo is optional in the username plugin, but required by Spinema.
        if (ctx.path === '/sign-up/email' && !ctx.body?.username) {
          throw badRequest('USERNAME_REQUIRED', 'Choisis un pseudo.');
        }
        // The only name is the pseudo, whose format is checked. Free text here would end up in the
        // e-mails sent to an address the person typed: phishing signed by Spinema.
        if (ctx.path === '/sign-up/email') {
          ctx.body.name = ctx.body.username;
          ctx.body.displayUsername = ctx.body.username;
          delete ctx.body.image;
        }
        if (ctx.path === '/delete-user' && !ctx.body?.password) {
          throw badRequest(
            'PASSWORD_REQUIRED',
            'Entre ton mot de passe pour supprimer ton compte.',
          );
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const birthDate = (user as { birthDate?: unknown }).birthDate;
            const parsed = birthDateSchema.safeParse(birthDate);
            if (!parsed.success)
              throw badRequest('INVALID_BIRTH_DATE', 'Date de naissance invalide.');
            if (!isOldEnough(parsed.data, new Date())) {
              throw badRequest(
                'AGE_TOO_YOUNG',
                `Il faut avoir au moins ${MINIMUM_AGE} ans pour créer un compte.`,
              );
            }
            return { data: user };
          },
          after: async (user) => {
            await db
              .insert(schema.space)
              .values({ kind: 'personal', name: 'Mon espace', ownerId: user.id });
          },
        },
      },
    },
    rateLimit: {
      enabled: rateLimit,
      storage: 'database',
      window: 60,
      max: 100,
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/sign-in/username': { window: 60, max: 5 },
        // These send an e-mail to any address: kept low, to spare strangers and our daily quota.
        '/sign-up/email': { window: 60 * 60, max: 10 },
        '/send-verification-email': { window: 300, max: 3 },
        // Checked while typing a pseudo at sign-up (after a pause): a few per minute is plenty.
        '/is-username-available': { window: 60, max: 30 },
        '/request-password-reset': { window: 300, max: 3 },
        '/reset-password': { window: 60, max: 5 },
        '/delete-user': { window: 60, max: 3 },
      },
    },
    advanced: {
      // Links only lead back to our own addresses. Better Auth drops this check by itself under test:
      // said here, the tests see what production does.
      disableOriginCheck: false,
      ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
      // E-mails leave after the answer: waiting for the mail server would make the answer slower for
      // addresses that have an account, and tell who is registered. Better Auth logs the failures.
      backgroundTasks: { handler: (task) => void task },
    },
  } satisfies BetterAuthOptions;
}

export function createAuth(deps: AuthDeps) {
  return betterAuth(authOptions(deps));
}

export type Auth = ReturnType<typeof createAuth>;
