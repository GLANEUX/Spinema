/**
 * Pure logic of the slot machine: pool filtering, age limit, sampling and vote resolution.
 * Used by the API (salon sessions) and by the app (local draw in the personal space).
 */

export const CERTIFICATIONS = ['TP', '10', '12', '16', '18'] as const;
export type Certification = (typeof CERTIFICATIONS)[number];

/** Minimum age for each French certification. `null` = not rated. */
export const CERTIFICATION_MIN_AGE: Record<Certification, number> = {
  TP: 0,
  '10': 10,
  '12': 12,
  '16': 16,
  '18': 18,
};

export interface DrawFilm {
  tmdbId: number;
  certification: Certification | null;
  /** Minutes; `null` when TMDB does not know (such a film passes any runtime limit). */
  runtime: number | null;
  genres: number[];
  /** User ids who have already watched this film. */
  seenBy: string[];
}

export interface DrawMember {
  userId: string;
  age: number;
}

export interface DrawOptions {
  /** Certifications ticked on the remote. */
  certifications: readonly Certification[];
  /** Maximum runtime in minutes, `null` for no limit. */
  maxRuntime: number | null;
  /** Genre ids to keep, empty for all. */
  genres: readonly number[];
  /** Members whose already-seen films stay in the pool. */
  includeSeenBy: readonly string[];
  /** Films vetoed earlier in the session. */
  excluded: readonly number[];
}

/** Age of the youngest present member: the certification limit for everyone. */
export function youngestAge(members: readonly DrawMember[]): number {
  if (members.length === 0) throw new Error('A draw needs at least one member');
  return Math.min(...members.map((m) => m.age));
}

/** Certifications a group may pick, given the youngest present member. */
export function allowedCertifications(age: number): Certification[] {
  return CERTIFICATIONS.filter((c) => age >= CERTIFICATION_MIN_AGE[c]);
}

/** Those kept by a « Classification maximum », never above the age. */
export function certificationsUpTo(highest: Certification, age: number): Certification[] {
  return allowedCertifications(Math.min(age, CERTIFICATION_MIN_AGE[highest]));
}

export function filterPool<F extends DrawFilm>(
  films: readonly F[],
  members: readonly DrawMember[],
  options: DrawOptions,
): F[] {
  const age = youngestAge(members);
  const allowed = new Set(
    allowedCertifications(age).filter((c) => options.certifications.includes(c)),
  );
  const presentIds = members.map((m) => m.userId);
  return films.filter((film) => {
    // Nobody rated it: it counts as -18, for a minor as for a family that set a lower limit.
    if (!allowed.has(film.certification ?? '18')) return false;
    if (options.maxRuntime !== null && film.runtime !== null && film.runtime > options.maxRuntime)
      return false;
    if (options.genres.length > 0 && !film.genres.some((g) => options.genres.includes(g)))
      return false;
    if (options.excluded.includes(film.tmdbId)) return false;
    return !film.seenBy.some(
      (id) => presentIds.includes(id) && !options.includeSeenBy.includes(id),
    );
  });
}

/** Random integer in [0, max). The API passes `crypto.randomInt`, tests pass a seeded generator. */
export type RandomInt = (max: number) => number;

export const MIN_POOL_SIZE = 2;

export interface Spin<F extends DrawFilm = DrawFilm> {
  winner: F;
  /** Films shown on the reel, in order; the winner sits at `winnerIndex`. */
  reel: F[];
  winnerIndex: number;
}

export interface SpinOptions {
  reelSize?: number;
  /** Films that came out already, oldest first: they wait until all the others did too. */
  passed?: readonly number[];
}

/**
 * Picks the winner, then a random reel of `reelSize` films that ends a few slots after the winner
 * so the animation can slow down onto it. The same film never shows twice in a row.
 */
export function spin<F extends DrawFilm>(
  pool: readonly F[],
  random: RandomInt,
  { reelSize = 32, passed = [] }: SpinOptions = {},
): Spin<F> {
  if (pool.length < MIN_POOL_SIZE) throw new Error(`A draw needs at least ${MIN_POOL_SIZE} films`);
  const all = pool.map((_, i) => i);
  const waiting = new Set(passed);
  const fresh = all.filter((i) => !waiting.has(pool[i]!.tmdbId));
  const last = passed[passed.length - 1];
  const open = fresh.length > 0 ? fresh : all.filter((i) => pool[i]!.tmdbId !== last);
  const won = open[random(open.length)]!;
  const winnerIndex = Math.max(0, reelSize - 4);

  // Any film but its neighbour, from the winner to both ends.
  const other = (neighbour: number) => {
    const i = random(pool.length - 1);
    return i >= neighbour ? i + 1 : i;
  };
  const slots = new Array<number>(reelSize).fill(won);
  for (let i = winnerIndex - 1; i >= 0; i -= 1) slots[i] = other(slots[i + 1]!);
  for (let i = winnerIndex + 1; i < reelSize; i += 1) slots[i] = other(slots[i - 1]!);
  return { winner: pool[won]!, reel: slots.map((i) => pool[i]!), winnerIndex };
}

export type Vote = 'ok' | 'veto';

export interface VoteRound {
  /** Members present when the film was drawn. */
  present: readonly string[];
  votes: Readonly<Record<string, Vote>>;
  vetosLeft: Readonly<Record<string, number>>;
}

export type VoteResult =
  | { status: 'pending' }
  | { status: 'accepted'; vetosLeft: Record<string, number> }
  | { status: 'vetoed'; refunded: boolean; vetosLeft: Record<string, number> };

/** Nobody has a veto left: the next film goes straight to the VCR. */
export function isImposed(
  present: readonly string[],
  vetosLeft: Readonly<Record<string, number>>,
): boolean {
  return present.every((id) => (vetosLeft[id] ?? 0) === 0);
}

/**
 * One veto is enough to discard the film. When every present member vetoes
 * (two or more people), the film is discarded and everyone gets their veto back.
 */
export function resolveVotes(round: VoteRound): VoteResult {
  const { present, votes } = round;
  if (!present.every((id) => votes[id])) return { status: 'pending' };
  const vetosLeft = { ...round.vetosLeft };
  const vetoers = present.filter((id) => votes[id] === 'veto');
  if (vetoers.length === 0) return { status: 'accepted', vetosLeft };
  const refunded = present.length >= 2 && vetoers.length === present.length;
  if (!refunded) for (const id of vetoers) vetosLeft[id] = Math.max(0, (vetosLeft[id] ?? 0) - 1);
  return { status: 'vetoed', refunded, vetosLeft };
}

/** Votes missing when the voting time runs out count as OK. */
export function fillMissingVotes(
  present: readonly string[],
  votes: Readonly<Record<string, Vote>>,
): Record<string, Vote> {
  return Object.fromEntries(present.map((id) => [id, votes[id] ?? 'ok']));
}
