import { useCallback, useEffect, useRef, useState } from 'react';
import type { MachineFilm, SurpriseFilms } from '@spinema/shared';
import { getSurprise, messageOf } from './films';

const NONE: MachineFilm[] = [];

/**
 * The films « Surprise » draws from, fetched ahead so that the machine starts at once. `query`
 * is null while the machine draws from elsewhere; nothing is asked while its settings are
 * being changed (`waiting`).
 */
export function useSurprise(query: string | null, waiting: boolean) {
  const [found, setFound] = useState<({ query: string } & SurpriseFilms) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  /** What was last fetched: the same settings again are not a reason to ask again. */
  const done = useRef('');

  useEffect(() => {
    const wanted = `${round} ${query}`;
    if (query === null || waiting || done.current === wanted) return;
    const ctrl = new AbortController();
    setError(null);
    getSurprise(query, ctrl.signal)
      .then((answer) => {
        done.current = wanted;
        setFound({ query, ...answer });
      })
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setError(messageOf(e));
      });
    return () => ctrl.abort();
  }, [query, waiting, round]);

  return {
    films: found?.films ?? NONE,
    /** « Pour toi » does not know my tastes yet: these are trends. */
    learning: (found?.missing ?? 0) > 0,
    /** Other settings than those of the films at hand. */
    stale: query !== null && found?.query !== query,
    error,
    /** Other films, or another try; those at hand stay until they come. */
    again: useCallback(() => setRound((n) => n + 1), []),
  };
}
