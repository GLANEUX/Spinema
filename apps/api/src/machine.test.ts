import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { createDb, type Database } from '@spinema/db';
import type { CollectionSummary, MachineFilm, MachineSetup, NowShowing } from '@spinema/shared';
import { createAuth } from './auth';
import { buildServer, type ServerDeps } from './server';
import {
  movieSchema,
  TmdbUnavailable,
  type DiscoverOptions,
  type Tmdb,
  type TmdbMovie,
} from './tmdb';

// The machine's films and « À l'affiche » against a real PostgreSQL, with a fake TMDB.
let container: StartedPostgreSqlContainer;
let database: Database;

const rated = (certification: string) => ({
  release_dates: { results: [{ iso_3166_1: 'FR', release_dates: [{ certification }] }] },
});
const movie = (id: number, extra: Record<string, unknown> = {}): TmdbMovie =>
  movieSchema.parse({ id, title: `Film ${id}`, original_title: `Movie ${id}`, ...extra });

const varda = { id: 6767, name: 'Agnès Varda', job: 'Director' };
const catalogue = new Map<number, TmdbMovie>([
  [
    1,
    movie(1, {
      genres: [{ id: 27 }],
      runtime: 95,
      release_date: '1985-06-01',
      original_language: 'fr',
      credits: { crew: [varda], cast: [] },
      ...rated('12'),
    }),
  ],
  [
    2,
    movie(2, {
      genres: [{ id: 16 }],
      runtime: 80,
      release_date: '2003-01-01',
      original_language: 'ja',
      credits: { crew: [varda], cast: [] },
      ...rated('TP'),
    }),
  ],
  [3, movie(3, { genres: [{ id: 27 }], ...rated('18') })],
  [4, movie(4, { backdrop_path: '/large.jpg', ...rated('TP') })],
  [5, movie(5, { genres: [{ id: 35 }], runtime: 170 })], // not rated
]);
// Pages of films nobody has, from 100: comedies, lasting 100 minutes.
for (let id = 100; id < 400; id += 1)
  catalogue.set(id, movie(id, { genres: [{ id: 35 }], runtime: 100, ...rated('TP') }));

