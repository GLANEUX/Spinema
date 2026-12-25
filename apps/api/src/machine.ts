import { randomInt } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { and, eq, inArray, schema } from '@spinema/db';
import {
  certificationsUpTo,
  CERTIFICATIONS,
  DISCOVER_LISTS,
  filterPool,
  GENRES,
  type Certification,
  type MachineFilm,
  type MachineSetup,
  type NowShowing,
  type ScreenFilm,
} from '@spinema/shared';
import {
  idParams,
  shelfPage,
  summary,
  summaryColumns,
  type FilmContext,
  type MovieRow,
} from './films';
import type { Tmdb } from './tmdb';

const machineColumns = {
  ...summaryColumns,
  backdropPath: schema.movie.backdropPath,
  runtime: schema.movie.runtime,
  genres: schema.movie.genres,
};
type MachineRow = Pick<MovieRow, keyof typeof machineColumns>;

const onScreen = (row: MachineRow): ScreenFilm => ({
  ...summary(row),
  backdropPath: row.backdropPath,
  runtime: row.runtime,
  genres: row.genres,
});

/** « Surprise » draws among the first pages of a shelf, taken at random: 200 films or so. */
const SURPRISE_PAGES = 10;
/** Films to draw from: enough for a few « Un autre ». */
const SURPRISE_FILMS = 20;
/** Pages looked through for them, when the filters leave little of each. */
const SURPRISE_TRIES = 4;

const surpriseQuery = z.object({
  list: z.enum(DISCOVER_LISTS).default('tendances'),
  /** `35,80`: comedies and crime films. */
  genres: z
    .string()
    .max(200)
    .transform((ids) => ids.split(',').map(Number))
    .refine((ids) => ids.every((id) => id in GENRES))
    .optional(),
  maxRuntime: z.coerce.number().int().min(1).max(600).optional(),
  maxCertification: z.enum(CERTIFICATIONS).default('18'),
});

/**
 * The slot machine of my personal space (PLAN.md step 6). The draw itself runs on the phone with
 * the shared logic (packages/shared/src/draw.ts); the API gives it the films to draw from and
 * keeps « À l'affiche ».
 */
