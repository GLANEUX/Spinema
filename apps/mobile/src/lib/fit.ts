import { theme } from '@spinema/shared';

/**
 * Android cuts a word too long for its key anywhere (« Documentair-e »). Knowing its width
 * beforehand, a key keeps the room it needs, or goes on the next row.
 */

/** Width of the letters of Archivo SemiBold, in hundredths of their size; the others are 60. */
const LETTERS = Object.fromEntries(
  (
    [
      [25, 'ijlî \u00a0'],
      [31, 'ftI’.,'],
      [36, 'r-:'],
      [54, 'ksvyz'],
      [56, 'acexéèêàç'],
      [63, 'FJLTZ'],
      [69, 'EÉPSVXY'],
      [73, 'ABCDHKNRU'],
      [76, 'w'],
      [79, 'GOQ'],
      [86, 'mM'],
      [100, 'W…'],
    ] as const
  ).flatMap(([width, letters]) => [...letters].map((letter) => [letter, width])),
) as Record<string, number>;

/** A hair more than measured; the heavy italics are wider. */
const WIDER: Partial<Record<string, number>> = {
  [theme.fonts.texteFort]: 1.01,
  [theme.fonts.imprime]: 1.18,
};

/** Width of the longest word of a text, at the normal size: a line may end at a space or a hyphen. */
export function longestWord(text: string, size: number, font: string = theme.fonts.texteFort) {
  const words = text.match(/[^ -]+-?|-[^ -]+/g) ?? [];
  const widths = words.map((word) =>
    font === theme.fonts.led
      ? // Every letter of the green screens is as wide as the others.
        word.length * 60
      : [...word].reduce((sum, letter) => sum + (LETTERS[letter] ?? 60), 0) * (WIDER[font] ?? 1),
  );
  return (Math.max(0, ...widths) * size) / 100;
}
