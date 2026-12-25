import { useEffect, useRef, useState } from 'react';
import { MIN_POOL_SIZE } from '@spinema/shared';
import { goTo, offerMachine, useStage } from './guide';
import { NO_FILTER } from './machine';
import type { useMachine } from './useMachine';

/**
 * The first draw of a new account, on the real machine: it takes the films just kept, says when
 * it is ready, and that a film came out.
 */
export function useGuidedDraw(m: ReturnType<typeof useMachine>) {
  const stage = useStage();
  const asked = stage === 'draw';
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(m);
  latest.current = m;

  useEffect(() => {
    if (!asked) return;
    // As a new machine, whatever was asked of it on this phone before.
    latest.current.chooseAgain();
    latest.current.change({ source: { kind: 'a-voir' }, ...NO_FILTER });
    let here = true;
    void latest.current.refresh().then(() => here && setLoaded(true));
    return () => {
      here = false;
      setLoaded(false);
    };
  }, [asked]);

  const status = !loaded ? 'waiting' : m.pool.length >= MIN_POOL_SIZE ? 'ready' : 'failed';
  useEffect(() => {
    if (!asked) return;
    offerMachine({ status, pull: () => latest.current.pull() });
    return () => offerMachine(null);
  }, [asked, status]);

  const out = stage === 'drawing' && m.stage === 'result';
  useEffect(() => {
    if (out) goTo('drawn');
  }, [out]);

  return asked;
}
