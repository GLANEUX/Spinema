import { describe, expect, it } from 'vitest';
import { autoCategories, languageLabel, type Category, type CategoryFilm } from './categories';

const today = new Date('2026-12-14T12:00:00Z');

let nextId = 1;
const film = (overrides: Partial<CategoryFilm> = {}): CategoryFilm => ({
  tmdbId: nextId++,
  genres: [],
  runtime: null,
  year: null,
  originalLanguage: null,
  directors: [],
  voteAverage: null,
  certification: null,
  ...overrides,
});

const of = (categories: Category[], criterion: Category['criterion']) =>
  categories
    .filter((c) => c.criterion === criterion)
    .map(({ key, label, tmdbIds }) => ({ key, label, tmdbIds }));

describe('automatic categories', () => {
  it('has nothing for an empty shelf', () => {
    expect(autoCategories([], today)).toEqual([]);
  });

  it('sorts genres from the fullest box, then by name, and skips unknown genres', () => {
    const a = film({ genres: [27, 35] });
    const b = film({ genres: [27, 424242] });
    const c = film({ genres: [18] });
    expect(of(autoCategories([a, b, c], today), 'genre')).toEqual([
      { key: 'genre:27', label: 'Horreur', tmdbIds: [a.tmdbId, b.tmdbId] },
      { key: 'genre:35', label: 'Comédie', tmdbIds: [a.tmdbId] },
      { key: 'genre:18', label: 'Drame', tmdbIds: [c.tmdbId] },
    ]);
  });

  it('tells live films, animation, documentaries and shorts apart', () => {
    const live = film({ genres: [28], runtime: 120 });
    const cartoon = film({ genres: [16], runtime: 30 });
    const docu = film({ genres: [99] });
    const both = film({ genres: [16, 99] });
    expect(of(autoCategories([cartoon, docu, live, both], today), 'type')).toEqual([
      { key: 'type:live', label: 'Film live', tmdbIds: [live.tmdbId] },
      { key: 'type:animation', label: 'Animation', tmdbIds: [cartoon.tmdbId, both.tmdbId] },
      { key: 'type:documentaire', label: 'Documentaire', tmdbIds: [docu.tmdbId, both.tmdbId] },
      { key: 'type:court', label: 'Court métrage', tmdbIds: [cartoon.tmdbId] },
    ]);
  });

  it('puts each runtime in one duration box, shortest first; unknown runtimes in none', () => {
    const films = [150, 89, 90, 119, 120, 149, null].map((runtime) => film({ runtime }));
    const ids = films.map((f) => f.tmdbId);
    expect(of(autoCategories(films, today), 'duree')).toEqual([
      { key: 'duree:moins-90', label: 'Moins de 1 h 30', tmdbIds: [ids[1]] },
      { key: 'duree:90-120', label: '1 h 30 à 2 h', tmdbIds: [ids[2], ids[3]] },
      { key: 'duree:120-150', label: '2 h à 2 h 30', tmdbIds: [ids[4], ids[5]] },
      { key: 'duree:plus-150', label: 'Plus de 2 h 30', tmdbIds: [ids[0]] },
    ]);
  });

  it('sorts eras from the oldest, with this year’s films last', () => {
    const films = [2026, 1985, 1969, 2003, 1971, null].map((year) => film({ year }));
    const ids = films.map((f) => f.tmdbId);
    expect(of(autoCategories(films, today), 'epoque')).toEqual([
      { key: 'epoque:avant-1970', label: 'Avant 1970', tmdbIds: [ids[2]] },
      { key: 'epoque:1970', label: 'Années 70', tmdbIds: [ids[4]] },
      { key: 'epoque:1980', label: 'Années 80', tmdbIds: [ids[1]] },
      { key: 'epoque:2000', label: 'Années 2000', tmdbIds: [ids[3]] },
      { key: 'epoque:2020', label: 'Années 2020', tmdbIds: [ids[0]] },
      { key: 'epoque:cette-annee', label: 'Sorti cette année', tmdbIds: [ids[0]] },
    ]);
  });

  it('names original languages in French', () => {
    const ko = film({ originalLanguage: 'ko' });
    const fr1 = film({ originalLanguage: 'fr' });
    const fr2 = film({ originalLanguage: 'fr' });
    expect(of(autoCategories([ko, fr1, fr2], today), 'langue')).toEqual([
      { key: 'langue:fr', label: 'Français', tmdbIds: [fr1.tmdbId, fr2.tmdbId] },
      { key: 'langue:ko', label: 'Coréen', tmdbIds: [ko.tmdbId] },
    ]);
    expect(languageLabel('ja')).toBe('Japonais');
  });

  it('shows the code when the language is unknown or invalid', () => {
    expect(languageLabel('xx')).toBe('XX');
    expect(languageLabel('not a code!')).toBe('NOT A CODE!');
  });

  it('gives a director a box only from two films', () => {
    const bong = { id: 21684, name: 'Bong Joon-ho' };
    const varda = { id: 6767, name: 'Agnès Varda' };
    const a = film({ directors: [bong] });
    const b = film({ directors: [bong, varda] });
    expect(of(autoCategories([a, b], today), 'realisateur')).toEqual([
      { key: 'realisateur:21684', label: 'Bong Joon-ho', tmdbIds: [a.tmdbId, b.tmdbId] },
    ]);
  });

  it('keeps top-rated films from 7.5', () => {
    const top = film({ voteAverage: 7.5 });
    const meh = film({ voteAverage: 7.4 });
    const unknown = film();
    expect(of(autoCategories([top, meh, unknown], today), 'note')).toEqual([
      { key: 'note:tres-bien-note', label: 'Très bien noté', tmdbIds: [top.tmdbId] },
    ]);
  });

  it('orders certifications from all audiences to unrated', () => {
    const films = [null, '18', 'TP', '12', '16', '10'] as const;
    const made = films.map((certification) => film({ certification }));
    expect(of(autoCategories(made, today), 'classification').map((c) => [c.key, c.label])).toEqual([
      ['classification:TP', 'Tous publics'],
      ['classification:10', 'Interdit aux moins de 10 ans'],
      ['classification:12', 'Interdit aux moins de 12 ans'],
      ['classification:16', 'Interdit aux moins de 16 ans'],
      ['classification:18', 'Interdit aux moins de 18 ans'],
      ['classification:non-classe', 'Non classé'],
    ]);
  });

  it('groups by criterion in the order the app shows them, each film once per box', () => {
    const a = film({
      genres: [27, 27],
      runtime: 100,
      year: 1999,
      originalLanguage: 'en',
      voteAverage: 8,
      certification: '16',
    });
    const criteria = autoCategories([a], today).map((c) => c.criterion);
    expect([...new Set(criteria)]).toEqual([
      'genre',
      'type',
      'duree',
      'epoque',
      'langue',
      'note',
      'classification',
    ]);
    expect(autoCategories([a], today)[0]).toEqual({
      key: 'genre:27',
      criterion: 'genre',
      label: 'Horreur',
      tmdbIds: [a.tmdbId],
    });
  });
});
