import type { FastifyInstance } from 'fastify';
import { and, eq, inArray, schema } from '@spinema/db';
import type { MachineFilm, MachineSetup, NowShowing } from '@spinema/shared';
import { idParams, summary, summaryColumns, type FilmContext, type MovieRow } from './films';

const machineColumns = {
  ...summaryColumns,
  runtime: schema.movie.runtime,
  genres: schema.movie.genres,
};
type MachineRow = Pick<MovieRow, keyof typeof machineColumns>;

/**
 * The slot machine of my personal space (PLAN.md step 6). The draw itself runs on the phone with
 * the shared logic (packages/shared/src/draw.ts); the API gives it the films to draw from and
 * keeps « À l'affiche ».
 */
export async function registerMachine(app: FastifyInstance, context: FilmContext) {
  const { db, member, notFound, visibleFilm } = context;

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
        ...summary(row),
        seen: seenIds.has(row.tmdbId),
        runtime: row.runtime,
        genres: row.genres,
        inMyList,
        collectionIds,
      })),
    };
    return body;
  });

  // --- « À l'affiche »: one film per space. ---

  app.get('/me/a-l-affiche', async (request, reply) => {
    const user = await member(request, reply);
    if (!user) return reply;
    const [row] = await db
      .select({ movie: schema.movie, acceptedAt: schema.nowShowing.acceptedAt })
      .from(schema.nowShowing)
      .innerJoin(schema.movie, eq(schema.movie.tmdbId, schema.nowShowing.tmdbId))
      .where(eq(schema.nowShowing.spaceId, user.spaceId));
    const nowShowing: NowShowing | null = row
      ? { film: summary(row.movie), acceptedAt: row.acceptedAt.toISOString() }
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
    const nowShowing: NowShowing = { film: summary(film), acceptedAt: acceptedAt.toISOString() };
    return { nowShowing };
  });

  app.delete('/me/a-l-affiche', async (request, reply) => {
    const user = await member(request, reply);
    if (!user) return reply;
    await db.delete(schema.nowShowing).where(eq(schema.nowShowing.spaceId, user.spaceId));
    return reply.status(204).send();
  });
}
