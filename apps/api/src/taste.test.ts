import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { createDb, type Database } from '@spinema/db';
import type { Film, FilmSummary, ForYou, MyFilmIds, SurpriseFilms } from '@spinema/shared';
import { createAuth } from './auth';
import { buildServer, type ServerDeps } from './server';
import { groupsFor, recommendedTo, type Seed } from './taste';
import { movieSchema, TmdbUnavailable, type Tmdb, type TmdbMovie } from './tmdb';

const seed = (tmdbId: number, kind: Seed['kind'], recommended: number[]): Seed => ({
  tmdbId,
  title: `Film ${tmdbId}`,
  kind,
  recommended,
});

describe('what a taste recommends', () => {
  const seeds = [
    seed(1, 'aime', [10, 11, 12]),
    seed(2, 'a-voir', [11, 13]),
    seed(3, 'pas-pour-moi', [13, 12, 14]),
  ];

  it('puts first what several films lead to, and drops what goes with a disliked one', () => {
    // 11: liked and to see; 10: liked; 12: liked but disliked too; 13 and 14: gone.
    expect(recommendedTo(seeds, new Set())).toEqual([11, 10]);
    expect(recommendedTo(seeds, new Set([11]))).toEqual([10]);
  });

  it('names each film once, under the first reason that leads to it', () => {
    const ids = (known: number[]) =>
      groupsFor(seeds, new Set(known)).map((g) => [g.seed.tmdbId, g.ids]);
    expect(ids([])).toEqual([[1, [11, 10]]]);
    expect(groupsFor([seed(1, 'a-voir', [5]), seed(2, 'aime', [5, 6])], new Set())).toMatchObject([
      { seed: { tmdbId: 1 }, ids: [5] },
      { seed: { tmdbId: 2 }, ids: [6] },
    ]);
  });

  it('gives six reasons at most', () => {
    const many = Array.from({ length: 9 }, (_, i) => seed(i, 'aime', [100 + i]));
    expect(groupsFor(many, new Set())).toHaveLength(6);
  });
});

// The routes against a real PostgreSQL, with a fake TMDB.
let container: StartedPostgreSqlContainer;
let database: Database;

const movie = (id: number, certification: string | null, recommended: number[] = []): TmdbMovie =>
  movieSchema.parse({
    id,
    title: `Film ${id}`,
    original_title: `Movie ${id}`,
    genres: [{ id: id % 2 ? 27 : 35 }],
    recommendations: { results: recommended.map((r) => ({ id: r })) },
    ...(certification && {
      release_dates: { results: [{ iso_3166_1: 'FR', release_dates: [{ certification }] }] },
    }),
  });
const catalogue = new Map<number, TmdbMovie>(
  [
    movie(1, 'TP', [2, 21, 22, 23, 404]),
    movie(2, 'TP', [22, 24]),
    movie(3, 'TP', [31, 32]),
    movie(4, 'TP', [31, 23]),
    movie(5, 'TP'),
    ...[21, 22, 23, 24, 31].map((id) => movie(id, 'TP')),
    movie(32, '18'),
    movie(90, 'TP'),
    movie(91, 'TP'),
  ].map((film) => [film.id, film]),
);
let down = false;
const page = async () => ({ page: 1, totalPages: 1, ids: [90, 91] });
const tmdb: Tmdb = {
  search: page,
  trending: page,
  discover: page,
  async movie(id) {
    if (down) throw new TmdbUnavailable('down');
    return catalogue.get(id) ?? null;
  },
};

const env = {
  CORS_ORIGINS: ['http://localhost:8080'],
  LOG_LEVEL: 'info',
  NODE_ENV: 'test',
  TRUST_PROXY: 0,
  BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-0',
  BETTER_AUTH_URL: 'http://localhost:3000',
  REQUIRE_EMAIL_VERIFICATION: false,
  PWNED_PASSWORD_CHECK: false,
} as const;

let app: Awaited<ReturnType<typeof buildServer>>['app'];
let counter = 0;
const year = new Date().getUTCFullYear();

/** Each test comes from its own address: the limit of requests per minute is one per address. */
let test = 0;
const from = () => `10.0.2.${test}`;

async function person(age = 30) {
  counter += 1;
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/sign-up/email',
    remoteAddress: from(),
    payload: {
      email: `taste${counter}@example.test`,
      password: 'un mot de passe assez long',
      name: `Taste${counter}`,
      username: `taste${counter}`,
      birthDate: `${year - age}-01-01`,
    },
  });
  expect(res.statusCode).toBe(200);
  const raw = res.headers['set-cookie'];
  const list = Array.isArray(raw) ? raw : [String(raw)];
  return list.map((c) => c.split(';')[0]).join('; ');
}

