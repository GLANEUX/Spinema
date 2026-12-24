import {
  filmCount,
  formatDay,
  formatNote,
  formatRuntime,
  listOf,
  shortDate,
  sinceDate,
} from '../format';

const plain = (text: string) => text.replace(/\u00a0/g, ' ');
const now = new Date(2026, 11, 24, 9, 0);
const at = (year: number, month: number, day: number, hour = 12) =>
  new Date(year, month - 1, day, hour).toISOString();

describe('what is written in French', () => {
  it('writes durations and ratings', () => {
    expect([12, 60, 65, 100, 194].map((m) => plain(formatRuntime(m)))).toEqual([
      '12 min',
      '1 h',
      '1 h 05',
      '1 h 40',
      '3 h 14',
    ]);
    expect(formatNote(7.84)).toBe('7,8');
    expect(formatNote(8)).toBe('8,0');
  });

  it('writes release dates, without moving them to another time zone', () => {
    expect(plain(formatDay('2019-11-27'))).toBe('27 novembre 2019');
    expect(plain(formatDay('2001-02-01'))).toBe('1er février 2001');
  });

  it('writes when a film was added, by the days of the calendar', () => {
    const dates = [at(2026, 12, 24, 1), at(2026, 12, 23, 23), at(2026, 12, 1), at(2025, 12, 31)];
    expect(dates.map((d) => plain(shortDate(d, now)))).toEqual([
      'Aujourd’hui',
      'Hier',
      '1er déc.',
      'déc. 2025',
    ]);
    const ages = [...dates, at(2026, 11, 20), at(2025, 6, 1), at(2023, 6, 1)];
    expect(ages.map((d) => sinceDate(d, now))).toEqual([
      'aujourd’hui',
      'hier',
      'il y a 23 jours',
      'il y a 11 mois',
      'il y a 1 mois',
      'il y a 1 an',
      'il y a 3 ans',
    ]);
    // A phone running late: never a day in the future.
    expect(shortDate(at(2026, 12, 25), now)).toBe('Aujourd’hui');
  });

  it('writes lists and counts', () => {
    expect([[], ['a'], ['a', 'b'], ['a', 'b', 'c']].map(listOf)).toEqual([
      '',
      'a',
      'a et b',
      'a, b et c',
    ]);
    expect([0, 1, 2].map(filmCount)).toEqual(['0 film', '1 film', '2 films']);
  });
});
