import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { createDb, eq, schema, type Database } from '@spinema/db';
import {
  BOX_PREVIEWS,
  MAX_FILED_AT_ONCE,
  type AutoBox,
  type CollectionSummary,
  type ListedFilm,
  type SeenFilm,
} from '@spinema/shared';
import { createAuth } from './auth';
import { MAX_LISTED_FILMS } from './films';
import { buildServer, type ServerDeps } from './server';
import { MAX_COLLECTIONS } from './shelf';
import { TmdbUnavailable, movieSchema, type Tmdb, type TmdbMovie } from './tmdb';

// Seen films, collections and categories against a real PostgreSQL, with a fake TMDB.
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
  [4, movie(4, { ...rated('TP') })],
]);

let down = false;
const nothing = async () => ({ page: 1, totalPages: 1, ids: [] });
const tmdb: Tmdb = {
  search: nothing,
  trending: nothing,
  discover: nothing,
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
beforeEach(() => {
  test += 1;
});
const from = () => `10.0.0.${test}`;

async function person(age = 30) {
  counter += 1;
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/sign-up/email',
    remoteAddress: from(),
    payload: {
      email: `shelf${counter}@example.test`,
      password: 'un mot de passe assez long',
      name: `Shelf${counter}`,
      username: `shelf${counter}`,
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

/** Enough films in the cache to fill a list, written straight in the database. */
const fillMovies = () =>
  database.db
    .insert(schema.movie)
    .values(
      Array.from({ length: MAX_LISTED_FILMS - 1 }, (_, i) => ({
        tmdbId: 100_000 + i,
        title: `Film ${i}`,
        originalTitle: `Film ${i}`,
        refreshedAt: new Date(),
      })),
    )
    .onConflictDoNothing();

describe('signed out', () => {
  it('needs a session for every shelf route', async () => {
    const id = '00000000-0000-4000-8000-000000000000';
    for (const [method, url] of [
      ['GET', '/me/vus'],
      ['PUT', '/me/vus/1'],
      ['DELETE', '/me/vus/1'],
      ['GET', '/me/collections'],
      ['POST', '/me/collections'],
      ['GET', `/me/collections/${id}`],
      ['PATCH', `/me/collections/${id}`],
      ['DELETE', `/me/collections/${id}`],
      ['PUT', `/me/collections/${id}/films/1`],
      ['POST', `/me/collections/${id}/films`],
      ['DELETE', `/me/collections/${id}/films/1`],
      ['GET', '/me/categories'],
    ] as const) {
      const res = await call(
        method,
        url,
        undefined,
        method === 'POST' || method === 'PATCH' ? { name: 'x', tmdbIds: [1] } : undefined,
      );
      expect(res.statusCode, `${method} ${url}`).toBe(401);
    }
  });
});

describe('seen films', () => {
  it('marks a film seen, lists it, shows it on the film page and in « À voir »', async () => {
    const me = await person();
    expect((await call('PUT', '/me/a-voir/1', me)).statusCode).toBe(200);
    expect((await call('PUT', '/me/a-voir/2', me)).statusCode).toBe(200);

    const seen = await call('PUT', '/me/vus/1', me);
    expect(seen.statusCode).toBe(200);
    expect(seen.json()).toMatchObject({ film: { tmdbId: 1, seen: true } });
    // Twice is fine.
    expect((await call('PUT', '/me/vus/1', me)).statusCode).toBe(200);
    // A film not in « À voir » can be seen too.
    expect((await call('PUT', '/me/vus/4', me)).statusCode).toBe(200);

    await call('PUT', '/me/vus/4', me, { liked: true });
    const list = (await call('GET', '/me/vus', me)).json<{ films: SeenFilm[] }>();
    expect(list.films.map((f) => f.tmdbId).sort()).toEqual([1, 4]);
    const [last, first] = list.films as [SeenFilm, SeenFilm];
    // With what they are sorted by, and what I said of them.
    expect([last.tmdbId, last.liked, first.liked]).toEqual([4, true, null]);
    expect(first).toMatchObject({ seen: true, runtime: 95, voteAverage: null });
    expect(Date.parse(last.addedAt)).not.toBeNaN();
    expect(last.seenAt).toBe(last.addedAt);

    const page = (await call('GET', '/films/1', me)).json();
    expect(page).toMatchObject({ seen: true, inMyList: true, collectionIds: [] });
    expect((await call('GET', '/films/2', me)).json()).toMatchObject({ seen: false });

    const toSee = (await call('GET', '/me/a-voir', me)).json<{ films: ListedFilm[] }>();
    expect(toSee.films.map((f) => [f.tmdbId, f.seen])).toEqual([
      [2, false],
      [1, true],
    ]);
  });

  it('is personal: someone else has seen nothing', async () => {
    const me = await person();
    const other = await person();
    await call('PUT', '/me/vus/2', me);
    expect((await call('GET', '/me/vus', other)).json()).toEqual({ films: [] });
    expect((await call('GET', '/films/2', other)).json()).toMatchObject({ seen: false });
  });

  it('unmarks a film', async () => {
    const me = await person();
    await call('PUT', '/me/vus/2', me);
    expect((await call('DELETE', '/me/vus/2', me)).statusCode).toBe(204);
    expect((await call('DELETE', '/me/vus/2', me)).statusCode).toBe(204);
    expect((await call('GET', '/me/vus', me)).json()).toEqual({ films: [] });
  });

  it('refuses unknown, invalid and too old films, and says when TMDB is down', async () => {
    const minor = await person(16);
    expect((await call('PUT', '/me/vus/404', minor)).statusCode).toBe(404);
    expect((await call('PUT', '/me/vus/abc', minor)).statusCode).toBe(404);
    expect((await call('DELETE', '/me/vus/abc', minor)).statusCode).toBe(404);
    const old = await call('PUT', '/me/vus/3', minor);
    expect(old.statusCode).toBe(403);
    expect(old.json()).toMatchObject({ code: 'FILM_AGE_RESTRICTED' });
    down = true;
    try {
      // Film 4 may be cached by another test: ask one TMDB never gave.
      catalogue.set(5, movie(5));
      expect((await call('PUT', '/me/vus/5', minor)).statusCode).toBe(503);
    } finally {
      down = false;
    }
  });
});

describe('collections', () => {
  it('creates, lists by name, renames and deletes', async () => {
    const me = await person();
    const dvd = await newCollection(me, '  DVD   du   salon ');
    expect(dvd).toMatchObject({ name: 'DVD du salon', tmdbIds: [], previews: [] });
    const horror = await newCollection(me, 'Soirée horreur');
    await newCollection(me, 'apéro');

    const list = (await call('GET', '/me/collections', me)).json<{
      collections: CollectionSummary[];
    }>();
    expect(list.collections.map((c) => c.name)).toEqual([
      'apéro',
      'DVD du salon',
      'Soirée horreur',
    ]);

    const renamed = await call('PATCH', `/me/collections/${horror.id}`, me, { name: 'Frissons' });
    expect(renamed.statusCode).toBe(200);
    expect(renamed.json()).toEqual({ collection: { id: horror.id, name: 'Frissons' } });

    expect((await call('DELETE', `/me/collections/${dvd.id}`, me)).statusCode).toBe(204);
    expect((await call('DELETE', `/me/collections/${dvd.id}`, me)).statusCode).toBe(404);
    expect((await call('GET', `/me/collections/${dvd.id}`, me)).statusCode).toBe(404);
  });

  it('refuses empty, too long and duplicate names, whatever the case', async () => {
    const me = await person();
    for (const name of ['', '   ', 'x'.repeat(41)]) {
      const res = await call('POST', '/me/collections', me, { name });
      expect(res.statusCode).toBe(400);
      expect(res.json().message).toContain('40 caractères');
    }
    expect((await call('POST', '/me/collections', me, {})).statusCode).toBe(400);
    const dvd = await newCollection(me, 'DVD');
    const again = await call('POST', '/me/collections', me, { name: 'dvd' });
    expect(again.statusCode).toBe(409);
    expect(again.json()).toMatchObject({ code: 'COLLECTION_EXISTS' });
    const other = await newCollection(me, 'Blu-ray');
    expect(
      (await call('PATCH', `/me/collections/${other.id}`, me, { name: 'DVD' })).statusCode,
    ).toBe(409);
    expect((await call('PATCH', `/me/collections/${dvd.id}`, me, { name: '' })).statusCode).toBe(
      400,
    );
    // Someone else may use the same name.
    await newCollection(await person(), 'DVD');
  });

  it('refuses names nobody can read, keeps emojis', async () => {
    const me = await person();
    for (const name of ['a\u0000b', '\u200b\u200b', '\u202Elive', '\ud800']) {
      const res = await call('POST', '/me/collections', me, { name });
      expect(res.statusCode).toBe(400);
    }
    const res = await call('POST', '/me/collections', me, { name: 'Soirée 👨‍👩‍👧 & co' });
    expect(res.statusCode).toBe(201);
  });

  it(`holds ${MAX_LISTED_FILMS} films in all, so one account cannot exhaust the server`, async () => {
    const me = await person();
    const box = (await call('POST', '/me/collections', me, { name: 'Pleine' })).json().collection;
    const other = (await call('POST', '/me/collections', me, { name: 'Autre' })).json().collection;
    await call('PUT', `/me/collections/${box.id}/films/1`, me);
    await fillMovies();
    await database.db.insert(schema.collectionItem).values(
      Array.from({ length: MAX_LISTED_FILMS - 1 }, (_, i) => ({
        collectionId: box.id as string,
        tmdbId: 100_000 + i,
      })),
    );
    await call('PUT', '/me/a-voir/1', me);
    for (const [method, url, body] of [
      ['PUT', `/me/collections/${other.id}/films/1`, undefined],
      ['POST', `/me/collections/${other.id}/films`, { tmdbIds: [1] }],
      ['POST', '/me/collections', { name: 'Une de plus', tmdbIds: [1] }],
    ] as const) {
      const res = await call(method, url, me, body);
      expect(res.statusCode, `${method} ${url}`).toBe(409);
      expect(res.json()).toMatchObject({ code: 'COLLECTIONS_FULL' });
    }
    const boxes = (await call('GET', '/me/collections', me)).json()
      .collections as CollectionSummary[];
    expect(boxes.find((b) => b.id === box.id)?.previews).toHaveLength(BOX_PREVIEWS);
    // Already there: nothing to add, nothing to refuse.
    expect((await call('PUT', `/me/collections/${box.id}/films/1`, me)).statusCode).toBe(200);
  });

  it(`stops « À voir » at ${MAX_LISTED_FILMS} films`, async () => {
    const me = await person();
    await call('PUT', '/me/a-voir/1', me);
    const [space] = await database.db
      .select({ id: schema.space.id })
      .from(schema.space)
      .innerJoin(schema.user, eq(schema.user.id, schema.space.ownerId))
      .where(eq(schema.user.username, `shelf${counter}`));
    await fillMovies();
    await database.db.insert(schema.libraryItem).values(
      Array.from({ length: MAX_LISTED_FILMS - 1 }, (_, i) => ({
        spaceId: space!.id,
        tmdbId: 100_000 + i,
      })),
    );
    const res = await call('PUT', '/me/a-voir/2', me);
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ code: 'LIST_FULL' });
    expect((await call('PUT', '/me/a-voir/1', me)).statusCode).toBe(200);
  });

  it(`stops at ${MAX_COLLECTIONS} collections`, async () => {
    const me = await person();
    // Filled straight in the database: 50 requests would hit the rate limit.
    const [space] = await database.db
      .select({ id: schema.space.id, ownerId: schema.space.ownerId })
      .from(schema.space)
      .innerJoin(schema.user, eq(schema.user.id, schema.space.ownerId))
      .where(eq(schema.user.username, `shelf${counter}`));
    await database.db.insert(schema.collection).values(
      Array.from({ length: MAX_COLLECTIONS }, (_, i) => ({
        spaceId: space!.id,
        name: `Boîte ${i}`,
        createdBy: space!.ownerId,
      })),
    );
    const res = await call('POST', '/me/collections', me, { name: 'Une de trop' });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ code: 'COLLECTION_LIMIT' });
  });

  it('holds films, newest first, seen or not, even outside « À voir »', async () => {
    const me = await person();
    const box = await newCollection(me, 'Doudous');
    expect((await call('PUT', `/me/collections/${box.id}/films/1`, me)).statusCode).toBe(200);
    expect((await call('PUT', `/me/collections/${box.id}/films/2`, me)).statusCode).toBe(200);
    expect((await call('PUT', `/me/collections/${box.id}/films/2`, me)).statusCode).toBe(200);
    await call('PUT', '/me/vus/1', me);

    const opened = (await call('GET', `/me/collections/${box.id}`, me)).json<{
      collection: { name: string };
      films: ListedFilm[];
    }>();
    expect(opened.collection.name).toBe('Doudous');
    expect(opened.films.map((f) => [f.tmdbId, f.seen])).toEqual([
      [2, false],
      [1, true],
    ]);
    const list = (await call('GET', '/me/collections', me)).json<{
      collections: CollectionSummary[];
    }>();
    expect(list.collections[0]?.tmdbIds).toEqual([2, 1]);
    // The pictures drawn on the box, in the same order.
    expect(list.collections[0]?.previews.map((f) => f.tmdbId)).toEqual([2, 1]);
    expect(Object.keys(list.collections[0]!.previews[0]!).sort()).toEqual(['posterPath', 'tmdbId']);
    expect((await call('GET', '/films/2', me)).json()).toMatchObject({ collectionIds: [box.id] });

    expect((await call('DELETE', `/me/collections/${box.id}/films/2`, me)).statusCode).toBe(204);
    const after = (await call('GET', `/me/collections/${box.id}`, me)).json<{
      films: ListedFilm[];
    }>();
    expect(after.films.map((f) => f.tmdbId)).toEqual([1]);
    // Deleting the box keeps the films elsewhere.
    expect((await call('DELETE', `/me/collections/${box.id}`, me)).statusCode).toBe(204);
    expect((await call('GET', '/me/vus', me)).json().films).toHaveLength(1);
  });

  it('keeps age limits and unknown films out', async () => {
    const minor = await person(16);
    const box = await newCollection(minor, 'Mes films');
    expect((await call('PUT', `/me/collections/${box.id}/films/3`, minor)).statusCode).toBe(403);
    expect((await call('PUT', `/me/collections/${box.id}/films/404`, minor)).statusCode).toBe(404);
    expect((await call('PUT', `/me/collections/${box.id}/films/abc`, minor)).statusCode).toBe(404);
  });

  it('files several films of « À voir » at once, in the order asked', async () => {
    const me = await person();
    for (const id of [1, 2, 4]) await call('PUT', `/me/a-voir/${id}`, me);
    // 3 is not in the list, 2 comes twice.
    const made = await call('POST', '/me/collections', me, { name: 'Vrac', tmdbIds: [2, 3, 1, 2] });
    expect(made.statusCode).toBe(201);
    const { collection } = made.json<{ collection: CollectionSummary }>();
    expect(collection.tmdbIds).toEqual([2, 1]);
    expect(collection.previews.map((f) => f.tmdbId)).toEqual([2, 1]);

    const add = (tmdbIds: unknown) =>
      call('POST', `/me/collections/${collection.id}/films`, me, { tmdbIds });
    expect((await add([1, 4])).json()).toEqual({ tmdbIds: [4] });
    expect((await add([1])).json()).toEqual({ tmdbIds: [] });
    expect((await add([3])).json()).toEqual({ tmdbIds: [] });
    expect((await add([])).json()).toEqual({ tmdbIds: [] });
    const opened = (await call('GET', `/me/collections/${collection.id}`, me)).json<{
      films: ListedFilm[];
    }>();
    // What the list can be sorted by comes with each film.
    expect(opened.films.map((f) => f.tmdbId)).toEqual([4, 2, 1]);
    expect(opened.films[1]).toMatchObject({ runtime: 80, addedAt: expect.any(String) });

    const tooMany = Array.from({ length: MAX_FILED_AT_ONCE + 1 }, (_, i) => i + 1);
    for (const wrong of [tooMany, ['x'], undefined])
      expect((await add(wrong)).statusCode).toBe(400);
    expect(
      (await call('POST', '/me/collections', me, { name: 'Trop', tmdbIds: tooMany })).statusCode,
    ).toBe(400);
    expect(
      (await call('POST', '/me/collections/nope/films', me, { tmdbIds: [1] })).statusCode,
    ).toBe(404);
  });

  it('never lets anyone read or change another person’s collection', async () => {
    const owner = await person();
    const intruder = await person();
    const box = await newCollection(owner, 'Privé');
    await call('PUT', `/me/collections/${box.id}/films/1`, owner);
    const id = box.id;
    for (const [method, url, payload] of [
      ['GET', `/me/collections/${id}`, undefined],
      ['PATCH', `/me/collections/${id}`, { name: 'À moi' }],
      ['DELETE', `/me/collections/${id}`, undefined],
      ['PUT', `/me/collections/${id}/films/2`, undefined],
      ['DELETE', `/me/collections/${id}/films/1`, undefined],
    ] as const) {
      const res = await call(method, url, intruder, payload);
      expect(res.statusCode, `${method} ${url}`).toBe(404);
      expect(res.json()).toMatchObject({ code: 'COLLECTION_NOT_FOUND' });
    }
    expect((await call('GET', '/me/collections', intruder)).json()).toEqual({ collections: [] });
    const still = (await call('GET', `/me/collections/${id}`, owner)).json<{
      collection: { name: string };
      films: ListedFilm[];
    }>();
    expect(still.collection.name).toBe('Privé');
    expect(still.films.map((f) => f.tmdbId)).toEqual([1]);
  });

  it('answers 404 for ids that are not collection ids', async () => {
    const me = await person();
    for (const [method, url] of [
      ['GET', '/me/collections/nope'],
      ['PATCH', '/me/collections/nope'],
      ['DELETE', '/me/collections/nope'],
      ['PUT', '/me/collections/nope/films/1'],
      ['DELETE', '/me/collections/nope/films/1'],
    ] as const) {
      const res = await call(method, url, me, method === 'PATCH' ? { name: 'x' } : undefined);
      expect(res.statusCode, `${method} ${url}`).toBe(404);
    }
  });
});

describe('automatic categories', () => {
  it('sorts the films still to see, leaving seen ones out', async () => {
    const me = await person();
    for (const id of [1, 2, 4]) await call('PUT', `/me/a-voir/${id}`, me);
    await call('PUT', '/me/vus/4', me);
    const { categories } = (await call('GET', '/me/categories', me)).json<{
      categories: AutoBox[];
    }>();
    const find = (key: string) => categories.find((c) => c.key === key)?.tmdbIds;
    expect(find('genre:27')).toEqual([1]);
    expect(find('type:animation')).toEqual([2]);
    expect(find('epoque:1980')).toEqual([1]);
    expect(find('langue:ja')).toEqual([2]);
    expect(find('realisateur:6767')?.sort()).toEqual([1, 2]);
    expect(find('classification:TP')).toEqual([2]);
    expect(categories.some((c) => c.tmdbIds.includes(4))).toBe(false);
    // The pictures drawn on each box.
    expect(categories.find((c) => c.key === 'genre:27')?.previews).toEqual([
      { tmdbId: 1, posterPath: null },
    ]);
  });

  it('is empty for an empty shelf', async () => {
    expect((await call('GET', '/me/categories', await person())).json()).toEqual({
      categories: [],
    });
  });
});