type Method = 'GET' | 'PUT' | 'POST' | 'PATCH' | 'DELETE';
const call = (method: Method, url: string, cookie?: string, payload?: object) =>
  app.inject({
    method,
    url,
    remoteAddress: from(),
    headers: cookie ? { cookie } : {},
    ...(payload ? { payload } : {}),
  });

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:17-alpine').start();
  database = createDb(container.getConnectionUri());
  await database.migrate();
  const auth = createAuth({
    db: database.db,
    env: { ...env, CORS_ORIGINS: [...env.CORS_ORIGINS] },
    mailer: { send: async () => {} },
    templates: {
      verificationEmail: () => ({ subject: '', text: '', html: '' }),
      existingAccountEmail: () => ({ subject: '', text: '', html: '' }),
      resetPasswordEmail: () => ({ subject: '', text: '', html: '' }),
      passwordChangedEmail: () => ({ subject: '', text: '', html: '' }),
      accountDeletedEmail: () => ({ subject: '', text: '', html: '' }),
    },
    rateLimit: false,
  });
  ({ app } = await buildServer({
    env: { ...env, CORS_ORIGINS: [...env.CORS_ORIGINS] } as ServerDeps['env'],
    pingDb: async () => true,
    accounts: { auth, db: database.db },
    tmdb,
  }));
}, 120_000);

afterAll(async () => {
  await app?.close();
  await database?.close();
  await container?.stop();
});

beforeEach(() => {
  test += 1;
  down = false;
});

const get = async <T>(url: string, cookie: string) => {
  const res = await call('GET', url, cookie);
  expect(res.statusCode, url).toBe(200);
  return res.json<T>();
};
const forYou = (cookie: string) => get<ForYou>('/me/pour-toi', cookie);
/** « aime 1: 22, 21 » */
const told = ({ groups }: ForYou) =>
  groups.map((g) => `${g.because} ${g.film.tmdbId}: ${g.films.map((f) => f.tmdbId).join(', ')}`);

it('needs a session', async () => {
  for (const url of ['/me/pour-toi', '/me/films', '/films/1/proches'])
    expect((await call('GET', url)).statusCode, url).toBe(401);
});

describe('« J’ai aimé », « Pas pour moi »', () => {
  it('is said, changed and taken back, and stays when the film is only seen again', async () => {
    const me = await person();
    const liked = async () => (await get<Film>('/films/1', me)).liked;
    await call('PUT', '/me/vus/1', me);
    expect(await liked()).toBeNull();
    await call('PUT', '/me/vus/1', me, { liked: true });
    expect(await liked()).toBe(true);
    // The app before V0.3 says nothing of it.
    await call('PUT', '/me/vus/1', me);
    expect(await liked()).toBe(true);
    await call('PUT', '/me/vus/1', me, { liked: false });
    expect(await liked()).toBe(false);
    await call('PUT', '/me/vus/1', me, { liked: null });
    expect(await get<Film>('/films/1', me)).toMatchObject({ seen: true, liked: null });
    // Said of a film at once seen; gone with it.
    await call('PUT', '/me/vus/2', me, { liked: true });
    expect((await get<Film>('/films/2', me)).liked).toBe(true);
    await call('DELETE', '/me/vus/2', me);
    expect(await get<Film>('/films/2', me)).toMatchObject({ seen: false, liked: null });
    expect((await call('PUT', '/me/vus/1', me, { liked: 'oui' })).statusCode).toBe(400);
  });

  it('is only mine', async () => {
    const me = await person();
    await call('PUT', '/me/vus/1', me, { liked: true });
    expect(await get<Film>('/films/1', await person())).toMatchObject({ seen: false, liked: null });
  });
});

describe('my films, for the shelves', () => {
  it('tells those to see from those seen', async () => {
    const me = await person();
    for (const id of [1, 2]) await call('PUT', `/me/a-voir/${id}`, me);
    for (const id of [2, 3]) await call('PUT', `/me/vus/${id}`, me);
    await call('PUT', '/me/vus/2', me, { liked: false });
    await call('PUT', '/me/vus/3', me, { liked: true });
    const { toSee, seen, liked } = await get<MyFilmIds>('/me/films', me);
    expect(toSee).toEqual([1]);
    expect(seen.sort()).toEqual([2, 3]);
    expect(liked).toEqual([3]);
    expect(await get('/me/films', await person())).toEqual({ toSee: [], seen: [], liked: [] });
  });
});

