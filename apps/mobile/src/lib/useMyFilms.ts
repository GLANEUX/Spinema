import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import type { FilmSummary } from '@spinema/shared';
import { addToMyList, getMyFilms, inTurn, messageOf, removeFromMyList } from './films';

/** Where a film of a shelf stands among mine. */
export type Place = 'a-voir' | 'vu' | null;
interface Mine {
  toSee: ReadonlySet<number>;
  seen: ReadonlySet<number>;
}

/**
 * Which films of the shelves are mine, and the « + » in their corner. It shows at once, then goes
 * to the API; refused, it goes back and `error` says why.
 */
export function useMyFilms() {
  const [mine, setMine] = useState<Mine>({ toSee: new Set(), seen: new Set() });
  const [error, setError] = useState<{ id: number; text: string } | null>(null);
  const latest = useRef(mine);
  const loading = useRef<AbortController | null>(null);

  const put = useCallback((next: Mine) => {
    latest.current = next;
    setMine(next);
  }, []);

  const load = useCallback(() => {
    const ctrl = new AbortController();
    loading.current?.abort();
    loading.current = ctrl;
    getMyFilms(ctrl.signal)
      .then(({ toSee, seen }) => {
        if (!ctrl.signal.aborted) put({ toSee: new Set(toSee), seen: new Set(seen) });
      })
      // Without the network, the shelves say so themselves.
      .catch(() => {})
      .finally(() => {
        if (loading.current === ctrl) loading.current = null;
      });
    return () => ctrl.abort();
  }, [put]);
  // Again each time the page comes back: a film's page changes it too.
  useFocusEffect(load);

  const toggle = useCallback(
    (film: Pick<FilmSummary, 'tmdbId'>) => {
      const { tmdbId } = film;
      const had = latest.current.toSee.has(tmdbId);
      const set = (inside: boolean) => {
        const toSee = new Set(latest.current.toSee);
        if (inside) toSee.add(tmdbId);
        else toSee.delete(tmdbId);
        put({ ...latest.current, toSee });
      };
      // An answer on its way does not know this change.
      const late = loading.current;
      late?.abort();
      setError(null);
      set(!had);
      void inTurn<unknown>(() => (had ? removeFromMyList(tmdbId) : addToMyList(tmdbId)))
        .catch((e: unknown) => {
          set(had);
          setError({ id: Date.now(), text: messageOf(e) });
        })
        .finally(() => {
          if (late) load();
        });
    },
    [load, put],
  );

  return {
    count: mine.toSee.size,
    placeOf: (tmdbId: number): Place =>
      mine.seen.has(tmdbId) ? 'vu' : mine.toSee.has(tmdbId) ? 'a-voir' : null,
    toggle,
    error,
    dropError: useCallback(() => setError(null), []),
  };
}
export type MyFilms = ReturnType<typeof useMyFilms>;
