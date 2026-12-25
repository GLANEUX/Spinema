import { useEffect, useState } from 'react';
import type { Film, FilmSummary } from '@spinema/shared';
import { getCloseFilms, getFilm, messageOf } from './films';
import { useFilmKeys } from './useFilmKeys';

/** A film's page: all about it, and its keys, which never close it. */
export function useFilmPage(tmdbId: number) {
  const { show, loadBoxes, error: actionError, ...keys } = useFilmKeys<Film>();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** « Dans le même esprit »: a bonus, so nothing is said when it does not come. */
  const [closeFilms, setCloseFilms] = useState<FilmSummary[]>([]);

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

  const here = keys.film?.tmdbId === tmdbId;
  useEffect(() => {
    // After the page itself: the film is then known to the API.
    if (!here) return;
    const ctrl = new AbortController();
    getCloseFilms(tmdbId, ctrl.signal)
      .then(setCloseFilms)
      .catch(() => {});
    return () => ctrl.abort();
  }, [here, tmdbId]);

  return {
    ...keys,
    loadBoxes,
    closeFilms,
    actionError,
    error,
    retry: () => setAttempt((n) => n + 1),
  };
}
