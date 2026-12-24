/** How dates, durations and ratings are written, in French. */

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];
const SHORT = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];
/** Never cut « 1 h 40 » or « 22 déc. » at the end of a line. */
const NBSP = '\u00a0';

export const formatNote = (note: number) => note.toFixed(1).replace('.', ',');

export function formatRuntime(minutes: number): string {
  if (minutes < 60) return `${minutes}${NBSP}min`;
  const rest = minutes % 60;
  const hours = `${Math.floor(minutes / 60)}${NBSP}h`;
  return rest ? `${hours}${NBSP}${String(rest).padStart(2, '0')}` : hours;
}

const dayOf = (day: number) => (day === 1 ? '1er' : String(day));

/** « 27 novembre 2019 », from the « 2019-11-27 » of a release date. */
export function formatDay(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number];
  return `${dayOf(day)}${NBSP}${MONTHS[month - 1]} ${year}`;
}

/** Whole days between two moments, by the calendar of the phone. */
function daysBetween(from: Date, to: Date): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  // Rounded: a day lasts 23 or 25 hours when the clocks change.
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86_400_000));
}

/** The date an item joined a list, short enough for a poster's corner. */
export function shortDate(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const days = daysBetween(date, now);
  if (days === 0) return 'Aujourd’hui';
  if (days === 1) return 'Hier';
  const month = SHORT[date.getMonth()] as string;
  return date.getFullYear() === now.getFullYear()
    ? `${dayOf(date.getDate())}${NBSP}${month}`
    : `${month}${NBSP}${date.getFullYear()}`;
}

/** The same date in a sentence: « aujourd’hui », « il y a 12 jours », « il y a 3 mois ». */
export function sinceDate(iso: string, now = new Date()): string {
  const days = daysBetween(new Date(iso), now);
  if (days === 0) return 'aujourd’hui';
  if (days === 1) return 'hier';
  if (days < 31) return `il y a ${days} jours`;
  if (days < 365) return `il y a ${Math.floor(days / 30.5)} mois`;
  const years = Math.floor(days / 365);
  return `il y a ${years} an${years > 1 ? 's' : ''}`;
}

/** « comédie, crime et mystère » */
export const listOf = (items: string[]): string =>
  items.length < 2
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`;

export const filmCount = (n: number) => `${n} film${n > 1 ? 's' : ''}`;
