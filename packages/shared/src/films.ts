/**
 * Films (PLAN.md §1 « Âge et classification », §5 « movies »): what the API sends to the app,
 * and the age rules applied everywhere (search, film page, lists, machine).
 */

import { CERTIFICATION_MIN_AGE, type Certification } from './draw';

/** An unrated film is only shown to adults: the careful choice of PLAN.md. */
export const UNRATED_MIN_AGE = 18;

/** True when someone of `age` may see a film with this certification (null = not rated). */
export function canSee(certification: Certification | null, age: number): boolean {
  return age >= (certification ? CERTIFICATION_MIN_AGE[certification] : UNRATED_MIN_AGE);
}

const FRENCH: Record<string, Certification> = {
  U: 'TP',
  TP: 'TP',
  '10': '10',
  '12': '12',
  '16': '16',
  '18': '18',
};
// US ratings converted to the nearest French visa, used when TMDB has no French one.
const AMERICAN: Record<string, Certification> = {
  G: 'TP',
  PG: '10',
  'PG-13': '12',
  R: '16',
  'NC-17': '18',
};

/** TMDB `release_dates`: one entry per country, each with its releases. */
export interface TmdbReleaseDates {
  iso_3166_1: string;
  release_dates: { certification: string }[];
}

function firstOf(
  countries: TmdbReleaseDates[],
  country: string,
  table: Record<string, Certification>,
): Certification | null {
  const releases = countries.find((c) => c.iso_3166_1 === country)?.release_dates ?? [];
  for (const { certification } of releases) {
    const found = table[certification.trim().replace(/^-/, '').toUpperCase()];
    if (found) return found;
  }
  return null;
}

/** The French certification of a film: France first, then the US one converted, else null. */
export function frenchCertification(countries: TmdbReleaseDates[]): Certification | null {
  return firstOf(countries, 'FR', FRENCH) ?? firstOf(countries, 'US', AMERICAN);
}

/** TMDB movie genres, in French (stable ids: https://developer.themoviedb.org/reference/genre-movie-list). */
export const GENRES: Record<number, string> = {
  28: 'Action',
  12: 'Aventure',
  16: 'Animation',
  35: 'Comédie',
  80: 'Crime',
  99: 'Documentaire',
  18: 'Drame',
  10751: 'Familial',
  14: 'Fantastique',
  36: 'Histoire',
  27: 'Horreur',
  10402: 'Musique',
  9648: 'Mystère',
  10749: 'Romance',
  878: 'Science-fiction',
  10770: 'Téléfilm',
  53: 'Thriller',
  10752: 'Guerre',
  37: 'Western',
};

/** Names of known genres, unknown ids left out. */
export const genreNames = (ids: number[]): string[] =>
  ids.flatMap((id) => (GENRES[id] ? [GENRES[id]] : []));

/** A film in a list: search results, « À voir ». */
export interface FilmSummary {
  tmdbId: number;
  title: string;
  originalTitle: string;
  year: number | null;
  posterPath: string | null;
  certification: Certification | null;
}

export interface Person {
  id: number;
  name: string;
}

/** How a platform offers a film, the cheapest for the person first. */
export const WATCH_KINDS = ['abonnement', 'gratuit', 'pub', 'location', 'achat'] as const;
export type WatchKind = (typeof WATCH_KINDS)[number];

/** A platform showing a film in France (JustWatch data, through TMDB). */
export interface WatchOffer {
  id: number;
  name: string;
  logoPath: string | null;
  kinds: WatchKind[];
}

/** The whole film page. */
export interface Film extends FilmSummary {
  releaseDate: string | null;
  backdropPath: string | null;
  runtime: number | null;
  genres: string[];
  overview: string;
  voteAverage: number | null;
  originalLanguage: string | null;
  countries: string[];
  /** The same countries, by their French names. */
  countryNames: string[];
  directors: Person[];
  cast: (Person & { character: string })[];
  /** YouTube video id of the trailer, French first. */
  trailerYoutubeKey: string | null;
  /** « Où le regarder », always shown with its source, JustWatch; null when nobody knows. */
  watch: WatchOffer[] | null;
  /** In the signed-in person's « À voir ». */
  inMyList: boolean;
  /** When it joined that list. */
  addedAt: string | null;
  /** The signed-in person has seen it (PLAN.md « Vu / pas vu »). */
  seen: boolean;
  /** Seen, they liked it or it was not for them; null = not said. */
  liked: boolean | null;
  /** Ids of the signed-in person's collections holding it. */
  collectionIds: string[];
}

