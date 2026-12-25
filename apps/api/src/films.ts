import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { Database } from '@spinema/db';
import { and, desc, eq, inArray, schema, sql } from '@spinema/db';
import {
  ageOn,
  allowedCertifications,
  canSee,
  DECADES,
  DISCOVER_LISTS,
  frenchCertification,
  GENRES,
  genreNames,
  type Certification,
  type DiscoverList,
  type Film,
  type FilmSearch,
  type FilmSummary,
  type ListedFilm,
  type MyFilmIds,
  type WatchKind,
  type WatchOffer,
} from '@spinema/shared';
import { fail, sessionUser } from './accounts';
import type { Auth } from './auth';
import {
  MAX_TMDB_PAGE,
  TmdbUnavailable,
  type DiscoverOptions,
  type FoundIds,
  type Tmdb,
  type TmdbCountryOffers,
  type TmdbMovie,
} from './tmdb';

/** A cached film is asked again to TMDB after a week (titles, posters, trailers change). */
export const FILM_FRESH_MS = 7 * 24 * 60 * 60 * 1000;
/** TMDB calls at once when a search brings films the cache does not know yet. */
const PARALLEL_FETCHES = 6;

export type MovieRow = typeof schema.movie.$inferSelect;

export interface FilmsDeps {
  auth: Auth;
  db: Database['db'];
  tmdb: Tmdb;
  now?: () => Date;
}

