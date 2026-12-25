import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { createDb, eq, schema, type Database } from '@spinema/db';
import { createAuth } from './auth';
import {
  countryNames,
  FILM_FRESH_MS,
  createFilmCache,
  pickOffers,
  pickTrailer,
  toRow,
} from './films';
import { buildServer, type ServerDeps } from './server';
import {
  TmdbUnavailable,
  movieSchema,
  type DiscoverOptions,
  type Tmdb,
  type TmdbMovie,
} from './tmdb';

// Film routes against a real PostgreSQL, with a fake TMDB.
let container: StartedPostgreSqlContainer;
let database: Database;

const movie = (id: number, extra: Record<string, unknown> = {}): TmdbMovie =>
  movieSchema.parse({ id, title: `Film ${id}`, original_title: `Movie ${id}`, ...extra });
const rated = (certification: string, country = 'FR') => ({
  release_dates: { results: [{ iso_3166_1: country, release_dates: [{ certification }] }] },
});

const catalogue = new Map<number, TmdbMovie>([
  [
    1,
    movie(1, {
      title: 'Coraline',
      release_date: '2009-02-05',
      poster_path: '/coraline.jpg',
      genres: [{ id: 16 }, { id: 14 }],
      production_countries: [{ iso_3166_1: 'US' }],
      credits: {
        crew: [
          { id: 7, name: 'Henry Selick', job: 'Director' },
          { id: 8, name: 'Quelqu’un', job: 'Producer' },
        ],
        cast: [{ id: 9, name: 'Dakota Fanning', character: 'Coraline' }],
      },
      videos: {
        results: [{ key: 'fr-trailer', site: 'YouTube', type: 'Trailer', iso_639_1: 'fr' }],
      },
      runtime: 100,
      vote_average: 7.9,
      'watch/providers': {
        results: {
          FR: { flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg' }] },
        },
      },
      ...rated('TP'),
    }),
  ],
  [2, movie(2, { ...rated('16') })],
  [3, movie(3, { ...rated('R', 'US') })],
  [4, movie(4)], // not rated
]);

let down = false;
const calls = { search: 0, movie: 0 };
let lastDiscover: DiscoverOptions | null = null;
const tmdb: Tmdb = {
  async trending(page) {
    if (down) throw new TmdbUnavailable('down');
    return { page, totalPages: 2, ids: [2, 1] };
  },
  async discover(options) {
    lastDiscover = options;
    if (down) throw new TmdbUnavailable('down');
    return { page: options.page, totalPages: 500, ids: [1, 2, 3, 4] };
  },
  async search(query) {
    calls.search += 1;
    if (down) throw new TmdbUnavailable('down');
    return { page: 1, totalPages: 1, ids: query === 'tout' ? [1, 2, 3, 4, 404] : [1] };
  },
  async movie(id) {
    calls.movie += 1;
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

/** `null`: no TMDB client at all, as without a key. */
async function server(withTmdb: Tmdb | null = tmdb) {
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
  const { app } = await buildServer({
    env: { ...env, CORS_ORIGINS: [...env.CORS_ORIGINS] } as ServerDeps['env'],
    pingDb: async () => true,
    accounts: { auth, db: database.db },
    tmdb: withTmdb ?? undefined,
  });
  return app;
}

type App = Awaited<ReturnType<typeof server>>;
let app: App;
let counter = 0;
const year = new Date().getUTCFullYear();

async function person(age = 30) {
  counter += 1;
  const user = {
    email: `film${counter}@example.test`,
    password: 'un mot de passe assez long',
    name: `Film${counter}`,
    username: `film${counter}`,
    // Born on 1 January: `age` years old for the whole current year.
    birthDate: `${year - age}-01-01`,
  };
  const res = await app.inject({ method: 'POST', url: '/api/auth/sign-up/email', payload: user });
  expect(res.statusCode).toBe(200);
  const raw = res.headers['set-cookie'];
  const list = Array.isArray(raw) ? raw : [String(raw)];
  return list.map((c) => c.split(';')[0]).join('; ');
}

const get = (url: string, cookie?: string) =>
  app.inject({ method: 'GET', url, headers: cookie ? { cookie } : {} });

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:17-alpine').start();
  database = createDb(container.getConnectionUri());
  await database.migrate();
  app = await server();
}, 120_000);

afterAll(async () => {
  await app?.close();
  await database?.close();
  await container?.stop();
});

beforeEach(() => {
  down = false;
});

describe('film data', () => {
  it('keeps the directors, the first actors, the certification and the best trailer', () => {
    const row = toRow(catalogue.get(1)!, new Date(0));
    expect(row).toMatchObject({
      title: 'Coraline',
      year: 2009,
      genres: [16, 14],
      countries: ['US'],
      directors: [{ id: 7, name: 'Henry Selick' }],
      cast: [{ id: 9, name: 'Dakota Fanning', character: 'Coraline' }],
      certification: 'TP',
      trailerYoutubeKey: 'fr-trailer',
    });
    expect(toRow(movie(5, { release_date: '' }), new Date(0))).toMatchObject({
      releaseDate: null,
      year: null,
      overview: '',
      certification: null,
      trailerYoutubeKey: null,
    });
  });

  it('prefers a French official trailer on YouTube, then a teaser', () => {
    const v = (key: string, extra: Record<string, unknown>) => ({
      key,
      site: 'YouTube',
      type: 'Trailer',
      official: false,
      iso_639_1: 'en',
      ...extra,
    });
    expect(
      pickTrailer([
        v('vimeo', { site: 'Vimeo', iso_639_1: 'fr' }),
        v('clip', { type: 'Clip', iso_639_1: 'fr' }),
        v('teaser-fr', { type: 'Teaser', iso_639_1: 'fr' }),
        v('en', {}),
        v('fr', { iso_639_1: 'fr' }),
        v('fr-official', { iso_639_1: 'fr', official: true }),
      ]),
    ).toBe('fr-official');
    expect(pickTrailer([v('teaser', { type: 'Teaser' })])).toBe('teaser');
    expect(pickTrailer([])).toBeNull();
  });
});

describe('where to watch', () => {
  const offer = (id: number, name: string, display_priority = 1) => ({
    provider_id: id,
    provider_name: name,
    logo_path: id === 3 ? null : `/${id}.jpg`,
    display_priority,
  });
  const none = { flatrate: [], free: [], ads: [], rent: [], buy: [] };

  it('names each platform once, subscriptions first, with all its ways', () => {
    const offers = pickOffers({
      ...none,
      flatrate: [offer(1, 'Canal+', 9), offer(8, 'Netflix', 2)],
      rent: [offer(2, 'Apple TV'), offer(3, 'Orange VOD')],
      buy: [offer(2, 'Apple TV')],
    });
    expect(offers).toEqual([
      { id: 8, name: 'Netflix', logoPath: '/8.jpg', kinds: ['abonnement'] },
      { id: 1, name: 'Canal+', logoPath: '/1.jpg', kinds: ['abonnement'] },
      { id: 2, name: 'Apple TV', logoPath: '/2.jpg', kinds: ['location', 'achat'] },
      { id: 3, name: 'Orange VOD', logoPath: null, kinds: ['location'] },
    ]);
    expect(pickOffers(undefined)).toEqual([]);
  });

  it('drops the plans of a platform already there, not another service of the same brand', () => {
    const offers = pickOffers({
      ...none,
      flatrate: [
        offer(8, 'Netflix'),
        offer(1796, 'Netflix Standard with Ads'),
        offer(350, 'Apple TV Plus'),
      ],
      rent: [offer(2, 'Apple TV')],
    });
    expect(offers.map((o) => o.name)).toEqual(['Netflix', 'Apple TV Plus', 'Apple TV']);
  });

  it('writes countries in French, without the unknown ones', () => {
    expect(countryNames(['US', 'FR', 'JP', 'XC', 'us', ''])).toEqual([
      'États-Unis',
      'France',
      'Japon',
    ]);
  });
});

describe('film cache', () => {
  it('asks TMDB once a week, and keeps the old copy when TMDB is down', async () => {
    let clock = new Date('2030-01-01T00:00:00Z');
    const cache = createFilmCache({ db: database.db, tmdb, now: () => clock });
    await database.db.delete(schema.movie).where(eq(schema.movie.tmdbId, 2));
    const before = calls.movie;
    expect((await cache.one(2))?.certification).toBe('16');
    expect(await cache.one(2)).toBeTruthy();
    expect(calls.movie - before).toBe(1);
    clock = new Date(clock.getTime() + FILM_FRESH_MS + 1);
    down = true;
    expect((await cache.one(2))?.title).toBe('Film 2');
    down = false;
    expect(await cache.one(404)).toBeNull();
    expect(await cache.many([])).toEqual([]);
    down = true;
    await expect(cache.one(4)).rejects.toBeInstanceOf(TmdbUnavailable);
  });
});

describe('search and film page', () => {
  it('needs a session, and a title', async () => {
    expect((await get('/films/search?q=coraline')).statusCode).toBe(401);
    expect((await get('/films/1')).statusCode).toBe(401);
    expect((await get('/me/a-voir')).statusCode).toBe(401);
    const cookie = await person();
    const empty = await get('/films/search?q=%20', cookie);
    expect(empty.statusCode).toBe(400);
    expect(empty.json().code).toBe('INVALID_REQUEST');
    expect((await get(`/films/search?q=${'x'.repeat(101)}`, cookie)).statusCode).toBe(400);
  });

  it('finds films with their certification; an adult sees them all', async () => {
    const cookie = await person(30);
    const res = await get('/films/search?q=tout', cookie);
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toMatchObject({ page: 1, totalPages: 1 });
    expect(body.results.map((f: { tmdbId: number }) => f.tmdbId)).toEqual([1, 2, 3, 4]);
    expect(body.results[0]).toEqual({
      tmdbId: 1,
      title: 'Coraline',
      originalTitle: 'Movie 1',
      year: 2009,
      posterPath: '/coraline.jpg',
      certification: 'TP',
    });
  });

  it('hides from a minor what is above their age, and unrated films', async () => {
    const cookie = await person(15);
    const res = await get('/films/search?q=tout', cookie);
    // 2 is -16, 3 is R (-16), 4 is not rated.
    expect(res.json().results.map((f: { tmdbId: number }) => f.tmdbId)).toEqual([1]);
    const page = await get('/films/2', cookie);
    expect(page.statusCode).toBe(403);
    expect(page.json().code).toBe('FILM_AGE_RESTRICTED');
    expect(
      (await app.inject({ method: 'PUT', url: '/me/a-voir/4', headers: { cookie } })).statusCode,
    ).toBe(403);
  });

  it('gives the whole film page', async () => {
    const cookie = await person();
    const res = await get('/films/1', cookie);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      title: 'Coraline',
      genres: ['Animation', 'Fantastique'],
      directors: [{ name: 'Henry Selick' }],
      trailerYoutubeKey: 'fr-trailer',
      countries: ['US'],
      countryNames: ['États-Unis'],
      watch: [{ id: 8, name: 'Netflix', logoPath: '/n.jpg', kinds: ['abonnement'] }],
      inMyList: false,
      addedAt: null,
    });
    expect((await get('/films/404', cookie)).statusCode).toBe(404);
    expect((await get('/films/abc', cookie)).statusCode).toBe(404);
  });

  it('answers 503 in French when TMDB is down or has no key', async () => {
    const cookie = await person();
    down = true;
    const res = await get('/films/search?q=coraline', cookie);
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({
      code: 'FILMS_UNAVAILABLE',
      message: 'Le catalogue de films ne répond pas pour le moment. Réessaie dans un instant.',
    });
    expect((await get('/films/999', cookie)).statusCode).toBe(503);
    expect(
      (await app.inject({ method: 'PUT', url: '/me/a-voir/999', headers: { cookie } })).statusCode,
    ).toBe(503);
    down = false;
    const noKey = await server(null);
    const other = await noKey.inject({
      method: 'GET',
      url: '/films/search?q=x',
      headers: { cookie },
    });
    expect(other.statusCode).toBe(503);
    await noKey.close();
  });
});

