import type { ListedFilm, SeenFilm } from '@spinema/shared';
import type { IconName } from '../components/icons';
import { formatNote, formatRuntime, shortDate, sinceDate } from './format';

export const SORT_KEYS = ['ajout', 'titre', 'duree', 'note', 'annee'] as const;
export type SortKey = (typeof SORT_KEYS)[number];

/** `reversed`: the second way round of the remote's rocker. */
export interface Sort {
  key: SortKey;
  reversed: boolean;
}

/** What a poster shows in its corner for the current sort, and how TalkBack says it. */
export interface Tag {
  text: string;
  icon?: IconName;
  spoken: string;
}

interface Way {
  label: string;
  icon: IconName;
  /** Both ways round, the usual one first. */
  orders: [string, string];
  /** Negative when `a` comes first the usual way round. */
  compare: (a: ListedFilm, b: ListedFilm) => number;
  /** The film has what this sort needs: the others go last, both ways round. */
  known: (film: ListedFilm) => boolean;
  tag: (film: ListedFilm, now: Date) => Tag;
}

/** « Le Voyage de Chihiro » is filed under V, as in a video club. */
const ARTICLES = /^(?:(?:les?|la|une?|des|the)\s+|l['’]\s*)(?=\S)/i;
const filed = (title: string) => title.trim().replace(ARTICLES, '');
const firstLetter = (title: string) =>
  (filed(title).normalize('NFD').charAt(0) || '?').toLocaleUpperCase('fr');

export type Sorts = Record<SortKey, Way>;
export const SORTS: Sorts = {
  ajout: {
    label: 'Ajout',
    icon: 'nouveau',
    orders: ['Récents d’abord', 'Anciens d’abord'],
    // ISO dates: the alphabet puts them in order.
    compare: (a, b) => (a.addedAt < b.addedAt ? 1 : a.addedAt > b.addedAt ? -1 : 0),
    known: () => true,
    tag: (f, now) => ({
      text: shortDate(f.addedAt, now),
      spoken: `ajouté ${sinceDate(f.addedAt, now)}`,
    }),
  },
  titre: {
    label: 'Titre',
    icon: 'titre',
    orders: ['De A à Z', 'De Z à A'],
    compare: (a, b) => filed(a.title).localeCompare(filed(b.title), 'fr', { numeric: true }),
    known: () => true,
    tag: (f) => ({ text: firstLetter(f.title), spoken: `à la lettre ${firstLetter(f.title)}` }),
  },
  duree: {
    label: 'Durée',
    icon: 'duree',
    orders: ['Courts d’abord', 'Longs d’abord'],
    compare: (a, b) => (a.runtime as number) - (b.runtime as number),
    known: (f) => f.runtime !== null,
    tag: (f) => {
      const text = formatRuntime(f.runtime as number);
      return { text, spoken: `dure ${text}` };
    },
  },
  note: {
    label: 'Note',
    icon: 'note',
    orders: ['Hautes d’abord', 'Basses d’abord'],
    compare: (a, b) => (b.voteAverage as number) - (a.voteAverage as number),
    // TMDB gives 0 to a film nobody rated.
    known: (f) => Boolean(f.voteAverage),
    tag: (f) => {
      const text = formatNote(f.voteAverage as number);
      return { text, icon: 'note', spoken: `noté ${text} sur 10` };
    },
  },
  annee: {
    label: 'Année',
    icon: 'sortie',
    orders: ['Récents d’abord', 'Anciens d’abord'],
    compare: (a, b) => (b.year as number) - (a.year as number),
    known: (f) => f.year !== null,
    tag: (f) => ({ text: String(f.year), spoken: `sorti en ${f.year}` }),
  },
};

/** « Déjà vus »: a film joins that list the day it is seen. */
export const SEEN_SORTS: Sorts = {
  ...SORTS,
  ajout: {
    ...SORTS.ajout,
    label: 'Vu le',
    icon: 'vu',
    tag: (f, now) => ({
      text: shortDate(f.addedAt, now),
      spoken: `vu ${sinceDate(f.addedAt, now)}`,
    }),
  },
};

/** What I said of a film, in the other corner of its poster. */
export interface Mark {
  icon: IconName;
  spoken: string;
}
const LIKED: Mark = { icon: 'aime', spoken: 'tu as aimé' };
const DISLIKED: Mark = { icon: 'pasaime', spoken: 'pas pour toi' };
export const markOf = ({ liked }: Pick<SeenFilm, 'liked'>): Mark | null =>
  liked === null ? null : liked ? LIKED : DISLIKED;

/** The films in the order of the remote; without a sort, the last added first, as the API sends. */
export function sortFilms<T extends ListedFilm>(films: T[], sort: Sort | null): T[] {
  if (!sort) return films;
  const { compare, known } = SORTS[sort.key];
  const way = sort.reversed ? -1 : 1;
  return [
    ...films.filter(known).sort((a, b) => way * compare(a, b)),
    ...films.filter((f) => !known(f)),
  ];
}

export function tagOf(
  film: ListedFilm,
  sort: Sort | null,
  now = new Date(),
  sorts = SORTS,
): Tag | null {
  if (!sort) return null;
  const { known, tag } = sorts[sort.key];
  return known(film) ? tag(film, now) : null;
}
