import {
  CERTIFICATION_MIN_AGE,
  CERTIFICATIONS,
  DISCOVER_LISTS,
  certificationsUpTo,
  filterPool,
  spin,
  tmdbImage,
  type Category,
  type Certification,
  type DiscoverList,
  type MachineFilm,
} from '@spinema/shared';

/** Me, as the only member of a draw in my personal space. */
const ME = 'moi';

/** Where the machine draws from: my « À voir », a box of mine, an automatic one, or elsewhere. */
export type Source =
  { kind: 'a-voir' } | { kind: 'carton'; id: string } | { kind: 'auto'; key: string } | Surprise;
interface Surprise {
  kind: 'surprise';
}

/** What the remote sets (PLAN.md « Réglages »). */
export interface MachineSettings {
  source: Source;
  /** The shelf « Surprise » draws from. */
  list: DiscoverList;
  maxCertification: Certification;
  /** Minutes, `null` for no limit. */
  maxRuntime: number | null;
  /** Genre ids, empty for all. */
  genres: number[];
  /** Seen films stay in the machine. Off by default. */
  includeSeen: boolean;
}

/** « Tout enlever ». */
export const NO_FILTER = {
  maxCertification: '18',
  maxRuntime: null,
  genres: [],
  includeSeen: false,
} satisfies Partial<MachineSettings>;

export const DEFAULT_SETTINGS: MachineSettings = {
  source: { kind: 'a-voir' },
  list: 'tendances',
  ...NO_FILTER,
};

export const RUNTIMES: readonly (readonly [number | null, string])[] = [
  [90, '1 h 30'],
  [120, '2 h'],
  [150, '2 h 30'],
  [null, 'Toutes'],
];

function parseSource(raw: unknown): Source {
  const source = (raw ?? {}) as Record<string, unknown>;
  if (source.kind === 'carton' && typeof source.id === 'string')
    return { kind: 'carton', id: source.id };
  if (source.kind === 'auto' && typeof source.key === 'string')
    return { kind: 'auto', key: source.key };
  return source.kind === 'surprise' ? { kind: 'surprise' } : DEFAULT_SETTINGS.source;
}

/** Settings read back from the phone, anything odd replaced by the default. */
export function parseSettings(raw: unknown): MachineSettings {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_SETTINGS;
  const r = raw as Record<string, unknown>;
  return {
    source: parseSource(r.source),
    list: DISCOVER_LISTS.find((l) => l === r.list) ?? DEFAULT_SETTINGS.list,
    maxCertification:
      CERTIFICATIONS.find((c) => c === r.maxCertification) ?? DEFAULT_SETTINGS.maxCertification,
    maxRuntime: RUNTIMES.some(([v]) => v === r.maxRuntime) ? (r.maxRuntime as number | null) : null,
    genres: Array.isArray(r.genres) ? r.genres.filter((g): g is number => Number.isInteger(g)) : [],
    includeSeen: r.includeSeen === true,
  };
}

/** How many settings of the remote leave films out: its key says so. */
export const filterCount = ({ maxCertification, maxRuntime, genres }: MachineSettings) =>
  Number(maxCertification !== '18') + Number(maxRuntime !== null) + Number(genres.length > 0);

/** The films I have in the chosen source; « Surprise » finds its own elsewhere. */
export function sourceFilms(
  films: readonly MachineFilm[],
  source: Exclude<Source, Surprise>,
  automatic: readonly Category[],
): MachineFilm[] {
  if (source.kind === 'a-voir') return films.filter((f) => f.inMyList);
  if (source.kind === 'carton') return films.filter((f) => f.collectionIds.includes(source.id));
  const inside = new Set(automatic.find((c) => c.key === source.key)?.tmdbIds);
  return films.filter((f) => inside.has(f.tmdbId));
}

/** What « Surprise » asks the API for. */
export function surpriseQuery({ list, genres, maxRuntime, maxCertification }: MachineSettings) {
  const params = new URLSearchParams({ list, maxCertification });
  if (genres.length > 0) params.set('genres', [...genres].sort((a, b) => a - b).join(','));
  if (maxRuntime !== null) params.set('maxRuntime', String(maxRuntime));
  return params.toString();
}

const toDraw = (film: MachineFilm) => ({ ...film, seenBy: film.seen ? [ME] : [] });

/**
 * The films in the machine: those of the source left by the remote's filters and my age
 * (PLAN.md « Âge et classification »), with the shared draw logic.
 */
export function machinePool(
  films: readonly MachineFilm[],
  age: number,
  settings: MachineSettings,
): MachineFilm[] {
  const kept = new Set(
    filterPool(films.map(toDraw), [{ userId: ME, age }], {
      certifications: certificationsUpTo(settings.maxCertification, age),
      maxRuntime: settings.maxRuntime,
      genres: settings.genres,
      includeSeenBy: settings.includeSeen ? [ME] : [],
      excluded: [],
    }).map((f) => f.tmdbId),
  );
  return films.filter((f) => kept.has(f.tmdbId));
}

/** The highest certification in use: the one chosen, or the last my age allows. */
export const highestFor = (age: number, chosen: Certification): Certification =>
  certificationsUpTo(chosen, age).at(-1) ?? 'TP';

export const isLocked = (certification: Certification, age: number) =>
  age < CERTIFICATION_MIN_AGE[certification];

/** Films on the reel of one draw: enough to run, few enough to load. */
const REEL = 20;

/**
 * One draw, on the phone (PLAN.md « Dans l'espace perso »), and the films that came out so far:
 * « Un autre » never brings the same one back before the rest.
 */
export function draw(
  pool: readonly MachineFilm[],
  passed: readonly number[],
  random: (max: number) => number = randomInt,
) {
  const drawn = spin(pool.map(toDraw), random, { reelSize: REEL, passed });
  const { tmdbId } = drawn.winner;
  const allCame = pool.every((f) => passed.includes(f.tmdbId));
  return { ...drawn, passed: allCame ? [tmdbId] : [...passed, tmdbId] };
}

/** Random integer in [0, max). */
export const randomInt = (max: number) => Math.floor(Math.random() * max);

/** The large picture of a film, made for a TV; its poster without one. */
export const pictureOf = (film: { backdropPath: string | null; posterPath: string | null }) =>
  film.backdropPath
    ? tmdbImage(film.backdropPath, 'w780')
    : film.posterPath
      ? tmdbImage(film.posterPath, 'w500')
      : null;