/** A film on a shelf: my « À voir », a collection. */
export interface ShelfFilm extends FilmSummary {
  seen: boolean;
}

/** A film of my « À voir », with what the list can be sorted by. */
export interface ListedFilm extends ShelfFilm {
  addedAt: string;
  runtime: number | null;
  voteAverage: number | null;
}

/** A film I saw: `addedAt` is when, like in every list. */
export interface SeenFilm extends ListedFilm {
  liked: boolean | null;
  /** The same, for the app V0.1. */
  seenAt: string;
}

/** Posters sticking out of a box, at most. */
export const BOX_PREVIEWS = 4;
export interface BoxPreview {
  tmdbId: number;
  posterPath: string | null;
}

/** A collection, with its films' ids (newest first) and the posters of the first ones. */
export interface CollectionSummary {
  id: string;
  name: string;
  tmdbIds: number[];
  previews: BoxPreview[];
}

/** Films filed in one request, at most. */
export const MAX_FILED_AT_ONCE = 500;

export interface FilmSearch {
  page: number;
  totalPages: number;
  results: FilmSummary[];
}

/** How « Trouver » sorts the crate when nothing is typed (PLAN.md « Découverte »). */
export const DISCOVER_LISTS = ['tendances', 'populaires', 'mieux-notes'] as const;
export type DiscoverList = (typeof DISCOVER_LISTS)[number];

/** « Surprise » also draws from what is made for me. */
export const SURPRISE_LISTS = ['pour-toi', ...DISCOVER_LISTS] as const;
export type SurpriseList = (typeof SURPRISE_LISTS)[number];

/** « Parce que tu as aimé Coraline », and the films that go with it. */
export interface ForYouGroup {
  because: 'aime' | 'a-voir';
  film: { tmdbId: number; title: string };
  films: FilmSummary[];
}

/** « Pour toi »: films recommended after those I liked or want to see. */
export interface ForYou {
  /** Films to add before there is something to go by; 0 once there is. */
  missing: number;
  groups: ForYouGroup[];
}

/** What a shelf needs to know about my films: ids only, there can be thousands. */
export interface MyFilmIds {
  /** In my « À voir », and not seen yet. */
  toSee: number[];
  seen: number[];
  /** Among those seen. */
  liked: number[];
}

/** The decade labels of « Trouver », newest first; `from` null = everything before `to`. */
export const DECADES = [
  { key: '2020', label: 'années 2020', from: 2020, to: 2029 },
  { key: '2010', label: 'années 2010', from: 2010, to: 2019 },
  { key: '2000', label: 'années 2000', from: 2000, to: 2009 },
  { key: '1990', label: 'années 90', from: 1990, to: 1999 },
  { key: '1980', label: 'années 80', from: 1980, to: 1989 },
  { key: '1970', label: 'années 70', from: 1970, to: 1979 },
  { key: 'avant-1970', label: 'avant 1970', from: null, to: 1969 },
] as const;
export type DecadeKey = (typeof DECADES)[number]['key'];

/** Address of a TMDB image (posters: w342, backdrops: w780). */
export const tmdbImage = (
  path: string,
  size: 'w92' | 'w185' | 'w342' | 'w500' | 'w780' | 'original' = 'w342',
) => `https://image.tmdb.org/t/p/${size}${path}`;

/** A film on the machine's TV: its picture, with a line about it. */
export interface ScreenFilm extends FilmSummary {
  backdropPath: string | null;
  runtime: number | null;
  genres: number[];
}

/** A film the machine may draw: what its filters need, and where it comes from. */
export interface MachineFilm extends ScreenFilm, ShelfFilm {
  /** In my « À voir ». */
  inMyList: boolean;
  /** My collections holding it. */
  collectionIds: string[];
}

/** Everything the machine needs to draw locally in my personal space. */
export interface MachineSetup {
  /** My age: the certifications I may tick. */
  age: number;
  films: MachineFilm[];
}

/** What « Surprise » found for the machine. */
export interface SurpriseFilms {
  films: MachineFilm[];
  /** Asked for « Pour toi » without enough to go by: films to add, and trends until then. */
  missing: number;
}

/** « À l'affiche »: the film accepted from the machine, one per space. */
export interface NowShowing {
  film: ScreenFilm;
  acceptedAt: string;
}
