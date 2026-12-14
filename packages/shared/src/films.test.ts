import { describe, expect, it } from 'vitest';
import { canSee, frenchCertification, genreNames, tmdbImage } from './films';

const release = (country: string, ...certifications: string[]) => ({
  iso_3166_1: country,
  release_dates: certifications.map((certification) => ({ certification })),
});

describe('French certification', () => {
  it('takes the French visa, whatever its spelling', () => {
    expect(frenchCertification([release('FR', 'U')])).toBe('TP');
    expect(frenchCertification([release('FR', 'TP')])).toBe('TP');
    expect(frenchCertification([release('FR', '-12')])).toBe('12');
    expect(frenchCertification([release('FR', '', ' 16 ')])).toBe('16');
    expect(frenchCertification([release('US', 'R'), release('FR', '18')])).toBe('18');
    expect(frenchCertification([release('FR', '10')])).toBe('10');
  });

  it('falls back on the US rating converted', () => {
    expect(frenchCertification([release('FR', ''), release('US', 'G')])).toBe('TP');
    expect(frenchCertification([release('US', 'PG')])).toBe('10');
    expect(frenchCertification([release('US', 'NR', 'PG-13')])).toBe('12');
    expect(frenchCertification([release('US', 'R')])).toBe('16');
    expect(frenchCertification([release('US', 'NC-17')])).toBe('18');
  });

  it('is null when nobody rated it', () => {
    expect(frenchCertification([])).toBeNull();
    expect(frenchCertification([release('DE', '12'), release('US', 'NR')])).toBeNull();
  });
});

describe('who may see a film', () => {
  it('follows the visa, and keeps unrated films for adults', () => {
    expect(canSee('TP', 15)).toBe(true);
    expect(canSee('16', 15)).toBe(false);
    expect(canSee('16', 16)).toBe(true);
    expect(canSee('18', 17)).toBe(false);
    expect(canSee(null, 17)).toBe(false);
    expect(canSee(null, 18)).toBe(true);
  });
});

describe('helpers', () => {
  it('names genres in French and skips unknown ids', () => {
    expect(genreNames([16, 35, 999])).toEqual(['Animation', 'Comédie']);
  });

  it('builds TMDB image addresses', () => {
    expect(tmdbImage('/a.jpg')).toBe('https://image.tmdb.org/t/p/w342/a.jpg');
    expect(tmdbImage('/a.jpg', 'w780')).toBe('https://image.tmdb.org/t/p/w780/a.jpg');
  });
});
