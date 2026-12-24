import { useCallback, useState } from 'react';

/** Films ticked in a list, in the order they were. */
export function usePicked() {
  const [picked, setPicked] = useState<number[]>([]);
  const toggle = useCallback(
    (tmdbId: number) =>
      setPicked((ids) =>
        ids.includes(tmdbId) ? ids.filter((id) => id !== tmdbId) : [...ids, tmdbId],
      ),
    [],
  );
  return { picked, toggle };
}
