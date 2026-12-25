import { useEffect, useState } from 'react';
import type { Film } from '@spinema/shared';
import { getFilm, messageOf } from './films';
import { useFilmKeys } from './useFilmKeys';

/** A film's page: all about it, and its keys, which never close it. */
export function useFilmPage(tmdbId: number) {
  const { show, loadBoxes, error: actionError, ...keys } = useFilmKeys<Film>();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    setError(null);
    getFilm(tmdbId, ctrl.signal)
      .then(show)
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setError(messageOf(e));
      });
    void loadBoxes(ctrl.signal);
    return () => ctrl.abort();
  }, [tmdbId, attempt, show, loadBoxes]);

  return { ...keys, loadBoxes, actionError, error, retry: () => setAttempt((n) => n + 1) };
}
