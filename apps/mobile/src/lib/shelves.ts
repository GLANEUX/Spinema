import {
  DECADES,
  GENRES,
  type DecadeKey,
  type FilmSummary,
  type ForYouGroup,
  type SurpriseList,
} from '@spinema/shared';
import type { Shelf } from './films';

/** The shelves of the video club, as their signs say. */
export const SHELF_NAMES: Record<SurpriseList, string> = {
  'pour-toi': 'Pour toi',
  tendances: 'Tendances',
  populaires: 'Populaires',
  'mieux-notes': 'Mieux notés',
};

/** All of them but TV films (this is a cinema), in alphabetical order. */
export const GENRE_IDS = Object.keys(GENRES)
  .map(Number)
  .filter((id) => id !== 10770);

/** What the keys of the remote say of a decade. */
export const decadeName = (key: DecadeKey) =>
  key === 'avant-1970' ? 'Avant' : key < '2000' ? key.slice(2) : key;

/** In alphabetical order, whatever order they were chosen in. */
export const byName = (ids: readonly number[]) =>
  [...ids].sort((a, b) => (GENRES[a] as string).localeCompare(GENRES[b] as string, 'fr'));
export const genreNames = (ids: readonly number[]) =>
  byName(ids).map((id) => (GENRES[id] as string).toLocaleLowerCase('fr'));

const sentence = (parts: string[]) => {
  const text = parts.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** « Comédie, années 90 », above the films. */
export function filterLine({ genres, decade }: Shelf): string {
  const years = DECADES.find((d) => d.key === decade)?.label;
  return sentence([...genreNames(genres), ...(years ? [years] : [])]);
}

/** « Comédie, 90 », on the small screen of the remote. */
export const filterShort = ({ genres, decade }: Shelf) =>
  sentence([
    ...genreNames(genres),
    ...(decade ? [decade === 'avant-1970' ? 'avant 1970' : decadeName(decade)] : []),
  ]);

/** The films of « Pour toi » on one shelf: the first of each reason, then the second… */
export function mixed(groups: readonly ForYouGroup[]): FilmSummary[] {
  const longest = Math.max(0, ...groups.map((group) => group.films.length));
  return Array.from({ length: longest }, (_, i) =>
    groups.flatMap((group) => group.films[i] ?? []),
  ).flat();
}
