import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import { and, desc, eq, inArray, schema, sql } from '@spinema/db';
import {
  autoCategories,
  BOX_PREVIEWS,
  MAX_FILED_AT_ONCE,
  type AutoBox,
  type CollectionSummary,
  type ListedFilm,
  type SeenFilm,
  type ShelfFilm,
} from '@spinema/shared';
import { fail } from './accounts';
import {
  idParams,
  MAX_LISTED_FILMS,
  summary,
  summaryColumns,
  type FilmContext,
  type SummaryRow,
} from './films';

/** Collections one person may have in a space. */
export const MAX_COLLECTIONS = 50;
export const COLLECTION_NAME_MAX = 40;

const TOO_MANY = `Choisis des films de ta liste, ${MAX_FILED_AT_ONCE} au plus à la fois.`;

const collectionParams = z.object({ id: z.string().uuid() });
const collectionFilmParams = collectionParams.extend(idParams.shape);
/**
 * A name one can read: something visible, no control character (PostgreSQL refuses some) and
 * nothing that turns the text around. Emojis are fine.
 */
const READABLE = /^(?=.*[\p{L}\p{N}\p{P}\p{S}])[^\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069]*$/u;
const collectionBody = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(COLLECTION_NAME_MAX)
    .transform((s) => s.replace(/\s+/g, ' '))
    .refine((s) => READABLE.test(s)),
});
/** Films of my « À voir » to file, the first one on top. */
const filmsBody = z.object({
  tmdbIds: z.array(idParams.shape.tmdbId).max(MAX_FILED_AT_ONCE),
});

/** « J'ai aimé » (true), « Pas pour moi » (false) or nothing to say; left out, it stays as it was. */
const seenBody = z.object({ liked: z.boolean().nullable().optional() });

const categoryColumns = {
  tmdbId: schema.movie.tmdbId,
  genres: schema.movie.genres,
  runtime: schema.movie.runtime,
  year: schema.movie.year,
  originalLanguage: schema.movie.originalLanguage,
  directors: schema.movie.directors,
  voteAverage: schema.movie.voteAverage,
  certification: schema.movie.certification,
  posterPath: schema.movie.posterPath,
};

const shelfFilm = (row: SummaryRow, seen: boolean): ShelfFilm => ({ ...summary(row), seen });

/**
 * Seen films, collections and automatic categories of my personal space (PLAN.md step 5).
 * Every collection is looked up inside the signed-in person's own space: another space's id is a
 * 404, never a 403, so ids cannot be probed.
 */
