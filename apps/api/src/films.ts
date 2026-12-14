import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { Database } from '@spinema/db';
import { and, desc, eq, inArray, schema } from '@spinema/db';
import {
  ageOn,
  canSee,
  frenchCertification,
  genreNames,
  type Film,
  type FilmSearch,
  type FilmSummary,
} from '@spinema/shared';
import { fail, sessionUser } from './accounts';
import type { Auth } from './auth';
import { TmdbUnavailable, type Tmdb, type TmdbMovie } from './tmdb';

/** A cached film is asked again to TMDB after a week (titles, posters, trailers change). */
export const FILM_FRESH_MS = 7 * 24 * 60 * 60 * 1000;
/** TMDB calls at once when a search brings films the cache does not know yet. */
const PARALLEL_FETCHES = 6;

type MovieRow = typeof schema.movie.$inferSelect;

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

/** A TMDB film as stored in the cache. */
export function toRow(movie: TmdbMovie, refreshedAt: Date): MovieRow {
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
    refreshedAt,
  };
}

const summary = (row: MovieRow): FilmSummary => ({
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

const idParams = z.object({ tmdbId: z.coerce.number().int().positive().max(2_147_483_647) });
const searchQuery = z.object({
  q: z.string().trim().min(1).max(100),
  page: z.coerce.number().int().min(1).max(50).default(1),
});

/** Search, film page and my « À voir » list (PLAN.md step 4). */
export async function registerFilms(app: FastifyInstance, deps: FilmsDeps) {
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

  async function inMyList(spaceId: string, tmdbId: number) {
    const [row] = await db
      .select({ id: schema.libraryItem.id })
      .from(schema.libraryItem)
      .where(and(eq(schema.libraryItem.spaceId, spaceId), eq(schema.libraryItem.tmdbId, tmdbId)));
    return Boolean(row);
  }

  app.get(
    '/films/search',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const query = searchQuery.safeParse(request.query);
      if (!query.success) return badRequest(reply, 'Tape un titre (100 caractères au plus).');
      const user = await member(request, reply);
      if (!user) return reply;
      const result = await withTmdb(reply, async () => {
        const found = await deps.tmdb.search(query.data.q, query.data.page);
        return { found, rows: await films.many(found.ids) };
      });
      if (!result.ok) return reply;
      const { found, rows } = result.value;
      const body: FilmSearch = {
        page: found.page,
        totalPages: found.totalPages,
        // A minor never sees what is above their age, nor unrated films (PLAN.md).
        results: rows.filter((row) => canSee(row.certification, user.age)).map(summary),
      };
      return body;
    },
  );

  app.get('/films/:tmdbId', async (request, reply) => {
    const params = idParams.safeParse(request.params);
    if (!params.success) return notFound(reply);
    const user = await member(request, reply);
    if (!user) return reply;
    const result = await withTmdb(reply, () => films.one(params.data.tmdbId));
    if (!result.ok) return reply;
    const row = result.value;
    if (!row) return notFound(reply);
    if (!canSee(row.certification, user.age)) return tooYoung(reply);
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
      directors: row.directors,
      cast: row.cast,
      trailerYoutubeKey: row.trailerYoutubeKey,
      inMyList: await inMyList(user.spaceId, row.tmdbId),
    };
    return film;
  });

  // --- My « À voir »: the films of my personal space. Only ever my own space. ---

  app.get('/me/a-voir', async (request, reply) => {
    const user = await member(request, reply);
    if (!user) return reply;
    const rows = await db
      .select({ movie: schema.movie, addedAt: schema.libraryItem.createdAt })
      .from(schema.libraryItem)
      .innerJoin(schema.movie, eq(schema.movie.tmdbId, schema.libraryItem.tmdbId))
      .where(eq(schema.libraryItem.spaceId, user.spaceId))
      .orderBy(desc(schema.libraryItem.createdAt));
    return {
      films: rows.map(({ movie, addedAt }) => ({
        ...summary(movie),
        addedAt: addedAt.toISOString(),
      })),
    };
  });

  app.put('/me/a-voir/:tmdbId', async (request, reply) => {
    const params = idParams.safeParse(request.params);
    if (!params.success) return notFound(reply);
    const user = await member(request, reply);
    if (!user) return reply;
    const result = await withTmdb(reply, () => films.one(params.data.tmdbId));
    if (!result.ok) return reply;
    const row = result.value;
    if (!row) return notFound(reply);
    if (!canSee(row.certification, user.age)) return tooYoung(reply);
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
