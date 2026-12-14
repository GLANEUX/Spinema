import type { MachineFilm } from '@spinema/shared';
import {
  DEFAULT_SETTINGS,
  certificationsFor,
  machinePool,
  parseSettings,
  randomInt,
  sourceFilms,
} from '../machine';

const film = (tmdbId: number, extra: Partial<MachineFilm> = {}): MachineFilm => ({
  tmdbId,
  title: `Film ${tmdbId}`,
  originalTitle: `Film ${tmdbId}`,
  year: 2000,
  posterPath: null,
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
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('nope')).toEqual(DEFAULT_SETTINGS);
    expect(
      parseSettings({
        source: { kind: 'carton' },
        certifications: 'x',
        maxRuntime: 77,
        genres: 'x',
      }),
    ).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps what makes sense', () => {
    expect(
      parseSettings({
        source: { kind: 'carton', id: 'c1' },
        certifications: ['18', 'TP', 'XX'],
        maxRuntime: 120,
        genres: [27, 'x', 1.5],
        includeSeen: true,
      }),
    ).toEqual({
      source: { kind: 'carton', id: 'c1' },
      certifications: ['TP', '18'],
      maxRuntime: 120,
      genres: [27],
      includeSeen: true,
    });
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

  it('draws from « À voir » or from a box, and from « À voir » again if the box is gone', () => {
    expect(ids(sourceFilms(films, { kind: 'a-voir' }))).toEqual([1, 3, 4, 5]);
    expect(ids(sourceFilms(films, { kind: 'carton', id: 'c1' }))).toEqual([2, 3]);
    expect(ids(sourceFilms(films, { kind: 'carton', id: 'gone' }))).toEqual([]);
  });

  it('leaves seen films out unless asked, and applies the filters', () => {
    expect(ids(machinePool(films, 30, DEFAULT_SETTINGS))).toEqual([1, 4, 5]);
    expect(ids(machinePool(films, 30, { ...DEFAULT_SETTINGS, includeSeen: true }))).toEqual([
      1, 3, 4, 5,
    ]);
    expect(ids(machinePool(films, 30, { ...DEFAULT_SETTINGS, maxRuntime: 120 }))).toEqual([1, 5]);
    expect(ids(machinePool(films, 30, { ...DEFAULT_SETTINGS, genres: [27] }))).toEqual([4]);
    expect(ids(machinePool(films, 30, { ...DEFAULT_SETTINGS, certifications: ['TP'] }))).toEqual([
      1, 5,
    ]);
  });

  it('keeps a minor away from films above their age and unrated ones', () => {
    expect(ids(machinePool(films, 15, DEFAULT_SETTINGS))).toEqual([1]);
    expect(certificationsFor(15)).toEqual(['TP', '10', '12']);
  });

  it('draws numbers in range', () => {
    for (let i = 0; i < 50; i += 1) {
      const n = randomInt(3);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(3);
    }
  });
});
