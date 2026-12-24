import { createDb } from '@spinema/db';
import { createAuth } from './auth';
import { loadEnv } from './env';
import { schedulePurge } from './cleanup';
import { createMailer, createTemplates, limitRecipients } from './mail';
import { buildServer } from './server';
import { createTmdb } from './tmdb';

const env = loadEnv();
const database = createDb(env.DATABASE_URL);
await database.migrate(process.env.MIGRATIONS_FOLDER);

// Emails are only sent once the server runs, so its logger is ready by then.
const mailLog = { info: (obj: object, msg: string) => app.log.info(obj, msg) };
const auth = createAuth({
  db: database.db,
  env,
  mailer: limitRecipients(createMailer(env, mailLog), () =>
    app.log.warn('e-mail non envoyé : trop d’e-mails vers la même adresse'),
  ),
  templates: createTemplates(env.BETTER_AUTH_URL),
});
const { app } = await buildServer({
  env,
  pingDb: database.ping,
  accounts: { auth, db: database.db },
  tmdb: createTmdb({ token: env.TMDB_TOKEN }),
});
const stopPurge = schedulePurge(
  database.db,
  { confirmationRequired: env.REQUIRE_EMAIL_VERIFICATION },
  (error) => app.log.error(error, 'purge impossible'),
);
app.addHook('onClose', () => {
  stopPurge();
  return database.close();
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    app.log.info(`${signal} received, shutting down`);
    void app.close().then(() => process.exit(0));
  });
}

await app.listen({ port: env.API_PORT, host: env.API_HOST });
