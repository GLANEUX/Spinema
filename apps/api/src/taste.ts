import type { FastifyInstance } from 'fastify';
import { and, desc, eq, isNull, schema } from '@spinema/db';
import { canSee, type ForYou, type ForYouGroup } from '@spinema/shared';
import { idParams, summary, type FilmContext } from './films';

/**
 * « Pour toi »: films TMDB recommends after those one liked or wants to see. Nothing is learnt
 * elsewhere, and nothing leaves the server: TMDB is only asked about films, never about people.
 */

/** Films liked or to see before there is something to go by. */
export const MIN_TASTES = 3;
/** The latest of each kind say enough, and each may cost a call to TMDB. */
const SEEDS = 12;
/** Reasons on the page, and films under each: two rows of three. */
const GROUPS = 6;
const GROUP_FILMS = 6;
/** Looked at for them: some may be unrated, or above my age. */
const GROUP_TRIES = 9;
/** « Dans le même esprit », under a film's page. */
const CLOSE_FILMS = 12;

/** A film one said something about, and those that go with it. */
export interface Seed {
  tmdbId: number;
  title: string;
  kind: 'aime' | 'a-voir' | 'pas-pour-moi';
  recommended: number[];
}
const WEIGHT: Record<Seed['kind'], number> = { aime: 2, 'a-voir': 1, 'pas-pour-moi': -2 };

/** What speaks for each recommended film: the more films lead to it, the better. */
function scores(seeds: readonly Seed[], known: ReadonlySet<number>): Map<number, number> {
  const score = new Map<number, number>();
  for (const { kind, recommended } of seeds)
    for (const id of new Set(recommended))
      if (!known.has(id)) score.set(id, (score.get(id) ?? 0) + WEIGHT[kind]);
  return score;
}

/** Every film worth recommending, the best first; what goes with a disliked film sinks. */
export function recommendedTo(seeds: readonly Seed[], known: ReadonlySet<number>): number[] {
  return [...scores(seeds, known)]
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
}

/** The same films, each once, under the film that led there first. */
export function groupsFor(
  seeds: readonly Seed[],
  known: ReadonlySet<number>,
): { seed: Seed; ids: number[] }[] {
  const score = scores(seeds, known);
  const worth = (id: number) => score.get(id) ?? 0;
  const taken = new Set<number>();
  const groups: { seed: Seed; ids: number[] }[] = [];
  for (const seed of seeds) {
    if (groups.length === GROUPS) break;
    if (seed.kind === 'pas-pour-moi') continue;
    const ids = [...new Set(seed.recommended)]
      .filter((id) => worth(id) > 0 && !taken.has(id))
      .sort((a, b) => worth(b) - worth(a))
      .slice(0, GROUP_TRIES);
    for (const id of ids) taken.add(id);
    if (ids.length > 0) groups.push({ seed, ids });
  }
  return groups;
}

export type Taste = ReturnType<typeof createTaste>;

export function createTaste({ db, films }: FilmContext) {
  /** The films this person already has: to see, in a box or seen. */
  async function knownFilms(user: { id: string; spaceId: string }): Promise<Set<number>> {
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

  /** What this person said, the latest first, one film liked then one to see. */
  async function of(user: { id: string; spaceId: string }) {
    const rated = (liked: boolean) =>
      db
        .select({ tmdbId: schema.watched.tmdbId })
        .from(schema.watched)
        .where(and(eq(schema.watched.userId, user.id), eq(schema.watched.liked, liked)))
        .orderBy(desc(schema.watched.watchedAt))
        .limit(SEEDS);
    const [liked, disliked, toSee] = await Promise.all([
      rated(true),
      rated(false),
      db
        .select({ tmdbId: schema.libraryItem.tmdbId })
        .from(schema.libraryItem)
        .leftJoin(
          schema.watched,
          and(
            eq(schema.watched.tmdbId, schema.libraryItem.tmdbId),
            eq(schema.watched.userId, user.id),
          ),
        )
        .where(and(eq(schema.libraryItem.spaceId, user.spaceId), isNull(schema.watched.tmdbId)))
        .orderBy(desc(schema.libraryItem.createdAt))
        .limit(SEEDS),
    ]);
    const missing = Math.max(0, MIN_TASTES - liked.length - toSee.length);
    if (missing > 0) return { missing, seeds: [] };

    const kinds = new Map<number, Seed['kind']>();
    for (let i = 0; i < SEEDS; i += 1) {
      if (liked[i]) kinds.set(liked[i]!.tmdbId, 'aime');
      if (toSee[i]) kinds.set(toSee[i]!.tmdbId, 'a-voir');
    }
    for (const { tmdbId } of disliked) kinds.set(tmdbId, 'pas-pour-moi');
    const rows = await films.many([...kinds.keys()]);
    const seeds = rows.map(({ tmdbId, title, recommended }): Seed => ({
      tmdbId,
      title,
      kind: kinds.get(tmdbId) as Seed['kind'],
      recommended: recommended ?? [],
    }));
    return { missing, seeds };
  }

  return { knownFilms, of };
}

export async function registerTaste(app: FastifyInstance, context: FilmContext, taste: Taste) {
  const { db, films, member, notFound, withTmdb, visibleFilm } = context;
  const limited = { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } };

  app.get('/me/pour-toi', limited, async (request, reply) => {
    const user = await member(request, reply);
    if (!user) return reply;
    const result = await withTmdb(reply, async (): Promise<ForYou> => {
      const { missing, seeds } = await taste.of(user);
      const found = groupsFor(seeds, await taste.knownFilms(user));
      const rows = new Map(
        (await films.many(found.flatMap((g) => g.ids))).map((row) => [row.tmdbId, row]),
      );
      const groups = found.map(({ seed, ids }): ForYouGroup => ({
        because: seed.kind as ForYouGroup['because'],
        film: { tmdbId: seed.tmdbId, title: seed.title },
        films: ids
          .flatMap((id) => rows.get(id) ?? [])
          .filter((row) => canSee(row.certification, user.age))
          .slice(0, GROUP_FILMS)
          .map(summary),
      }));
      return { missing, groups: groups.filter((g) => g.films.length > 0) };
    });
    return result.ok ? result.value : reply;
  });

  // « Dans le même esprit », without what this person has seen.
  app.get('/films/:tmdbId/proches', limited, async (request, reply) => {
    const params = idParams.safeParse(request.params);
    if (!params.success) return notFound(reply);
    const user = await member(request, reply);
    if (!user) return reply;
    const film = await visibleFilm(reply, user, params.data.tmdbId);
    if (!film) return reply;
    const watched = await db
      .select({ tmdbId: schema.watched.tmdbId })
      .from(schema.watched)
      .where(eq(schema.watched.userId, user.id));
    const seen = new Set(watched.map((row) => row.tmdbId));
    const ids = [...new Set(film.recommended)].filter((id) => !seen.has(id) && id !== film.tmdbId);
    const result = await withTmdb(reply, () => films.many(ids.slice(0, CLOSE_FILMS)));
    if (!result.ok) return reply;
    return {
      films: result.value.filter((row) => canSee(row.certification, user.age)).map(summary),
    };
  });
}