export async function registerShelf(app: FastifyInstance, context: FilmContext) {
  const { db, now, member, badRequest, notFound, visibleFilm } = context;

  const collectionNotFound = (reply: FastifyReply) =>
    fail(reply, 404, 'COLLECTION_NOT_FOUND', 'Ce carton est introuvable.');
  const badName = (reply: FastifyReply) =>
    badRequest(reply, `Donne un nom au carton (${COLLECTION_NAME_MAX} caractères au plus).`);
  const nameTaken = (reply: FastifyReply) =>
    fail(reply, 409, 'COLLECTION_EXISTS', 'Tu as déjà un carton à ce nom.');

  /** The collection if it is in this space. */
  async function ownCollection(spaceId: string, id: string) {
    const [row] = await db
      .select()
      .from(schema.collection)
      .where(and(eq(schema.collection.id, id), eq(schema.collection.spaceId, spaceId)));
    return row;
  }

  /** Ids of the films among `ids` that this person has seen. */
  async function seenAmong(userId: string, ids: number[]) {
    if (ids.length === 0) return new Set<number>();
    const rows = await db
      .select({ tmdbId: schema.watched.tmdbId })
      .from(schema.watched)
      .where(and(eq(schema.watched.userId, userId), inArray(schema.watched.tmdbId, ids)));
    return new Set(rows.map((r) => r.tmdbId));
  }

  /** Films in all the collections of a space, each as many times as it is filed. */
  async function boxedCount(spaceId: string) {
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.collectionItem)
      .innerJoin(schema.collection, eq(schema.collection.id, schema.collectionItem.collectionId))
      .where(eq(schema.collection.spaceId, spaceId));
    return row?.n ?? 0;
  }
  const boxesFull = (reply: FastifyReply) =>
    fail(
      reply,
      409,
      'COLLECTIONS_FULL',
      `Tes cartons sont pleins (${MAX_LISTED_FILMS} films en tout) : retires-en avant d’en ajouter.`,
    );

  /**
   * Those of `ids` in the « À voir » of the space, in the order asked. Their age was checked when
   * they joined it, and TMDB has nothing more to say: many can be filed at once.
   */
  async function listedAmong(spaceId: string, ids: number[]) {
    if (ids.length === 0) return [];
    const rows = await db
      .select({ tmdbId: schema.movie.tmdbId, posterPath: schema.movie.posterPath })
      .from(schema.libraryItem)
      .innerJoin(schema.movie, eq(schema.movie.tmdbId, schema.libraryItem.tmdbId))
      .where(and(eq(schema.libraryItem.spaceId, spaceId), inArray(schema.libraryItem.tmdbId, ids)));
    const byId = new Map(rows.map((r) => [r.tmdbId, r]));
    return [...new Set(ids)].flatMap((id) => byId.get(id) ?? []);
  }
  /** One millisecond apart, so they keep the order asked. */
  const itemsOf = (collectionId: string, films: { tmdbId: number }[]) => {
    const at = now().getTime();
    return films.map(({ tmdbId }, i) => ({
      collectionId,
      tmdbId,
      addedAt: new Date(at - i),
    }));
  };

  const isUniqueViolation = (error: unknown) =>
    typeof error === 'object' &&
    error !== null &&
    ((error as { code?: string }).code === '23505' ||
      (error as { cause?: { code?: string } }).cause?.code === '23505');

  // --- Seen films: one yes per person, the same in every space. ---

  app.get('/me/vus', async (request, reply) => {
    const user = await member(request, reply);
    if (!user) return reply;
    const rows = await db
      .select({
        movie: summaryColumns,
        runtime: schema.movie.runtime,
        voteAverage: schema.movie.voteAverage,
        seenAt: schema.watched.watchedAt,
        liked: schema.watched.liked,
      })
      .from(schema.watched)
      .innerJoin(schema.movie, eq(schema.movie.tmdbId, schema.watched.tmdbId))
      .where(eq(schema.watched.userId, user.id))
      .orderBy(desc(schema.watched.watchedAt));
    return {
      films: rows.map(({ movie, seenAt, ...rest }): SeenFilm => ({
        ...shelfFilm(movie, true),
        ...rest,
        addedAt: seenAt.toISOString(),
        seenAt: seenAt.toISOString(),
      })),
    };
  });

  app.put('/me/vus/:tmdbId', async (request, reply) => {
    const params = idParams.safeParse(request.params);
    if (!params.success) return notFound(reply);
    const body = seenBody.safeParse(request.body ?? {});
    if (!body.success) return badRequest(reply, 'Dis si tu as aimé ce film ou non.');
    const user = await member(request, reply);
    if (!user) return reply;
    const row = await visibleFilm(reply, user, params.data.tmdbId);
    if (!row) return reply;
    const { liked } = body.data;
    const seen = db.insert(schema.watched).values({ userId: user.id, tmdbId: row.tmdbId, liked });
    await (liked === undefined
      ? seen.onConflictDoNothing()
      : seen.onConflictDoUpdate({
          target: [schema.watched.userId, schema.watched.tmdbId],
          set: { liked },
        }));
    // Seen: it leaves my « À l'affiche » (PLAN.md « Résultat »).
    await db
      .delete(schema.nowShowing)
      .where(
        and(eq(schema.nowShowing.spaceId, user.spaceId), eq(schema.nowShowing.tmdbId, row.tmdbId)),
      );
    return { film: shelfFilm(row, true) };
  });

  app.delete('/me/vus/:tmdbId', async (request, reply) => {
    const params = idParams.safeParse(request.params);
    if (!params.success) return notFound(reply);
    const user = await member(request, reply);
    if (!user) return reply;
    await db
      .delete(schema.watched)
      .where(
        and(eq(schema.watched.userId, user.id), eq(schema.watched.tmdbId, params.data.tmdbId)),
      );
    return reply.status(204).send();
  });

  // --- Collections of my personal space. ---

  app.get('/me/collections', async (request, reply) => {
    const user = await member(request, reply);
    if (!user) return reply;
    const collections = await db
      .select({ id: schema.collection.id, name: schema.collection.name })
      .from(schema.collection)
      .where(eq(schema.collection.spaceId, user.spaceId))
      .orderBy(sql`lower(${schema.collection.name})`);
    const items = collections.length
      ? await db
          .select({
            collectionId: schema.collectionItem.collectionId,
            tmdbId: schema.collectionItem.tmdbId,
            posterPath: schema.movie.posterPath,
          })
          .from(schema.collectionItem)
          .innerJoin(schema.movie, eq(schema.movie.tmdbId, schema.collectionItem.tmdbId))
          .where(
            inArray(
              schema.collectionItem.collectionId,
              collections.map((c) => c.id),
            ),
          )
          .orderBy(desc(schema.collectionItem.addedAt))
      : [];
    const body: { collections: CollectionSummary[] } = {
      collections: collections.map((c) => {
        const films = items.filter((i) => i.collectionId === c.id);
        return {
          ...c,
          tmdbIds: films.map((i) => i.tmdbId),
          previews: films
            .slice(0, BOX_PREVIEWS)
            .map(({ tmdbId, posterPath }) => ({ tmdbId, posterPath })),
        };
      }),
    };
    return body;
  });

  app.post('/me/collections', async (request, reply) => {
    const body = collectionBody.safeParse(request.body);
    if (!body.success) return badName(reply);
    // Films to start with, optional: the app before V0.2 only sends a name.
    const start = filmsBody.partial().safeParse(request.body);
    if (!start.success) return badRequest(reply, TOO_MANY);
    const user = await member(request, reply);
    if (!user) return reply;
    const [count] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.collection)
      .where(eq(schema.collection.spaceId, user.spaceId));
    if ((count?.n ?? 0) >= MAX_COLLECTIONS)
      return fail(
        reply,
        409,
        'COLLECTION_LIMIT',
        `Tu as déjà ${MAX_COLLECTIONS} cartons : jettes-en un avant d’en créer un autre.`,
      );
    const films = await listedAmong(user.spaceId, start.data.tmdbIds ?? []);
    if (films.length > 0 && (await boxedCount(user.spaceId)) + films.length > MAX_LISTED_FILMS)
      return boxesFull(reply);
    try {
      const created = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(schema.collection)
          .values({ spaceId: user.spaceId, name: body.data.name, createdBy: user.id })
          .returning({ id: schema.collection.id, name: schema.collection.name });
        const box = row as { id: string; name: string };
        if (films.length > 0) await tx.insert(schema.collectionItem).values(itemsOf(box.id, films));
        return box;
      });
      const collection: CollectionSummary = {
        ...created,
        tmdbIds: films.map((f) => f.tmdbId),
        previews: films.slice(0, BOX_PREVIEWS),
      };
      return reply.status(201).send({ collection });
    } catch (error) {
      if (isUniqueViolation(error)) return nameTaken(reply);
      throw error;
    }
  });

  app.patch('/me/collections/:id', async (request, reply) => {
    const params = collectionParams.safeParse(request.params);
    if (!params.success) return collectionNotFound(reply);
    const body = collectionBody.safeParse(request.body);
    if (!body.success) return badName(reply);
    const user = await member(request, reply);
    if (!user) return reply;
    try {
      const [renamed] = await db
        .update(schema.collection)
        .set({ name: body.data.name })
        .where(
          and(
            eq(schema.collection.id, params.data.id),
            eq(schema.collection.spaceId, user.spaceId),
          ),
        )
        .returning({ id: schema.collection.id, name: schema.collection.name });
      if (!renamed) return collectionNotFound(reply);
      return { collection: renamed };
    } catch (error) {
      if (isUniqueViolation(error)) return nameTaken(reply);
      throw error;
    }
  });

  app.delete('/me/collections/:id', async (request, reply) => {
    const params = collectionParams.safeParse(request.params);
    if (!params.success) return collectionNotFound(reply);
    const user = await member(request, reply);
    if (!user) return reply;
    const deleted = await db
      .delete(schema.collection)
      .where(
        and(eq(schema.collection.id, params.data.id), eq(schema.collection.spaceId, user.spaceId)),
      )
      .returning({ id: schema.collection.id });
    if (deleted.length === 0) return collectionNotFound(reply);
    return reply.status(204).send();
  });

  app.get('/me/collections/:id', async (request, reply) => {
    const params = collectionParams.safeParse(request.params);
    if (!params.success) return collectionNotFound(reply);
    const user = await member(request, reply);
    if (!user) return reply;
    const collection = await ownCollection(user.spaceId, params.data.id);
    if (!collection) return collectionNotFound(reply);
    const rows = await db
      .select({
        movie: summaryColumns,
        runtime: schema.movie.runtime,
        voteAverage: schema.movie.voteAverage,
        addedAt: schema.collectionItem.addedAt,
      })
      .from(schema.collectionItem)
      .innerJoin(schema.movie, eq(schema.movie.tmdbId, schema.collectionItem.tmdbId))
      .where(eq(schema.collectionItem.collectionId, collection.id))
      .orderBy(desc(schema.collectionItem.addedAt));
    const seen = await seenAmong(
      user.id,
      rows.map((r) => r.movie.tmdbId),
    );
    return {
      collection: { id: collection.id, name: collection.name },
      films: rows.map(({ movie, runtime, voteAverage, addedAt }): ListedFilm => ({
        ...shelfFilm(movie, seen.has(movie.tmdbId)),
        runtime,
        voteAverage,
        addedAt: addedAt.toISOString(),
      })),
    };
  });

  /** Several films of my « À voir » at once; any other id is left out. */
  app.post('/me/collections/:id/films', async (request, reply) => {
    const params = collectionParams.safeParse(request.params);
    if (!params.success) return collectionNotFound(reply);
    const body = filmsBody.safeParse(request.body);
    if (!body.success) return badRequest(reply, TOO_MANY);
    const user = await member(request, reply);
    if (!user) return reply;
    const collection = await ownCollection(user.spaceId, params.data.id);
    if (!collection) return collectionNotFound(reply);
    const films = await listedAmong(user.spaceId, body.data.tmdbIds);
    if (films.length === 0) return { tmdbIds: [] };
    const inside = await db
      .select({ tmdbId: schema.collectionItem.tmdbId })
      .from(schema.collectionItem)
      .where(eq(schema.collectionItem.collectionId, collection.id));
    const already = new Set(inside.map((i) => i.tmdbId));
    const fresh = films.filter((f) => !already.has(f.tmdbId));
    if (fresh.length === 0) return { tmdbIds: [] };
    if ((await boxedCount(user.spaceId)) + fresh.length > MAX_LISTED_FILMS) return boxesFull(reply);
    await db
      .insert(schema.collectionItem)
      .values(itemsOf(collection.id, fresh))
      .onConflictDoNothing();
    return { tmdbIds: fresh.map((f) => f.tmdbId) };
  });

  app.put('/me/collections/:id/films/:tmdbId', async (request, reply) => {
    const params = collectionFilmParams.safeParse(request.params);
    if (!params.success) return collectionNotFound(reply);
    const user = await member(request, reply);
    if (!user) return reply;
    const collection = await ownCollection(user.spaceId, params.data.id);
    if (!collection) return collectionNotFound(reply);
    const row = await visibleFilm(reply, user, params.data.tmdbId);
    if (!row) return reply;
    const [boxed] = await db
      .select({
        count: sql<number>`count(*)::int`,
        already: sql<boolean>`coalesce(bool_or(${schema.collectionItem.collectionId} = ${collection.id} and ${schema.collectionItem.tmdbId} = ${row.tmdbId}), false)`,
      })
      .from(schema.collectionItem)
      .innerJoin(schema.collection, eq(schema.collection.id, schema.collectionItem.collectionId))
      .where(eq(schema.collection.spaceId, user.spaceId));
    if (boxed && boxed.count >= MAX_LISTED_FILMS && !boxed.already) return boxesFull(reply);
    await db
      .insert(schema.collectionItem)
      .values({ collectionId: collection.id, tmdbId: row.tmdbId })
      .onConflictDoNothing();
    return { film: summary(row) };
  });

  app.delete('/me/collections/:id/films/:tmdbId', async (request, reply) => {
    const params = collectionFilmParams.safeParse(request.params);
    if (!params.success) return collectionNotFound(reply);
    const user = await member(request, reply);
    if (!user) return reply;
    const collection = await ownCollection(user.spaceId, params.data.id);
    if (!collection) return collectionNotFound(reply);
    await db
      .delete(schema.collectionItem)
      .where(
        and(
          eq(schema.collectionItem.collectionId, collection.id),
          eq(schema.collectionItem.tmdbId, params.data.tmdbId),
        ),
      );
    return reply.status(204).send();
  });

  // --- Automatic categories of the films still to see in my « À voir ». ---

  app.get('/me/categories', async (request, reply) => {
    const user = await member(request, reply);
    if (!user) return reply;
    const rows = await db
      .select({ movie: categoryColumns, seenAt: schema.watched.watchedAt })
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
    const toSee = rows.filter((r) => r.seenAt === null).map((r) => r.movie);
    const posters = new Map(toSee.map((f) => [f.tmdbId, f.posterPath]));
    const body: { categories: AutoBox[] } = {
      categories: autoCategories(toSee, now()).map((category) => ({
        ...category,
        previews: category.tmdbIds
          .slice(0, BOX_PREVIEWS)
          .map((tmdbId) => ({ tmdbId, posterPath: posters.get(tmdbId) ?? null })),
      })),
    };
    return body;
  });
}