describe('discover', () => {
  const ids = (res: { json: () => { results: { tmdbId: number }[] } }) =>
    res.json().results.map((f) => f.tmdbId);

  it('needs a session and a real shelf', async () => {
    expect((await get('/films/discover')).statusCode).toBe(401);
    const cookie = await person();
    for (const query of ['list=nope', 'genre=1', 'genre=x', 'decade=1960', 'page=0', 'page=501'])
      expect((await get(`/films/discover?${query}`, cookie)).statusCode).toBe(400);
  });

  it('gives this week’s trends', async () => {
    const cookie = await person();
    const res = await get('/films/discover?list=tendances&page=2', cookie);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ page: 2, totalPages: 2 });
    expect(ids(res)).toEqual([2, 1]);
  });

  it('sorts by popularity or rating, by genre and decade', async () => {
    const cookie = await person(30);
    const res = await get('/films/discover', cookie);
    expect(ids(res)).toEqual([1, 2, 3, 4]);
    expect(lastDiscover).toEqual({
      page: 1,
      sort: 'popular',
      genres: undefined,
      fromYear: undefined,
      toYear: undefined,
      maxCertification: undefined,
    });
    await get('/films/discover?list=mieux-notes&genre=27&decade=1990&page=3', cookie);
    expect(lastDiscover).toMatchObject({
      page: 3,
      sort: 'top',
      genres: [27],
      fromYear: 1990,
      toYear: 1999,
    });
    await get('/films/discover?genres=27,35', cookie);
    expect(lastDiscover).toMatchObject({ page: 1, sort: 'popular', genres: [27, 35] });
    await get('/films/discover?decade=avant-1970', cookie);
    expect(lastDiscover).toMatchObject({ fromYear: null, toYear: 1969 });
  });

  it('keeps a minor away from what is above their age, at TMDB and here', async () => {
    const cookie = await person(15);
    const res = await get('/films/discover', cookie);
    expect(lastDiscover?.maxCertification).toBe('12');
    expect(ids(res)).toEqual([1]);
    expect(ids(await get('/films/discover?list=tendances', cookie))).toEqual([1]);
  });

  it('answers 503 when TMDB is down', async () => {
    const cookie = await person();
    down = true;
    expect((await get('/films/discover?list=tendances', cookie)).statusCode).toBe(503);
    down = false;
  });
});

