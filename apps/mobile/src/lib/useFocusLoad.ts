import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { messageOf } from './films';

/**
 * Loads what a screen shows, again each time it comes back to the front: a film may have been
 * added, seen or boxed elsewhere. The previous data stays on screen meanwhile.
 * `fetcher` must be stable (declared outside the component).
 */
export function useFocusLoad<T>(fetcher: (signal?: AbortSignal) => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setData(await fetcher(signal));
        setError(null);
      } catch (e) {
        if (!signal?.aborted) setError(messageOf(e));
      }
    },
    [fetcher],
  );

  useFocusEffect(
    useCallback(() => {
      const ctrl = new AbortController();
      void load(ctrl.signal);
      return () => ctrl.abort();
    }, [load]),
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return { data, setData, error, refreshing, refresh };
}
