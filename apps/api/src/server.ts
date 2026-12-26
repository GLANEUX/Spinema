import Fastify, { type FastifyError, type FastifyServerOptions } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { Server as SocketServer } from 'socket.io';
import type { Health } from '@spinema/shared/schemas';
import type { Env } from './env';
import { registerAccounts, type AccountsDeps } from './accounts';
import { createFilmContext, registerFilms } from './films';
import { registerMachine } from './machine';
import { registerShelf } from './shelf';
import { createTaste, registerTaste } from './taste';
import { WALL_PATH, WALL_PNG } from './mail/templates';
import { LIMITS, createMessageLimiter } from './limits';
import { requestForLog } from './log';
import { createTmdb, type Tmdb } from './tmdb';

export const VERSION = '0.1.0';

export interface ServerDeps {
  env: Pick<Env, 'CORS_ORIGINS' | 'LOG_LEVEL' | 'NODE_ENV' | 'TRUST_PROXY'>;
  /** Resolves to true when the database answers. */
  pingDb: () => Promise<boolean>;
  /** Accounts (Better Auth + /me routes). Without it, the API and its socket stay anonymous. */
  accounts?: AccountsDeps;
  /** TMDB client for the film routes; without it they answer 503. */
  tmdb?: Tmdb;
}

/** Silent in tests, pretty in development, JSON lines in production. */
export function loggerOptions(env: ServerDeps['env']): FastifyServerOptions['logger'] {
  if (env.NODE_ENV === 'test') return false;
  if (env.NODE_ENV === 'development')
    return { level: env.LOG_LEVEL, transport: { target: 'pino-pretty' } };
  return { level: env.LOG_LEVEL, serializers: { req: requestForLog } };
}

export async function buildServer({ env, pingDb, accounts, tmdb }: ServerDeps) {
  const app = Fastify({
    logger: loggerOptions(env),
    bodyLimit: LIMITS.bodyBytes,
    // Trust the X-Forwarded-For entries added by the TRUST_PROXY proxies closest to the API.
    trustProxy: (_address: string, hop: number) => hop < env.TRUST_PROXY,
  });

  await app.register(helmet, {
    // JSON only: an API response may load nothing, run nothing, be framed nowhere.
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    // HSTS comes from the server's Nginx, which does HTTPS: sending it twice is pointless.
    strictTransportSecurity: false,
  });
  await app.register(cors, { origin: env.CORS_ORIGINS });
  await app.register(rateLimit, {
    max: LIMITS.requestsPerMinute,
    timeWindow: '1 minute',
    errorResponseBuilder: (_request, context) => ({
      statusCode: 429,
      code: 'TOO_MANY_REQUESTS',
      message: `Trop de requêtes. Réessaie dans ${Math.ceil(context.ttl / 1000)} secondes.`,
    }),
  });

  app.setErrorHandler((error: FastifyError, request, reply) => {
    request.log.error(error);
    const status = error.statusCode ?? 500;
    void reply.status(status).send({
      code: error.code ?? 'INTERNAL_ERROR',
      message: status < 500 ? error.message : 'Une erreur est survenue.',
    });
  });

  // Called every 30 s by the Docker healthcheck: only log it when something goes wrong.
  app.get(
    '/health',
    { logLevel: 'warn', config: { rateLimit: false } },
    async (_request, reply) => {
      const up = await pingDb();
      const body: Health = {
        status: up ? 'ok' : 'degraded',
        version: VERSION,
        database: up ? 'up' : 'down',
      };
      return reply.status(up ? 200 : 503).send(body);
    },
  );

  // Background of the e-mails (mail/templates.ts): mail apps and their image proxies fetch it.
  app.get(WALL_PATH, (_request, reply) =>
    reply
      .header('Content-Type', 'image/png')
      .header('Cache-Control', 'public, max-age=604800')
      .header('Cross-Origin-Resource-Policy', 'cross-origin')
      .send(WALL_PNG),
  );

  if (accounts) {
    await registerAccounts(app, accounts);
    const filmTmdb = tmdb ?? createTmdb({});
    const filmContext = createFilmContext({ ...accounts, tmdb: filmTmdb });
    await registerFilms(app, filmContext, filmTmdb);
    await registerShelf(app, filmContext);
    const taste = createTaste(filmContext);
    await registerTaste(app, filmContext, taste);
    await registerMachine(app, filmContext, filmTmdb, taste);
  }

  // Real-time channel for live draws (PLAN.md §6). Rooms and events arrive in step 8.
  const io = new SocketServer(app.server, {
    cors: { origin: env.CORS_ORIGINS },
    maxHttpBufferSize: LIMITS.socketMessageBytes,
  });
  if (accounts) {
    // Only signed-in users connect: the app sends its session cookie in the handshake.
    io.use(async (socket, next) => {
      const headers = new Headers();
      const cookie = socket.request.headers.cookie;
      if (cookie) headers.set('cookie', cookie);
      const session = await accounts.auth.api.getSession({ headers }).catch(() => null);
      if (!session)
        return next(Object.assign(new Error('UNAUTHORIZED'), { data: { code: 'UNAUTHORIZED' } }));
      socket.data.userId = session.user.id;
      next();
    });
  }
  io.on('connection', (socket) => {
    // A connection that floods messages is warned, then cut.
    const allow = createMessageLimiter(LIMITS.socketMessages);
    socket.use((_packet, next) => {
      if (allow(Date.now())) return next();
      socket.emit('error', { code: 'TOO_MANY_MESSAGES', message: 'Trop de messages.' });
      socket.disconnect(true);
    });
    socket.emit('hello', { version: VERSION });
  });
  app.addHook('onClose', async () => {
    await io.close();
  });

  return { app, io };
}
