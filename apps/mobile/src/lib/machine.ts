import {
  CERTIFICATIONS,
  allowedCertifications,
  filterPool,
  type Certification,
  type DrawFilm,
  type MachineFilm,
} from '@spinema/shared';

/** Me, as the only member of a draw in my personal space. */
const ME = 'moi';

/** Where the machine draws from: my « À voir », or one of my boxes. */
export type Source = { kind: 'a-voir' } | { kind: 'carton'; id: string };

/** What the remote sets (PLAN.md « Réglages »). */
export interface MachineSettings {
  source: Source;
  certifications: Certification[];
  /** Minutes, `null` for no limit. */
  maxRuntime: number | null;
  /** Genre ids, empty for all. */
  genres: number[];
  /** Seen films stay in the machine. Off by default. */
  includeSeen: boolean;
}

export const DEFAULT_SETTINGS: MachineSettings = {
  source: { kind: 'a-voir' },
  certifications: [...CERTIFICATIONS],
  maxRuntime: null,
  genres: [],
  includeSeen: false,
};

export const RUNTIMES: readonly (readonly [number | null, string])[] = [
  [90, '1 h 30'],
  [120, '2 h'],
  [150, '2 h 30'],
  [null, 'sans limite'],
];

/** Settings read back from the phone, anything odd replaced by the default. */
export function parseSettings(raw: unknown): MachineSettings {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_SETTINGS;
  const r = raw as Record<string, unknown>;
  const source = r.source as Record<string, unknown> | undefined;
  return {
    source:
      source?.kind === 'carton' && typeof source.id === 'string'
        ? { kind: 'carton', id: source.id }
        : { kind: 'a-voir' },
    certifications: Array.isArray(r.certifications)
      ? CERTIFICATIONS.filter((c) => (r.certifications as unknown[]).includes(c))
      : DEFAULT_SETTINGS.certifications,
    maxRuntime: RUNTIMES.some(([v]) => v === r.maxRuntime) ? (r.maxRuntime as number | null) : null,
    genres: Array.isArray(r.genres) ? r.genres.filter((g): g is number => Number.isInteger(g)) : [],
    includeSeen: r.includeSeen === true,
  };
}

/** The films of the chosen source; a box that no longer exists falls back to « À voir ». */
export function sourceFilms(films: readonly MachineFilm[], source: Source): MachineFilm[] {
  if (source.kind === 'carton' && films.some((f) => f.collectionIds.includes(source.id)))
    return films.filter((f) => f.collectionIds.includes(source.id));
  if (source.kind === 'carton') return [];
  return films.filter((f) => f.inMyList);
}

const toDraw = (film: MachineFilm): DrawFilm => ({
  tmdbId: film.tmdbId,
  certification: film.certification,
  runtime: film.runtime,
  genres: film.genres,
  seenBy: film.seen ? [ME] : [],
});

/**
 * The films in the machine: the source, then the remote's filters and my age (PLAN.md
 * « Âge et classification »), with the shared draw logic.
 */
export function machinePool(
  films: readonly MachineFilm[],
  age: number,
  settings: MachineSettings,
): MachineFilm[] {
  const source = sourceFilms(films, settings.source);
  const kept = new Set(
    filterPool(source.map(toDraw), [{ userId: ME, age }], {
      certifications: settings.certifications,
      maxRuntime: settings.maxRuntime,
      genres: settings.genres,
      includeSeenBy: settings.includeSeen ? [ME] : [],
      excluded: [],
    }).map((f) => f.tmdbId),
  );
  return source.filter((f) => kept.has(f.tmdbId));
}

/** Certifications I may tick, given my age. */
export const certificationsFor = (age: number) => allowedCertifications(age);

/** Random integer in [0, max): the personal draw runs on the phone (PLAN.md « Dans l'espace perso »). */
export const randomInt = (max: number) => Math.floor(Math.random() * max);
