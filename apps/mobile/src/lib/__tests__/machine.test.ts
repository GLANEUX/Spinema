import type { MachineFilm } from '@spinema/shared';
import {
  DEFAULT_SETTINGS,
  draw,
  filterCount,
  highestFor,
  isLocked,
  machinePool,
  parseSettings,
  pictureOf,
  randomInt,
  sourceFilms,
  surpriseQuery,
} from '../machine';

const film = (tmdbId: number, extra: Partial<MachineFilm> = {}): MachineFilm => ({
  tmdbId,
  title: `Film ${tmdbId}`,
  originalTitle: `Film ${tmdbId}`,
  year: 2000,
  posterPath: null,
  backdropPath: null,
  certification: 'TP',
  seen: false,
  runtime: 100,
  genres: [35],
  inMyList: true,
  collectionIds: [],
  ...extra,
});
const ids = (films: MachineFilm[]) => films.map((f) => f.tmdbId);

describe('machine settings', () => {
  it('falls back to the defaults for anything odd', () => {
    for (const odd of [
      null,
      'nope',
      { source: { kind: 'carton' }, list: 'x', maxCertification: 'x', maxRuntime: 77, genres: 'x' },
      { source: { kind: 'auto', key: 3 } },
    ])
      expect(parseSettings(odd)).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps what makes sense', () => {
    const settings = {
      source: { kind: 'carton', id: 'c1' },
      list: 'populaires',
      maxCertification: '12',
      maxRuntime: 120,
      genres: [27],
      includeSeen: true,
    };
    expect(parseSettings({ ...settings, genres: [27, 'x', 1.5], certifications: ['TP'] })).toEqual(
      settings,
    );
    for (const source of [{ kind: 'surprise' }, { kind: 'auto', key: 'genre:27' }])
      expect(parseSettings({ source }).source).toEqual(source);
  });

  it('counts those that leave films out', () => {
    expect(filterCount(DEFAULT_SETTINGS)).toBe(0);
    expect(
      filterCount({
        ...DEFAULT_SETTINGS,
        maxRuntime: 90,
        maxCertification: '12',
        genres: [27, 35],
        includeSeen: true,
      }),
    ).toBe(3);
  });

  it('asks for a surprise the same way for the same settings', () => {
    expect(surpriseQuery(DEFAULT_SETTINGS)).toBe('list=tendances&maxCertification=18');
    expect(
      decodeURIComponent(surpriseQuery({ ...DEFAULT_SETTINGS, maxRuntime: 90, genres: [80, 35] })),
    ).toBe('list=tendances&maxCertification=18&genres=35,80&maxRuntime=90');
  });
});

describe('machine pool', () => {
  const films = [
    film(1),
    film(2, { inMyList: false, collectionIds: ['c1'] }),
    film(3, { collectionIds: ['c1'], seen: true }),
    film(4, { certification: '16', runtime: 150, genres: [27] }),
    film(5, { certification: null, runtime: null }),
  ];
  const automatic = [
    { key: 'genre:27', criterion: 'genre' as const, label: 'Horreur', tmdbIds: [4] },
  ];

  it('draws from « À voir », from a box of mine or from an automatic one', () => {
    expect(ids(sourceFilms(films, { kind: 'a-voir' }, automatic))).toEqual([1, 3, 4, 5]);
    expect(ids(sourceFilms(films, { kind: 'carton', id: 'c1' }, automatic))).toEqual([2, 3]);
    expect(ids(sourceFilms(films, { kind: 'carton', id: 'gone' }, automatic))).toEqual([]);
    expect(ids(sourceFilms(films, { kind: 'auto', key: 'genre:27' }, automatic))).toEqual([4]);
    expect(ids(sourceFilms(films, { kind: 'auto', key: 'genre:1' }, automatic))).toEqual([]);
  });

  it('leaves seen films out unless asked, and applies the filters', () => {
    const left = (patch: object) => ids(machinePool(films, 30, { ...DEFAULT_SETTINGS, ...patch }));
    expect(left({})).toEqual([1, 2, 4, 5]);
    expect(left({ includeSeen: true })).toEqual([1, 2, 3, 4, 5]);
    expect(left({ maxRuntime: 120 })).toEqual([1, 2, 5]);
    expect(left({ genres: [27] })).toEqual([4]);
    // Unrated: maybe not for everyone.
    expect(left({ maxCertification: 'TP' })).toEqual([1, 2]);
  });

  it('keeps a minor away from films above their age and unrated ones', () => {
    expect(ids(machinePool(films, 15, DEFAULT_SETTINGS))).toEqual([1, 2]);
    expect(highestFor(15, '18')).toBe('12');
    expect(highestFor(15, '10')).toBe('10');
    expect(highestFor(30, '18')).toBe('18');
    expect(isLocked('16', 15)).toBe(true);
    expect(isLocked('12', 15)).toBe(false);
  });
});

describe('a draw', () => {
  it('brings each film once before one comes again', () => {
    const pool = [film(1), film(2), film(3)];
    let passed: number[] = [];
    const out: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      const drawn = draw(pool, passed);
      expect(drawn.reel[drawn.winnerIndex]).toEqual(drawn.winner);
      passed = drawn.passed;
      out.push(drawn.winner.tmdbId);
    }
    expect(new Set(out.slice(0, 3)).size).toBe(3);
    expect(new Set(out.slice(3)).size).toBe(3);
  });

  it('takes numbers in range', () => {
    for (let i = 0; i < 50; i += 1) {
      const n = randomInt(3);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(3);
    }
  });

  it('shows the wide picture of a film, else its poster, else none', () => {
    expect(pictureOf({ backdropPath: '/b.jpg', posterPath: '/p.jpg' })).toContain('/b.jpg');
    expect(pictureOf({ backdropPath: null, posterPath: '/p.jpg' })).toContain('/p.jpg');
    expect(pictureOf({ backdropPath: null, posterPath: null })).toBeNull();
  });
});
