/**
 * Automatic categories (PLAN.md §1 « Catégories auto »): computed on the fly from the TMDB data
 * of the films on a shelf. Only non-empty categories exist.
 */

import { CERTIFICATIONS, type Certification } from './draw';
import { GENRES, type BoxPreview } from './films';

/** What a film needs to be sorted. */
export interface CategoryFilm {
  tmdbId: number;
  genres: number[];
  runtime: number | null;
  year: number | null;
  originalLanguage: string | null;
  directors: { id: number; name: string }[];
  voteAverage: number | null;
  certification: Certification | null;
}

export const CRITERIA = [
  'genre',
  'type',
  'duree',
  'epoque',
  'langue',
  'realisateur',
  'note',
  'classification',
] as const;
export type Criterion = (typeof CRITERIA)[number];

/** How the boxes are made, as the app shows it (« Ranger par … »). */
export const CRITERION_LABELS: Record<Criterion, string> = {
  genre: 'Genre',
  type: 'Type',
  duree: 'Durée',
  epoque: 'Époque',
  langue: 'Langue',
  realisateur: 'Réalisateur',
  note: 'Note',
  classification: 'Âge conseillé',
};

export interface Category {
  /** Stable across calls, e.g. `genre:27`, `duree:90-120`, `realisateur:525`. */
  key: string;
  criterion: Criterion;
  label: string;
  tmdbIds: number[];
}

/** An automatic category, with the posters of its first films. */
export interface AutoBox extends Category {
  previews: BoxPreview[];
}

const ANIMATION = 16;
const DOCUMENTARY = 99;
/** Under 40 minutes: a short film (PLAN.md). */
export const SHORT_FILM_MINUTES = 40;
/** « Très bien noté »: TMDB average of 7.5 or more. */
export const TOP_RATED = 7.5;
/** A director gets a box from this many films on the shelf. */
export const DIRECTOR_MIN_FILMS = 2;

const DURATIONS = [
  { key: 'moins-90', label: 'Moins de 1 h 30', max: 90 },
  { key: '90-120', label: '1 h 30 à 2 h', max: 120 },
  { key: '120-150', label: '2 h à 2 h 30', max: 150 },
  { key: 'plus-150', label: 'Plus de 2 h 30', max: Infinity },
];

const CERTIFICATION_LABELS: Record<Certification, string> = {
  TP: 'Tous publics',
  '10': 'Interdit aux moins de 10 ans',
  '12': 'Interdit aux moins de 12 ans',
  '16': 'Interdit aux moins de 16 ans',
  '18': 'Interdit aux moins de 18 ans',
};

let languageNames: Intl.DisplayNames | undefined;
/** « Français », « Coréen »… from an ISO 639-1 code; the code itself when unknown. */
export function languageLabel(code: string): string {
  try {
    languageNames ??= new Intl.DisplayNames(['fr'], { type: 'language', fallback: 'none' });
    const name = languageNames.of(code);
    if (name) return name.charAt(0).toUpperCase() + name.slice(1);
  } catch {
    // Not a valid language code: show it as it came.
  }
  return code.toUpperCase();
}

/** The decade box of a year: « Avant 1970 », then « Années 70 » … « Années 2020 ». */
function decade(year: number): { key: string; label: string } {
  if (year < 1970) return { key: 'avant-1970', label: 'Avant 1970' };
  const start = Math.floor(year / 10) * 10;
  return {
    key: String(start),
    label: start < 2000 ? `Années ${String(start).slice(2)}` : `Années ${start}`,
  };
}

/** Every box a film goes in, in the order criteria are shown. */
function boxesOf(film: CategoryFilm, thisYear: number) {
  const boxes: { criterion: Criterion; key: string; label: string; order: number }[] = [];
  const add = (criterion: Criterion, key: string, label: string, order = 0) =>
    boxes.push({ criterion, key: `${criterion}:${key}`, label, order });

  for (const id of film.genres) if (GENRES[id]) add('genre', String(id), GENRES[id]);

  const animated = film.genres.includes(ANIMATION);
  const documentary = film.genres.includes(DOCUMENTARY);
  if (animated) add('type', 'animation', 'Animation', 1);
  if (documentary) add('type', 'documentaire', 'Documentaire', 2);
  if (!animated && !documentary) add('type', 'live', 'Film live', 0);
  if (film.runtime !== null && film.runtime < SHORT_FILM_MINUTES)
    add('type', 'court', 'Court métrage', 3);

  if (film.runtime !== null) {
    const runtime = film.runtime;
    const index = DURATIONS.findIndex((d) => runtime < d.max);
    const bucket = DURATIONS[index] as (typeof DURATIONS)[number];
    add('duree', bucket.key, bucket.label, index);
  }

  if (film.year !== null) {
    const { key, label } = decade(film.year);
    add('epoque', key, label, film.year < 1970 ? 0 : film.year);
    if (film.year === thisYear) add('epoque', 'cette-annee', 'Sorti cette année', 10_000);
  }

  if (film.originalLanguage)
    add('langue', film.originalLanguage, languageLabel(film.originalLanguage));

  for (const director of film.directors) add('realisateur', String(director.id), director.name);

  if (film.voteAverage !== null && film.voteAverage >= TOP_RATED)
    add('note', 'tres-bien-note', 'Très bien noté');

  if (film.certification)
    add(
      'classification',
      film.certification,
      CERTIFICATION_LABELS[film.certification],
      CERTIFICATIONS.indexOf(film.certification),
    );
  else add('classification', 'non-classe', 'Non classé', CERTIFICATIONS.length);

  return boxes;
}

/** Criteria whose boxes keep a fixed order; the others go from the fullest box down. */
const FIXED_ORDER = new Set<Criterion>(['type', 'duree', 'epoque', 'classification']);

/**
 * The non-empty categories of these films, grouped by criterion in CRITERIA order. Films keep
 * the order they came in. A director needs DIRECTOR_MIN_FILMS films to get a box.
 */
export function autoCategories(films: CategoryFilm[], today: Date): Category[] {
  const thisYear = today.getFullYear();
  const found = new Map<string, Category & { order: number }>();
  for (const film of films) {
    for (const box of boxesOf(film, thisYear)) {
      let category = found.get(box.key);
      if (!category) {
        category = { ...box, tmdbIds: [] };
        found.set(box.key, category);
      }
      if (!category.tmdbIds.includes(film.tmdbId)) category.tmdbIds.push(film.tmdbId);
    }
  }
  const all = [...found.values()].filter(
    (c) => c.criterion !== 'realisateur' || c.tmdbIds.length >= DIRECTOR_MIN_FILMS,
  );
  return CRITERIA.flatMap((criterion) =>
    all
      .filter((c) => c.criterion === criterion)
      .sort((a, b) =>
        FIXED_ORDER.has(criterion)
          ? a.order - b.order
          : b.tmdbIds.length - a.tmdbIds.length || a.label.localeCompare(b.label, 'fr'),
      )
      .map(({ key, label, tmdbIds }) => ({ key, criterion, label, tmdbIds })),
  );
}