export async function registerMachine(app: FastifyInstance, context: FilmContext, tmdb: Tmdb) {
  const { db, films: cache, member, badRequest, notFound, withTmdb, visibleFilm } = context;

  app.get('/me/machine', async (request, reply) => {
    const user = await member(request, reply);
    if (!user) return reply;
    const [listed, boxed] = await Promise.all([
      db
        .select({ movie: machineColumns })
        .from(schema.libraryItem)
        .innerJoin(schema.movie, eq(schema.movie.tmdbId, schema.libraryItem.tmdbId))
        .where(eq(schema.libraryItem.spaceId, user.spaceId)),
      db
        .select({ movie: machineColumns, collectionId: schema.collectionItem.collectionId })
        .from(schema.collectionItem)
        .innerJoin(schema.collection, eq(schema.collection.id, schema.collectionItem.collectionId))
        .innerJoin(schema.movie, eq(schema.movie.tmdbId, schema.collectionItem.tmdbId))
        .where(eq(schema.collection.spaceId, user.spaceId)),
    ]);
    const films = new Map<
      number,
      { row: MachineRow; inMyList: boolean; collectionIds: string[] }
    >();
    for (const { movie } of listed)
      films.set(movie.tmdbId, { row: movie, inMyList: true, collectionIds: [] });
    for (const { movie, collectionId } of boxed) {
      const entry = films.get(movie.tmdbId) ?? { row: movie, inMyList: false, collectionIds: [] };
      entry.collectionIds.push(collectionId);
      films.set(movie.tmdbId, entry);
    }
    const ids = [...films.keys()];
    const seen = ids.length
      ? await db
          .select({ tmdbId: schema.watched.tmdbId })
          .from(schema.watched)
          .where(and(eq(schema.watched.userId, user.id), inArray(schema.watched.tmdbId, ids)))
      : [];
    const seenIds = new Set(seen.map((s) => s.tmdbId));
    const body: MachineSetup = {
      age: user.age,
      films: [...films.values()].map(({ row, inMyList, collectionIds }): MachineFilm => ({
        ...onScreen(row),
        seen: seenIds.has(row.tmdbId),
        inMyList,
        collectionIds,
      })),
    };
    return body;
  });

  /** The films this person already has: to see, in a box or seen. */
  async function knownFilms(user: { id: string; spaceId: string }) {
    const lists = await Promise.all([
      db
        .select({ tmdbId: schema.libraryItem.tmdbId })
        .from(schema.libraryItem)
        .where(eq(schema.libraryItem.spaceId, user.spaceId)),
      db
        .select({ tmdbId: schema.collectionItem.tmdbId })
        .from(schema.collectionItem)
        .innerJoin(schema.collection, eq(schema.collection.id, schema.collectionItem.collectionId))
        .where(eq(schema.collection.spaceId, user.spaceId)),
      db
        .select({ tmdbId: schema.watched.tmdbId })
        .from(schema.watched)
        .where(eq(schema.watched.userId, user.id)),
    ]);
    return new Set(lists.flat().map((row) => row.tmdbId));
  }

  // « Surprise »: films from outside my list, for the phone to draw from.
  app.get(
    '/me/machine/surprise',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const query = surpriseQuery.safeParse(request.query);
      if (!query.success) return badRequest(reply, 'La machine ne connaît pas ces réglages.');
      const user = await member(request, reply);
      if (!user) return reply;
      const { list, genres = [], maxRuntime, maxCertification } = query.data;
      const certifications = certificationsUpTo(maxCertification, user.age);
      const highest = certifications.at(-1) as Certification;
      const known = await knownFilms(user);
      const look = (page: number) => shelfPage(tmdb, list, { page, highest, genres, maxRuntime });

      const result = await withTmdb(reply, async () => {
        const first = await look(1);
        const pages = Array.from(
          { length: Math.min(first.totalPages, SURPRISE_PAGES) },
          (_, i) => i + 1,
        );
        const pool = new Map<number, MovieRow>();
        for (let i = 0; i < SURPRISE_TRIES && pages.length > 0; i += 1) {
          const page = pages.splice(randomInt(pages.length), 1)[0] as number;
          const found = page === 1 ? first : await look(page);
          const rows = await cache.many(found.ids.filter((id) => !known.has(id) && !pool.has(id)));
          // Trends come as they are, and a film TMDB let through may still be too old for me.
          const kept = filterPool(
            rows.map((row) => ({ ...row, seenBy: [] })),
            [{ userId: user.id, age: user.age }],
            {
              certifications,
              genres,
              maxRuntime: maxRuntime ?? null,
              includeSeenBy: [],
              excluded: [],
            },
          );
          for (const row of kept) pool.set(row.tmdbId, row);
          if (pool.size >= SURPRISE_FILMS) break;
        }
        return [...pool.values()];
      });
      if (!result.ok) return reply;
      const body: { films: MachineFilm[] } = {
        films: result.value.map((row) => ({
          ...onScreen(row),
          seen: false,
          inMyList: false,
          collectionIds: [],
        })),
      };
      return body;
    },
  );

  // --- « À l'affiche »: one film per space. ---

  app.get('/me/a-l-affiche', async (request, reply) => {
    const user = await member(request, reply);
    if (!user) return reply;
    const [row] = await db
      .select({ movie: machineColumns, acceptedAt: schema.nowShowing.acceptedAt })
      .from(schema.nowShowing)
      .innerJoin(schema.movie, eq(schema.movie.tmdbId, schema.nowShowing.tmdbId))
      .where(eq(schema.nowShowing.spaceId, user.spaceId));
    const nowShowing: NowShowing | null = row
      ? { film: onScreen(row.movie), acceptedAt: row.acceptedAt.toISOString() }
      : null;
    return { nowShowing };
  });

  app.put('/me/a-l-affiche/:tmdbId', async (request, reply) => {
    const params = idParams.safeParse(request.params);
    if (!params.success) return notFound(reply);
    const user = await member(request, reply);
    if (!user) return reply;
    const film = await visibleFilm(reply, user, params.data.tmdbId);
    if (!film) return reply;
    const acceptedAt = new Date();
    // Accepting another film replaces the one showing (the app asks first).
    await db
      .insert(schema.nowShowing)
      .values({ spaceId: user.spaceId, tmdbId: film.tmdbId, acceptedAt })
      .onConflictDoUpdate({
        target: schema.nowShowing.spaceId,
        set: { tmdbId: film.tmdbId, acceptedAt },
      });
    const nowShowing: NowShowing = { film: onScreen(film), acceptedAt: acceptedAt.toISOString() };
    return { nowShowing };
  });

  app.delete('/me/a-l-affiche', async (request, reply) => {
    const user = await member(request, reply);
    if (!user) return reply;
    await db.delete(schema.nowShowing).where(eq(schema.nowShowing.spaceId, user.spaceId));
    return reply.status(204).send();
  });
}