describe('« Pour toi »', () => {
  it('waits for three films liked or to see', async () => {
    const me = await person();
    expect(await forYou(me)).toEqual({ missing: 3, groups: [] });
    await call('PUT', '/me/a-voir/1', me);
    await call('PUT', '/me/vus/2', me, { liked: true });
    // Seen without a word, or disliked: nothing to go by.
    await call('PUT', '/me/vus/3', me);
    await call('PUT', '/me/vus/4', me, { liked: false });
    expect((await forYou(me)).missing).toBe(1);
    await call('PUT', '/me/a-voir/5', me);
    expect((await forYou(me)).missing).toBe(0);
  });

  it('says why each film is there, leaving out mine and what goes with a disliked one', async () => {
    const me = await person();
    await call('PUT', '/me/vus/1', me, { liked: true });
    await call('PUT', '/me/a-voir/3', me);
    await call('PUT', '/me/a-voir/2', me);
    // 22 comes from both 1 and 2; 2 is mine already; 404 is unknown to TMDB.
    expect(told(await forYou(me))).toEqual([
      'aime 1: 22, 21, 23',
      'a-voir 2: 24',
      'a-voir 3: 31, 32',
    ]);
    await call('PUT', '/me/vus/4', me, { liked: false });
    // 23 and 31 went with film 4.
    expect(told(await forYou(me))).toEqual(['aime 1: 22, 21', 'a-voir 2: 24', 'a-voir 3: 32']);
  });

  it('keeps a minor away from what is above their age', async () => {
    const minor = await person(16);
    for (const id of [5, 3, 1]) await call('PUT', `/me/a-voir/${id}`, minor);
    expect(told(await forYou(minor))).toContain('a-voir 3: 31');
  });
});

describe('« Dans le même esprit »', () => {
  const close = async (id: number, cookie: string) =>
    (await get<{ films: FilmSummary[] }>(`/films/${id}/proches`, cookie)).films.map(
      (f) => f.tmdbId,
    );

  it('lists what goes with a film, without what I saw or what is above my age', async () => {
    const me = await person();
    expect(await close(3, me)).toEqual([31, 32]);
    expect(await close(3, await person(16))).toEqual([31]);
    await call('PUT', '/me/vus/31', me);
    expect(await close(3, me)).toEqual([32]);
    expect(await close(5, me)).toEqual([]);
  });

  it('refuses unknown and too old films', async () => {
    const minor = await person(16);
    expect((await call('GET', '/films/404/proches', minor)).statusCode).toBe(404);
    expect((await call('GET', '/films/abc/proches', minor)).statusCode).toBe(404);
    expect((await call('GET', '/films/32/proches', minor)).statusCode).toBe(403);
  });
});

describe('« Surprise », for me', () => {
  const surprise = (cookie: string, query = '') =>
    get<SurpriseFilms>(`/me/machine/surprise?list=pour-toi${query}`, cookie);
  const ids = ({ films }: SurpriseFilms) => films.map((f) => f.tmdbId).sort((a, b) => a - b);

  it('draws among this week’s trends, then among what I may like', async () => {
    const me = await person();
    const before = await surprise(me);
    expect([before.missing, ids(before)]).toEqual([3, [90, 91]]);
    for (const id of [1, 2, 3]) await call('PUT', `/me/a-voir/${id}`, me);
    const after = await surprise(me);
    expect([after.missing, ids(after)]).toEqual([0, [21, 22, 23, 24, 31, 32]]);
    expect(ids(await surprise(me, '&genres=35'))).toEqual([22, 24, 32]);
    expect(ids(await surprise(me, '&maxCertification=16'))).toEqual([21, 22, 23, 24, 31]);
  });

  it('is empty when nothing is recommended', async () => {
    const me = await person();
    for (const id of [5, 90, 91]) await call('PUT', `/me/a-voir/${id}`, me);
    expect(await surprise(me)).toEqual({ missing: 0, films: [] });
    expect(await forYou(me)).toEqual({ missing: 0, groups: [] });
  });
});

it('says when TMDB is down and nothing is known of a film', async () => {
  const me = await person();
  for (const id of [1, 2, 3]) await call('PUT', `/me/a-voir/${id}`, me);
  catalogue.set(77, movie(77, 'TP', [78]));
  catalogue.set(78, movie(78, 'TP'));
  await call('PUT', '/me/a-voir/77', me);
  down = true;
  expect((await call('GET', '/me/pour-toi', me)).statusCode).toBe(503);
  expect((await call('GET', '/films/77/proches', me)).statusCode).toBe(503);
});