let down = false;
let pages: number[][] = [];
let asked: (DiscoverOptions | number)[] = [];
const page = (n: number) => {
  if (down) throw new TmdbUnavailable('down');
  return { page: n, totalPages: pages.length, ids: pages[n - 1] ?? [] };
};
const tmdb: Tmdb = {
  search: async () => page(1),
  async trending(n) {
    asked.push(n);
    return page(n);
  },
  async discover(options) {
    asked.push(options);
    return page(options.page);
  },
  async movie(id) {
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
const from = () => `10.0.1.${test}`;

async function person(age = 30) {
  counter += 1;
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/sign-up/email',
    remoteAddress: from(),
    payload: {
      email: `machine${counter}@example.test`,
      password: 'un mot de passe assez long',
      name: `Machine${counter}`,
      username: `machine${counter}`,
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

async function newCollection(cookie: string, name: string) {
  const res = await call('POST', '/me/collections', cookie, { name });
  expect(res.statusCode).toBe(201);
  return res.json<{ collection: CollectionSummary }>().collection;
}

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
  pages = [];
  asked = [];
});

describe('signed out', () => {
  it('needs a session', async () => {
    for (const [method, url] of [
      ['GET', '/me/machine'],
      ['GET', '/me/machine/surprise'],
      ['GET', '/me/a-l-affiche'],
      ['PUT', '/me/a-l-affiche/1'],
      ['DELETE', '/me/a-l-affiche'],
    ] as const) {
      expect((await call(method, url)).statusCode, `${method} ${url}`).toBe(401);
    }
  });
});

describe('machine films', () => {
  it('gives my « À voir » and boxed films once each, with what the filters need', async () => {
    const me = await person(17);
    await call('PUT', '/me/a-voir/1', me);
    await call('PUT', '/me/a-voir/2', me);
    const box = await newCollection(me, 'DVD');
    await call('PUT', `/me/collections/${box.id}/films/2`, me);
    await call('PUT', `/me/collections/${box.id}/films/4`, me);
    await call('PUT', '/me/vus/1', me);

    const setup = (await call('GET', '/me/machine', me)).json<MachineSetup>();
    expect(setup.age).toBe(17);
    const byId = Object.fromEntries(setup.films.map((f) => [f.tmdbId, f]));
    expect(Object.keys(byId).map(Number).sort()).toEqual([1, 2, 4]);
    expect(byId[1]).toMatchObject({
      seen: true,
      inMyList: true,
      collectionIds: [],
      runtime: 95,
      genres: [27],
      certification: '12',
    });
    expect(byId[2]).toMatchObject({ seen: false, inMyList: true, collectionIds: [box.id] });
    expect(byId[4]).toMatchObject({
      inMyList: false,
      collectionIds: [box.id],
      runtime: null,
      backdropPath: '/large.jpg',
    });
  });

  it('is empty, and private', async () => {
    const me = await person();
    await call('PUT', '/me/a-voir/1', me);
    const other = await person();
    expect((await call('GET', '/me/machine', other)).json()).toEqual({ age: 30, films: [] });
  });
});

describe('surprise', () => {
  const twenty = (from: number) => Array.from({ length: 20 }, (_, i) => from + i);
  const surprise = async (cookie: string, query = '') => {
    const res = await call('GET', `/me/machine/surprise${query}`, cookie);
    expect(res.statusCode).toBe(200);
    return res.json<{ films: MachineFilm[] }>().films;
  };
  const ids = (films: MachineFilm[]) => films.map((f) => f.tmdbId).sort((a, b) => a - b);

  it('gives films I do not have: neither to see, nor in a box, nor seen', async () => {
    const me = await person();
    pages = [[1, 2, 3, 4, 5]];
    await call('PUT', '/me/a-voir/1', me);
    await call('PUT', '/me/vus/2', me);
    const box = await newCollection(me, 'DVD');
    await call('PUT', `/me/collections/${box.id}/films/3`, me);
    const films = await surprise(me);
    expect(ids(films)).toEqual([4, 5]);
    expect(films.find((f) => f.tmdbId === 4)).toMatchObject({
      title: 'Film 4',
      backdropPath: '/large.jpg',
      seen: false,
      inMyList: false,
      collectionIds: [],
    });
    // Someone else has none of them.
    expect(ids(await surprise(await person()))).toEqual([1, 2, 3, 4, 5]);
  });

  it('looks at the first pages of a shelf at random, and stops once there are enough', async () => {
    const me = await person();
    pages = Array.from({ length: 15 }, (_, i) => twenty(100 + i * 20));
    const firsts = new Set<number>();
    for (let i = 0; i < 12; i += 1) {
      const films = ids(await surprise(me));
      expect(films).toHaveLength(20);
      // Page 10 at most.
      expect(films[0]).toBeLessThan(300);
      firsts.add(films[0] as number);
    }
    expect(firsts.size).toBeGreaterThan(1);
    expect(asked.length).toBeLessThanOrEqual(24);
  });

  it('gives up after a few pages when the filters leave nothing', async () => {
    const me = await person();
    pages = Array.from({ length: 15 }, (_, i) => twenty(100 + i * 20));
    expect(await surprise(me, '?genres=27')).toEqual([]);
    // The first page is asked once to know how many there are.
    expect(asked.length).toBeLessThanOrEqual(5);
  });

  it('filters the trends itself, and lets TMDB narrow the catalogue', async () => {
    const me = await person();
    pages = [[1, 2, 3, 4, 5]];
    expect(ids(await surprise(me, '?genres=27'))).toEqual([1, 3]);
    expect(ids(await surprise(me, '?genres=27,35&maxRuntime=120'))).toEqual([1, 3]);
    // An unrated film goes as soon as a limit is set.
    expect(ids(await surprise(me, '?maxCertification=12'))).toEqual([1, 2, 4]);
    asked = [];
    await surprise(me, '?list=mieux-notes&genres=27,35&maxRuntime=120&maxCertification=TP');
    expect(asked[0]).toEqual({
      page: 1,
      sort: 'top',
      genres: [27, 35],
      maxRuntime: 120,
      maxCertification: 'U',
    });
    await surprise(me, '?list=populaires');
    expect(asked.at(-1)).toMatchObject({ sort: 'popular', maxCertification: undefined });
  });

  it('keeps a minor away from what is above their age, whatever they ask', async () => {
    const minor = await person(15);
    pages = [[1, 2, 3, 4, 5]];
    expect(ids(await surprise(minor, '?maxCertification=18'))).toEqual([1, 2, 4]);
    await surprise(minor, '?list=populaires&maxCertification=18');
    expect(asked.at(-1)).toMatchObject({ maxCertification: '12' });
  });

  it('refuses odd settings, and says when TMDB is down', async () => {
    const me = await person();
    for (const query of [
      'list=nope',
      'genres=',
      'genres=1',
      'genres=35,x',
      'maxRuntime=0',
      'maxRuntime=x',
      'maxCertification=15',
    ])
      expect((await call('GET', `/me/machine/surprise?${query}`, me)).statusCode, query).toBe(400);
    down = true;
    expect((await call('GET', '/me/machine/surprise', me)).statusCode).toBe(503);
  });
});

describe('À l’affiche', () => {
  const showing = async (cookie: string) =>
    (await call('GET', '/me/a-l-affiche', cookie)).json<{ nowShowing: NowShowing | null }>()
      .nowShowing;

  it('shows one film, replaced by the next, ejected on demand', async () => {
    const me = await person();
    expect(await showing(me)).toBeNull();
    const first = await call('PUT', '/me/a-l-affiche/1', me);
    expect(first.statusCode).toBe(200);
    expect(first.json().nowShowing.film).toMatchObject({ tmdbId: 1, runtime: 95, genres: [27] });
    expect((await showing(me))?.film.tmdbId).toBe(1);
    await call('PUT', '/me/a-l-affiche/2', me);
    const now = await showing(me);
    expect(now?.film).toMatchObject({ tmdbId: 2, runtime: 80, genres: [16], backdropPath: null });
    expect(Date.parse(now?.acceptedAt ?? '')).not.toBeNaN();
    // Someone else's screen stays dark.
    expect(await showing(await person())).toBeNull();
    expect((await call('DELETE', '/me/a-l-affiche', me)).statusCode).toBe(204);
    expect(await showing(me)).toBeNull();
  });

  it('leaves the screen once I saw the film, not when I see another', async () => {
    const me = await person();
    await call('PUT', '/me/a-l-affiche/2', me);
    await call('PUT', '/me/vus/1', me);
    expect((await showing(me))?.film.tmdbId).toBe(2);
    await call('PUT', '/me/vus/2', me);
    expect(await showing(me)).toBeNull();
  });

  it('refuses unknown, invalid and too old films', async () => {
    const minor = await person(16);
    expect((await call('PUT', '/me/a-l-affiche/404', minor)).statusCode).toBe(404);
    expect((await call('PUT', '/me/a-l-affiche/abc', minor)).statusCode).toBe(404);
    expect((await call('PUT', '/me/a-l-affiche/3', minor)).statusCode).toBe(403);
    expect(await showing(minor)).toBeNull();
  });
});
