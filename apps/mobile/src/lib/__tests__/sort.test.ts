import type { ListedFilm } from '@spinema/shared';
import { markOf, SEEN_SORTS, sortFilms, SORT_KEYS, tagOf, type SortKey } from '../sort';

const film = (tmdbId: number, title: string, extra: Partial<ListedFilm> = {}): ListedFilm => ({
  tmdbId,
  title,
  originalTitle: title,
  year: 2000,
  posterPath: null,
  certification: 'TP',
  seen: false,
  addedAt: '2026-12-01T12:00:00.000Z',
  runtime: 100,
  voteAverage: 7,
  ...extra,
});
const films = [
  film(1, 'Le Voyage de Chihiro', { runtime: 125, voteAverage: 8.5, year: 2001 }),
  film(2, 'À couteaux tirés', { runtime: 130, addedAt: '2026-12-20T12:00:00.000Z' }),
  film(3, 'L’Étrange Noël', { runtime: null, voteAverage: 0, year: null }),
  film(4, 'Alien', { runtime: 117, year: 1979, addedAt: '2025-12-20T12:00:00.000Z' }),
];
const order = (key: SortKey, reversed = false) =>
  sortFilms(films, { key, reversed }).map((f) => f.tmdbId);

describe('the remote’s sorts', () => {
  it('leaves the list alone without a sort', () => {
    expect(sortFilms(films, null)).toBe(films);
    expect(tagOf(films[0]!, null)).toBeNull();
  });

  it('sorts both ways, films it knows nothing about always last', () => {
    expect(order('ajout')).toEqual([2, 1, 3, 4]);
    expect(order('ajout', true)).toEqual([4, 1, 3, 2]);
    // Articles do not count, accents neither: À couteaux, Alien, Étrange, Voyage.
    expect(order('titre')).toEqual([2, 4, 3, 1]);
    expect(order('titre', true)).toEqual([1, 3, 4, 2]);
    expect(order('duree')).toEqual([4, 1, 2, 3]);
    expect(order('duree', true)).toEqual([2, 1, 4, 3]);
    expect(order('note')).toEqual([1, 2, 4, 3]);
    expect(order('note', true)).toEqual([2, 4, 1, 3]);
    expect(order('annee')).toEqual([1, 2, 4, 3]);
    expect(order('annee', true)).toEqual([4, 2, 1, 3]);
    expect(films.map((f) => f.tmdbId)).toEqual([1, 2, 3, 4]);
  });

  it('keeps a title that is only an article, or empty', () => {
    const odd = [film(1, 'Les'), film(2, ''), film(3, 'Un')];
    expect(sortFilms(odd, { key: 'titre', reversed: false }).map((f) => f.tmdbId)).toEqual([
      2, 1, 3,
    ]);
    expect(tagOf(odd[1]!, { key: 'titre', reversed: false })?.text).toBe('?');
  });

  it('shows and says what each film is sorted by', () => {
    const now = new Date('2026-12-24T12:00:00.000Z');
    const tags = SORT_KEYS.map((key) => tagOf(films[0]!, { key, reversed: false }, now));
    expect(tags.map((t) => t?.text.replace(/\u00a0/g, ' '))).toEqual([
      '1er déc.',
      'V',
      '2 h 05',
      '8,5',
      '2001',
    ]);
    expect(tags.map((t) => t?.spoken.replace(/\u00a0/g, ' '))).toEqual([
      'ajouté il y a 23 jours',
      'à la lettre V',
      'dure 2 h 05',
      'noté 8,5 sur 10',
      'sorti en 2001',
    ]);
    expect(tagOf(films[2]!, { key: 'titre', reversed: false })?.text).toBe('E');
    for (const key of ['duree', 'note', 'annee'] as const)
      expect(tagOf(films[2]!, { key, reversed: false })).toBeNull();
  });

  it('speaks of the day a film was seen in « Déjà vus », and of what I said of it', () => {
    const now = new Date('2026-12-24T12:00:00.000Z');
    const tag = tagOf(films[1]!, { key: 'ajout', reversed: false }, now, SEEN_SORTS);
    expect(tag?.spoken).toBe('vu il y a 4 jours');
    expect(SEEN_SORTS.ajout.label).toBe('Vu le');
    expect(markOf({ liked: true })).toEqual({ icon: 'aime', spoken: 'tu as aimé' });
    expect(markOf({ liked: false })).toEqual({ icon: 'pasaime', spoken: 'pas pour toi' });
    expect(markOf({ liked: null })).toBeNull();
  });
});