/** The trailer to show: YouTube, a trailer rather than a teaser, French first, official first. */
export function pickTrailer(videos: TmdbMovie['videos']['results']): string | null {
  const score = (v: (typeof videos)[number]) =>
    (v.type === 'Trailer' ? 4 : 0) + (v.iso_639_1 === 'fr' ? 2 : 0) + (v.official ? 1 : 0);
  const best = videos
    .filter((v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'))
    .sort((a, b) => score(b) - score(a))[0];
  return best?.key ?? null;
}

const OFFER_KINDS: [keyof TmdbCountryOffers, WatchKind][] = [
  ['flatrate', 'abonnement'],
  ['free', 'gratuit'],
  ['ads', 'pub'],
  ['rent', 'location'],
  ['buy', 'achat'],
];
/** Beyond this, the list helps nobody choose. */
const MAX_OFFERS = 12;

/** Each platform once, with every way it offers the film: subscriptions first, then the known ones. */
export function pickOffers(country: TmdbCountryOffers | undefined): WatchOffer[] {
  const byId = new Map<number, WatchOffer>();
  for (const [key, kind] of OFFER_KINDS) {
    const list = [...(country?.[key] ?? [])].sort(
      (a, b) => a.display_priority - b.display_priority,
    );
    for (const p of list) {
      const known = byId.get(p.provider_id);
      if (known) known.kinds.push(kind);
      else
        byId.set(p.provider_id, {
          id: p.provider_id,
          name: p.provider_name,
          logoPath: p.logo_path ?? null,
          kinds: [kind],
        });
    }
  }
  const offers = [...byId.values()];
  // « Netflix Standard with Ads » next to « Netflix »: the same platform for the person.
  const isPlanOf = (plan: WatchOffer, main: WatchOffer) =>
    plan.name.startsWith(`${main.name} `) && plan.kinds.every((k) => main.kinds.includes(k));
  return offers.filter((o) => !offers.some((other) => isPlanOf(o, other))).slice(0, MAX_OFFERS);
}

const REGIONS = new Intl.DisplayNames(['fr'], { type: 'region', fallback: 'none' });
/** French names of ISO country codes, the unknown ones left out. */
export const countryNames = (codes: string[]): string[] =>
  codes.flatMap((code) => (/^[A-Z]{2}$/.test(code) ? (REGIONS.of(code) ?? []) : []));

/** A TMDB film as stored in the cache. */
export function toRow(movie: TmdbMovie, refreshedAt: Date): MovieRow {
  const offers = movie['watch/providers'];
  const releaseDate = movie.release_date || null;
  return {
    tmdbId: movie.id,
    title: movie.title,
    originalTitle: movie.original_title,
    releaseDate,
    year: releaseDate ? Number(releaseDate.slice(0, 4)) : null,
    posterPath: movie.poster_path ?? null,
    backdropPath: movie.backdrop_path ?? null,
    runtime: movie.runtime || null,
    genres: movie.genres.map((g) => g.id),
    overview: movie.overview ?? '',
    voteAverage: movie.vote_average ?? null,
    originalLanguage: movie.original_language ?? null,
    countries: movie.production_countries.map((c) => c.iso_3166_1),
    directors: movie.credits.crew
      .filter((p) => p.job === 'Director')
      .map(({ id, name }) => ({ id, name })),
    cast: movie.credits.cast
      .slice(0, 8)
      .map(({ id, name, character }) => ({ id, name, character: character ?? '' })),
    certification: frenchCertification(movie.release_dates.results),
    trailerYoutubeKey: pickTrailer(movie.videos.results),
    watchOffers: offers ? pickOffers(offers.results.FR) : null,
    recommended: movie.recommendations?.results.map((r) => r.id) ?? null,
    refreshedAt,
  };
}

/** The columns of a film in a list: the rest (summary, actors…) weighs ten times more. */
export const summaryColumns = {
  tmdbId: schema.movie.tmdbId,
  title: schema.movie.title,
  originalTitle: schema.movie.originalTitle,
  year: schema.movie.year,
  posterPath: schema.movie.posterPath,
  certification: schema.movie.certification,
};
export type SummaryRow = Pick<MovieRow, keyof typeof summaryColumns>;

/**
 * Films one person may keep in « À voir », and in all their collections together. Far above real
 * use: the machine loads them all at once, and a huge list would exhaust the server's memory.
 */
export const MAX_LISTED_FILMS = 2000;

export const summary = (row: SummaryRow): FilmSummary => ({
  tmdbId: row.tmdbId,
  title: row.title,
  originalTitle: row.originalTitle,
  year: row.year,
  posterPath: row.posterPath,
  certification: row.certification,
});

/** Films from the cache, asking TMDB for the missing or old ones. */
export function createFilmCache({ db, tmdb, now = () => new Date() }: Omit<FilmsDeps, 'auth'>) {
  async function fetchAndStore(id: number): Promise<MovieRow | null> {
    const movie = await tmdb.movie(id);
    if (!movie) return null;
    const row = toRow(movie, now());
    await db
      .insert(schema.movie)
      .values(row)
      .onConflictDoUpdate({ target: schema.movie.tmdbId, set: row });
    return row;
  }

  /** The films with these ids, in the same order; unknown ones left out. */
  async function many(ids: number[]): Promise<MovieRow[]> {
    if (ids.length === 0) return [];
    const cached = await db.select().from(schema.movie).where(inArray(schema.movie.tmdbId, ids));
    const byId = new Map(cached.map((row) => [row.tmdbId, row]));
    const stale = ids.filter((id) => {
      const row = byId.get(id);
      return !row || now().getTime() - row.refreshedAt.getTime() > FILM_FRESH_MS;
    });
    for (let i = 0; i < stale.length; i += PARALLEL_FETCHES) {
      const batch = stale.slice(i, i + PARALLEL_FETCHES);
      const fetched = await Promise.allSettled(batch.map(fetchAndStore));
      fetched.forEach((result, j) => {
        const id = batch[j] as number;
        if (result.status === 'fulfilled') {
          if (result.value) byId.set(id, result.value);
          else byId.delete(id);
        } else if (!byId.has(id)) {
          // TMDB down and nothing cached: the whole request fails rather than lying.
          throw result.reason;
        }
        // TMDB down but cached: the old copy is better than nothing.
      });
    }
    return ids.flatMap((id) => {
      const row = byId.get(id);
      return row ? [row] : [];
    });
  }

  return { many, one: async (id: number) => (await many([id]))[0] ?? null };
}

export const idParams = z.object({ tmdbId: z.coerce.number().int().positive().max(2_147_483_647) });
const searchQuery = z.object({
  q: z.string().trim().min(1).max(100),
  page: z.coerce.number().int().min(1).max(50).default(1),
});
/** `35,80`: comedies or crime films. */
export const genreIds = z
  .string()
  .max(200)
  .transform((ids) => ids.split(',').map(Number))
  .refine((ids) => ids.every((id) => id in GENRES));
const discoverQuery = z.object({
  list: z.enum(DISCOVER_LISTS).default('populaires'),
  genres: genreIds.optional(),
  /** A single one: the app before V0.3. */
  genre: genreIds.optional(),
  decade: z.enum(DECADES.map((d) => d.key) as [string, ...string[]]).optional(),
  page: z.coerce.number().int().min(1).max(MAX_TMDB_PAGE).default(1),
});
/** One page of a shelf: this week's trends as they are, or the catalogue narrowed by TMDB. */
export function shelfPage(
  tmdb: Tmdb,
  list: DiscoverList,
  {
    page,
    highest,
    ...narrowed
  }: Omit<DiscoverOptions, 'sort' | 'maxCertification'> & {
    /** The highest certification to show. */
    highest: Certification;
  },
): Promise<FoundIds> {
  if (list === 'tendances') return tmdb.trending(page);
  return tmdb.discover({
    ...narrowed,
    page,
    sort: list === 'mieux-notes' ? 'top' : 'popular',
    // Only below -18: with a limit, TMDB leaves unrated films out too. Its code for our TP is U.
    maxCertification: highest === '18' ? undefined : highest === 'TP' ? 'U' : highest,
  });
}

/** What the film routes share: the cache, the signed-in member, the usual errors. */
export function createFilmContext(deps: FilmsDeps) {
  const { auth, db } = deps;
  const now = deps.now ?? (() => new Date());
  const films = createFilmCache(deps);

  /** Signed-in user with age and personal space, or undefined once a 401 is sent. */
  async function member(request: Parameters<typeof sessionUser>[1], reply: FastifyReply) {
    const user = await sessionUser(auth, request, reply);
    if (!user) return undefined;
    const [row] = await db
      .select({ birthDate: schema.user.birthDate, spaceId: schema.space.id })
      .from(schema.user)
      .innerJoin(
        schema.space,
        and(eq(schema.space.ownerId, schema.user.id), eq(schema.space.kind, 'personal')),
      )
      .where(eq(schema.user.id, user.id));
    if (!row) {
      await fail(reply, 401, 'UNAUTHORIZED', 'Connecte-toi pour continuer.');
      return undefined;
    }
    return { id: user.id, age: ageOn(row.birthDate, now()), spaceId: row.spaceId };
  }

  const unavailable = (reply: FastifyReply) =>
    fail(
      reply,
      503,
      'FILMS_UNAVAILABLE',
      'Le catalogue de films ne répond pas pour le moment. Réessaie dans un instant.',
    );
  const badRequest = (reply: FastifyReply, message: string) =>
    fail(reply, 400, 'INVALID_REQUEST', message);
  const notFound = (reply: FastifyReply) =>
    fail(reply, 404, 'FILM_NOT_FOUND', 'Ce film est introuvable.');
  const tooYoung = (reply: FastifyReply) =>
    fail(reply, 403, 'FILM_AGE_RESTRICTED', 'Ce film n’est pas disponible à ton âge.');

  /** Runs `work`, turning a TMDB outage into a 503. */
  async function withTmdb<T>(reply: FastifyReply, work: () => Promise<T>) {
    try {
      return { ok: true as const, value: await work() };
    } catch (error) {
      if (error instanceof TmdbUnavailable) {
        reply.log.warn({ err: error.message }, 'TMDB indisponible');
        await unavailable(reply);
        return { ok: false as const };
      }
      throw error;
    }
  }

  /**
   * The film with this id, cached, that this member may see; otherwise undefined once the error
   * (404, 403, 503) is sent.
   */
  async function visibleFilm(
    reply: FastifyReply,
    user: { age: number },
    tmdbId: number,
  ): Promise<MovieRow | undefined> {
    const result = await withTmdb(reply, () => films.one(tmdbId));
    if (!result.ok) return undefined;
    const row = result.value;
    if (!row) {
      await notFound(reply);
      return undefined;
    }
    if (!canSee(row.certification, user.age)) {
      await tooYoung(reply);
      return undefined;
    }
    return row;
  }

  return { db, now, films, member, badRequest, notFound, tooYoung, withTmdb, visibleFilm };
}
export type FilmContext = ReturnType<typeof createFilmContext>;

/** Search, film page and my « À voir » list (PLAN.md step 4). */
export async function registerFilms(app: FastifyInstance, context: FilmContext, tmdb: Tmdb) {
  const { db, films, member, badRequest, notFound, withTmdb, visibleFilm } = context;

  /** Whether this person saw the film, and liked it. */
  async function watchedBy(userId: string, tmdbId: number) {
    const [row] = await db
      .select({ liked: schema.watched.liked })
      .from(schema.watched)
      .where(and(eq(schema.watched.userId, userId), eq(schema.watched.tmdbId, tmdbId)));
    return row;
  }

  async function collectionsWith(spaceId: string, tmdbId: number) {
    const rows = await db
      .select({ id: schema.collection.id })
      .from(schema.collectionItem)
      .innerJoin(schema.collection, eq(schema.collection.id, schema.collectionItem.collectionId))
      .where(and(eq(schema.collection.spaceId, spaceId), eq(schema.collectionItem.tmdbId, tmdbId)));
    return rows.map((r) => r.id);
  }

  /** When the film joined this space's « À voir », or null. */
  async function listedAt(spaceId: string, tmdbId: number) {
    const [row] = await db
      .select({ at: schema.libraryItem.createdAt })
      .from(schema.libraryItem)
      .where(and(eq(schema.libraryItem.spaceId, spaceId), eq(schema.libraryItem.tmdbId, tmdbId)));
    return row?.at ?? null;
  }

  app.get(
    '/films/search',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const query = searchQuery.safeParse(request.query);
      if (!query.success) return badRequest(reply, 'Tape un titre (100 caractères au plus).');
      const user = await member(request, reply);
      if (!user) return reply;
      return listPage(reply, user.age, () => tmdb.search(query.data.q, query.data.page));
    },
  );

  /** One page of TMDB ids as film summaries, without what is too old for this person. */
  async function listPage(reply: FastifyReply, age: number, find: () => Promise<FoundIds>) {
    const result = await withTmdb(reply, async () => {
      const found = await find();
      return { found, rows: await films.many(found.ids) };
    });
    if (!result.ok) return reply;
    const { found, rows } = result.value;
    const body: FilmSearch = {
      page: found.page,
      totalPages: found.totalPages,
      // A minor never sees what is above their age, nor unrated films (PLAN.md).
      results: rows.filter((row) => canSee(row.certification, age)).map(summary),
    };
    return body;
  }

  // « Trouver » with nothing typed: this week's trends, or the catalogue by popularity or rating.
  app.get(
    '/films/discover',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const query = discoverQuery.safeParse(request.query);
      if (!query.success) return badRequest(reply, 'Ce rayon n’existe pas.');
      const user = await member(request, reply);
      if (!user) return reply;
      const { list, genre, genres = genre, decade, page } = query.data;
      const years = DECADES.find((d) => d.key === decade);
      // For a minor, TMDB already leaves out what is too old, so pages are not half empty.
      const highest = allowedCertifications(user.age).at(-1) as Certification;
      return listPage(reply, user.age, () =>
        shelfPage(tmdb, list, {
          page,
          highest,
          genres,
          fromYear: years?.from,
          toYear: years?.to,
        }),
      );
    },
  );

  app.get('/films/:tmdbId', async (request, reply) => {
    const params = idParams.safeParse(request.params);
    if (!params.success) return notFound(reply);
    const user = await member(request, reply);
    if (!user) return reply;
    const row = await visibleFilm(reply, user, params.data.tmdbId);
    if (!row) return reply;
    const [addedAt, watched, collectionIds] = await Promise.all([
      listedAt(user.spaceId, row.tmdbId),
      watchedBy(user.id, row.tmdbId),
      collectionsWith(user.spaceId, row.tmdbId),
    ]);
    const film: Film = {
      ...summary(row),
      releaseDate: row.releaseDate,
      backdropPath: row.backdropPath,
      runtime: row.runtime,
      genres: genreNames(row.genres),
      overview: row.overview,
      voteAverage: row.voteAverage,
      originalLanguage: row.originalLanguage,
      countries: row.countries,
      countryNames: countryNames(row.countries),
      directors: row.directors,
      cast: row.cast,
      trailerYoutubeKey: row.trailerYoutubeKey,
      watch: row.watchOffers,
      inMyList: addedAt !== null,
      addedAt: addedAt?.toISOString() ?? null,
      seen: watched !== undefined,
      liked: watched?.liked ?? null,
      collectionIds,
    };
    return film;
  });

  // Where my films are, for the corners of the posters in « Rechercher ».
  app.get('/me/films', async (request, reply) => {
    const user = await member(request, reply);
    if (!user) return reply;
    const [listed, watched] = await Promise.all([
      db
        .select({ tmdbId: schema.libraryItem.tmdbId })
        .from(schema.libraryItem)
        .where(eq(schema.libraryItem.spaceId, user.spaceId)),
      db
        .select({ tmdbId: schema.watched.tmdbId, liked: schema.watched.liked })
        .from(schema.watched)
        .where(eq(schema.watched.userId, user.id)),
    ]);
    const seen = new Set(watched.map((row) => row.tmdbId));
    const body: MyFilmIds = {
      toSee: listed.map((row) => row.tmdbId).filter((id) => !seen.has(id)),
      seen: [...seen],
      liked: watched.filter((row) => row.liked).map((row) => row.tmdbId),
    };
    return body;
  });

  // --- My « À voir »: the films of my personal space. Only ever my own space. ---

  app.get('/me/a-voir', async (request, reply) => {
    const user = await member(request, reply);
    if (!user) return reply;
    const rows = await db
      .select({
        movie: summaryColumns,
        runtime: schema.movie.runtime,
        voteAverage: schema.movie.voteAverage,
        addedAt: schema.libraryItem.createdAt,
        seenAt: schema.watched.watchedAt,
      })
      .from(schema.libraryItem)
      .innerJoin(schema.movie, eq(schema.movie.tmdbId, schema.libraryItem.tmdbId))
      .leftJoin(
        schema.watched,
        and(
          eq(schema.watched.tmdbId, schema.libraryItem.tmdbId),
          eq(schema.watched.userId, user.id),
        ),
      )
      .where(eq(schema.libraryItem.spaceId, user.spaceId))
      .orderBy(desc(schema.libraryItem.createdAt));
    return {
      films: rows.map(({ movie, runtime, voteAverage, addedAt, seenAt }): ListedFilm => ({
        ...summary(movie),
        runtime,
        voteAverage,
        addedAt: addedAt.toISOString(),
        seen: seenAt !== null,
      })),
    };
  });

  app.put('/me/a-voir/:tmdbId', async (request, reply) => {
    const params = idParams.safeParse(request.params);
    if (!params.success) return notFound(reply);
    const user = await member(request, reply);
    if (!user) return reply;
    const row = await visibleFilm(reply, user, params.data.tmdbId);
    if (!row) return reply;
    const [listed] = await db
      .select({
        count: sql<number>`count(*)::int`,
        already: sql<boolean>`coalesce(bool_or(${schema.libraryItem.tmdbId} = ${row.tmdbId}), false)`,
      })
      .from(schema.libraryItem)
      .where(eq(schema.libraryItem.spaceId, user.spaceId));
    if (listed && listed.count >= MAX_LISTED_FILMS && !listed.already)
      return fail(
        reply,
        409,
        'LIST_FULL',
        `Ta liste « À voir » est pleine (${MAX_LISTED_FILMS} films) : retires-en avant d’en ajouter.`,
      );
    await db.transaction(async (tx) => {
      const [item] = await tx
        .insert(schema.libraryItem)
        .values({ spaceId: user.spaceId, tmdbId: row.tmdbId })
        .onConflictDoUpdate({
          target: [schema.libraryItem.spaceId, schema.libraryItem.tmdbId],
          set: { tmdbId: row.tmdbId },
        })
        .returning({ id: schema.libraryItem.id });
      await tx
        .insert(schema.libraryAdder)
        .values({ libraryItemId: (item as { id: string }).id, userId: user.id })
        .onConflictDoNothing();
    });
    return { film: summary(row) };
  });

  app.delete('/me/a-voir/:tmdbId', async (request, reply) => {
    const params = idParams.safeParse(request.params);
    if (!params.success) return notFound(reply);
    const user = await member(request, reply);
    if (!user) return reply;
    await db
      .delete(schema.libraryItem)
      .where(
        and(
          eq(schema.libraryItem.spaceId, user.spaceId),
          eq(schema.libraryItem.tmdbId, params.data.tmdbId),
        ),
      );
    return reply.status(204).send();
  });
}