describe('my « À voir »', () => {
  const put = (id: number | string, cookie: string) =>
    app.inject({ method: 'PUT', url: `/me/a-voir/${id}`, headers: { cookie } });
  const del = (id: number | string, cookie: string) =>
    app.inject({ method: 'DELETE', url: `/me/a-voir/${id}`, headers: { cookie } });
  const list = async (cookie: string) =>
    (await get('/me/a-voir', cookie)).json().films.map((f: { tmdbId: number }) => f.tmdbId);

  it('adds, lists (newest first), removes; adding twice keeps one', async () => {
    const cookie = await person();
    expect(await list(cookie)).toEqual([]);
    const added = await put(1, cookie);
    expect(added.statusCode).toBe(200);
    expect(added.json().film.title).toBe('Coraline');
    expect((await put(1, cookie)).statusCode).toBe(200);
    await put(2, cookie);
    expect(await list(cookie)).toEqual([2, 1]);
    expect((await get('/films/1', cookie)).json()).toMatchObject({
      inMyList: true,
      addedAt: expect.stringMatching(/^\d{4}-/),
    });
    expect((await del(1, cookie)).statusCode).toBe(204);
    expect((await del(1, cookie)).statusCode).toBe(204);
    expect(await list(cookie)).toEqual([2]);
    await put(1, cookie);
    // What the list is sorted by.
    expect((await get('/me/a-voir', cookie)).json().films[0]).toMatchObject({
      tmdbId: 1,
      runtime: 100,
      voteAverage: expect.closeTo(7.9),
      year: 2009,
      addedAt: expect.stringMatching(/^\d{4}-/),
    });
  });

  it('is private: someone else neither sees nor changes my list', async () => {
    const lou = await person();
    const lea = await person();
    await put(1, lou);
    expect(await list(lea)).toEqual([]);
    expect((await get('/films/1', lea)).json().inMyList).toBe(false);
    await del(1, lea);
    expect(await list(lou)).toEqual([1]);
  });

  it('refuses unknown films and bad ids', async () => {
    const cookie = await person();
    expect((await put(404, cookie)).json().code).toBe('FILM_NOT_FOUND');
    expect((await put('abc', cookie)).statusCode).toBe(404);
    expect((await put(0, cookie)).statusCode).toBe(404);
    expect((await del('abc', cookie)).statusCode).toBe(404);
  });

  it('records who added the film, and goes away with the account', async () => {
    const cookie = await person();
    await put(1, cookie);
    const me = (await get('/me', cookie)).json();
    const adders = await database.db
      .select()
      .from(schema.libraryAdder)
      .where(eq(schema.libraryAdder.userId, me.id));
    expect(adders).toHaveLength(1);
    await database.db.delete(schema.user).where(eq(schema.user.id, me.id));
    const items = await database.db
      .select()
      .from(schema.libraryItem)
      .where(eq(schema.libraryItem.spaceId, me.personalSpaceId));
    expect(items).toHaveLength(0);
  });
});
