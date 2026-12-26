import { theme } from '@spinema/shared';
import { longestWord } from '../fit';

/** Measured in the font files, at size 100. */
const REAL = {
  Documentaire: 651,
  Réalisateur: 526,
  'Science-fiction': 405,
  'Mieux notés': 279,
  'Avant 1970': 269,
  '-16': 148,
};

describe('the width of a word on a key', () => {
  it('is that of the font, never less, for the longest word of the text', () => {
    for (const [text, real] of Object.entries(REAL)) {
      const width = longestWord(text, 100);
      expect(width).toBeGreaterThan(real * 0.99);
      expect(width).toBeLessThan(real * 1.08);
    }
  });

  it('follows the size, and the font', () => {
    expect(longestWord('Piocher', 22)).toBeCloseTo(longestWord('Piocher', 11) * 2);
    // The heavy italics are wider; every letter of the green screens has the same width.
    expect(longestWord('Piocher', 100, theme.fonts.imprime)).toBeGreaterThan(415);
    expect(longestWord('Il Wallon', 10, theme.fonts.led)).toBe(36);
    expect(longestWord('', 16)).toBe(0);
  });
});
