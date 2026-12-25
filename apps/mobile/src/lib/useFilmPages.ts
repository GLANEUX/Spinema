import { useCallback, useEffect, useRef, useState } from 'react';
import type { FilmSearch, FilmSummary } from '@spinema/shared';

type Find = (page: number, signal: AbortSignal) => Promise<FilmSearch>;
interface Found {
  films: FilmSummary[];
  page: number;
  totalPages: number;
}
const NOTHING: Found = { films: [], page: 0, totalPages: 0 };
/** A page may come empty, its films being above my age: a few more are looked at. */
const EMPTY_PAGES = 4;

/**
 * Films that come page by page, for as long as one scrolls. `find` must be stable: another one
 * starts again from the first page, after `delay`; null finds nothing.
 */
export function useFilmPages(find: Find | null, delay = 0) {
  const [found, setFound] = useState<Found>(NOTHING);
  const [status, setStatus] = useState<'loading' | 'done' | 'failed'>('loading');
  const [error, setError] = useState<unknown>(null);
  const [more, setMore] = useState<'no' | 'loading' | 'failed'>('no');
  const [attempt, setAttempt] = useState(0);
  const running = useRef<AbortController | null>(null);
  const wait = useRef(delay);
  wait.current = delay;

  const load = useCallback(async (look: Find, before: Found) => {
    running.current?.abort();
    const ctrl = new AbortController();
    running.current = ctrl;
    let next = before;
    try {
      for (let i = 0; i < EMPTY_PAGES; i += 1) {
        const answer = await look(next.page + 1, ctrl.signal);
        if (ctrl.signal.aborted) return;
        // Pages can overlap when their order moves between two of them.
        const known = new Set(next.films.map((f) => f.tmdbId));
        const fresh = answer.results.filter((f) => !known.has(f.tmdbId));
        next = {
          films: [...next.films, ...fresh],
          page: answer.page,
          totalPages: answer.totalPages,
        };
        if (fresh.length > 0 || answer.page >= answer.totalPages) break;
      }
      setFound(next);
      setStatus('done');
      setMore('no');
    } catch (e) {
      if (ctrl.signal.aborted) return;
      if (before.page > 0) setMore('failed');
      else {
        setError(e);
        setStatus('failed');
      }
    }
  }, []);

  useEffect(() => {
    running.current?.abort();
    setFound(NOTHING);
    setStatus('loading');
    setMore('no');
    if (!find) return;
    const timer = setTimeout(() => void load(find, NOTHING), wait.current);
    return () => clearTimeout(timer);
  }, [find, attempt, load]);

  // Leaving the page for good: no answer should land on it afterwards.
  useEffect(() => () => running.current?.abort(), []);

  return {
    films: found.films,
    status,
    error,
    more,
    /** There are other pages. */
    goesOn: found.page < found.totalPages,
    next() {
      if (!find || status !== 'done' || more === 'loading' || found.page >= found.totalPages)
        return;
      setMore('loading');
      void load(find, found);
    },
    again: useCallback(() => setAttempt((n) => n + 1), []),
  };
}
export type FilmPages = ReturnType<typeof useFilmPages>;
