import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Image } from 'react-native';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { GENRES, MIN_POOL_SIZE, type MachineFilm, type NowShowing } from '@spinema/shared';
import type { ReelSpin } from '../components/TvReel';
import {
  ejectFilm,
  getCategories,
  getCollections,
  getMachine,
  getNowShowing,
  inTurn,
  markSeen,
  messageOf,
  showFilm,
  unmarkSeen,
} from './films';
import {
  DEFAULT_SETTINGS,
  draw,
  machinePool,
  parseSettings,
  pictureOf,
  sourceFilms,
  surpriseQuery,
  type MachineSettings,
  type Source,
} from './machine';
import { loadMachineSettings, loadSound, saveMachineSettings, takeAsked } from './settings';
import { buzz, play } from './sound';
import { NOTED, useFilmKeys } from './useFilmKeys';
import { useFocusLoad } from './useFocusLoad';
import { useReduceMotion } from './useReduceMotion';
import { useSurprise } from './useSurprise';

/** Pause between the reel stopping and the film filling the TV. */
const REVEAL_MS = 600;

/**
 * Choosing where to draw, the reel running, the film that came out, or the one kept for tonight.
 */
export type Stage = 'choose' | 'spinning' | 'result' | 'tonight';

async function getRoom(signal?: AbortSignal) {
  const [setup, boxes, automatic, nowShowing] = await Promise.all([
    getMachine(signal),
    getCollections(signal),
    getCategories(signal),
    getNowShowing(signal),
  ]);
  return { ...setup, boxes, automatic, nowShowing };
}

/** Everything the machine knows and does; `open` while its remote is out. */
export function useMachine(open: boolean) {
  const { data, setData, error: loadError, refreshing, refresh } = useFocusLoad(getRoom);
  const [saved, setSaved] = useState<MachineSettings>(DEFAULT_SETTINGS);
  const [soundOn, setSoundOn] = useState(true);
  const [reel, setReel] = useState<ReelSpin | null>(null);
  /** « Piocher autre chose »: tonight's film stays, the machine shows. */
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const { film: winner, show, tell, undoing, setError, ...keys } = useFilmKeys<MachineFilm>();
  const passed = useRef<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const still = useReduceMotion();
  const focused = useIsFocused();
  useEffect(() => () => clearTimeout(timer.current), []);

  // Again each time the tab comes back: the sound is set in « Moi », and « Piocher dans ce
  // carton » changes where the machine draws from.
  useFocusEffect(
    useCallback(() => {
      if (takeAsked()) {
        setChoosing(true);
        show(null);
      }
      void loadSound().then(setSoundOn);
      void loadMachineSettings().then((raw) => setSaved(parseSettings(raw)));
    }, [show]),
  );

  /** The name of the box the machine draws from, undefined for another source or a box gone. */
  const nameOf = (source: Source) =>
    source.kind === 'carton'
      ? data?.boxes.find((box) => box.id === source.id)?.name
      : source.kind === 'auto'
        ? data?.automatic.find((box) => box.key === source.key)?.label
        : undefined;
  const boxName = nameOf(saved.source);
  const inBox = saved.source.kind === 'carton' || saved.source.kind === 'auto';
  // A box thrown away since: back to the whole list.
  const settings = useMemo<MachineSettings>(
    () => (data && inBox && !boxName ? { ...saved, source: DEFAULT_SETTINGS.source } : saved),
    [saved, data, inBox, boxName],
  );

  const { source } = settings;
  const surprising = source.kind === 'surprise';
  const surprise = useSurprise(data && surprising ? surpriseQuery(settings) : null, open);
  const films = useMemo(
    () =>
      !data
        ? []
        : source.kind === 'surprise'
          ? surprise.films
          : sourceFilms(data.films, source, data.automatic),
    [data, source, surprise.films],
  );
  const pool = useMemo(
    () => (data ? machinePool(films, data.age, settings) : []),
    [data, films, settings],
  );
  /** The genres one may ask for: any of them for « Surprise », those of my films otherwise. */
  const genres = useMemo(
    () => (surprising ? Object.keys(GENRES).map(Number) : genresOf(films)),
    [surprising, films],
  );

  // Back from the page of the film that came out: it may be kept elsewhere now.
  const mine = data?.films;
  useEffect(() => {
    if (!mine || !winner) return;
    const {
      inMyList = false,
      seen = false,
      collectionIds = [],
    } = mine.find((f) => f.tmdbId === winner.tmdbId) ?? {};
    show({ ...winner, inMyList, seen, collectionIds });
  }, [mine]);

  const nowShowing = data?.nowShowing ?? null;
  const setShowing = (next: NowShowing | null) => setData((d) => d && { ...d, nowShowing: next });
  const stage: Stage = reel
    ? 'spinning'
    : winner
      ? 'result'
      : nowShowing && !choosing
        ? 'tonight'
        : 'choose';

  function change(patch: Partial<MachineSettings>) {
    const next = { ...settings, ...patch };
    if (patch.source && data && patch.source.kind !== 'surprise') {
      // A genre none of its films has would empty the machine without a word.
      const there = genresOf(sourceFilms(data.films, patch.source, data.automatic));
      next.genres = next.genres.filter((g) => there.includes(g));
    }
    setSaved(next);
    void saveMachineSettings(next);
  }

  function pull() {
    if (reel || pool.length < MIN_POOL_SIZE) return;
    show(null);
    setError(null);
    const drawn = draw(pool, passed.current);
    passed.current = drawn.passed;
    const film = drawn.winner;
    // On its way while the reel runs.
    const picture = pictureOf(film);
    if (picture) void Image.prefetch(picture).catch(() => {});
    setReel({ id: Date.now(), films: drawn.reel, winnerIndex: drawn.winnerIndex });
  }

  function stopped() {
    if (!reel) return;
    const film = reel.films[reel.winnerIndex] as MachineFilm;
    if (focused) {
      play('clunk', soundOn);
      buzz('stop');
      AccessibilityInfo.announceForAccessibility(`${film.title} est sorti de la machine.`);
    }
    timer.current = setTimeout(
      () => {
        setReel(null);
        show(film);
      },
      still ? 0 : REVEAL_MS,
    );
  }

  /** Puts the film that came out away: other surprises for next time, and my lists as they are. */
  function putAway() {
    show(null);
    if (surprising) surprise.again();
    void refresh();
  }

  /** From a film that came out to the choice, and from there to tonight's film. */
  const back = stage === 'result' ? putAway : choosing && nowShowing ? goToTonight : null;
  function goToTonight() {
    setChoosing(false);
  }
  const backRef = useRef(back);
  backRef.current = back;
  useFocusEffect(
    useCallback(() => {
      const key = BackHandler.addEventListener('hardwareBackPress', () => {
        const go = backRef.current;
        go?.();
        return go !== null;
      });
      return () => key.remove();
    }, []),
  );

  // --- Tonight's film: one at a time, replaced by the next. ---

  /** « Annuler »: `film` takes the TV again, whatever took it off. */
  const putBack = (film: NowShowing, after: NowShowing | null, work?: () => Promise<unknown>) =>
    undoing(async () => {
      setShowing(film);
      setChoosing(false);
      try {
        await inTurn(async () => {
          await work?.();
          await showFilm(film.film.tmdbId);
        });
      } catch (e) {
        setShowing(after);
        setError(messageOf(e));
      }
      void refresh();
    });

  /** « On le regarde ce soir ». */
  async function keep() {
    if (!winner) return;
    setBusy(true);
    setError(null);
    try {
      const showing = await inTurn(() => showFilm(winner.tmdbId));
      setShowing(showing);
      setChoosing(false);
      putAway();
      play('fanfare', soundOn);
      buzz('success');
      if (nowShowing && nowShowing.film.tmdbId !== winner.tmdbId)
        tell({
          icon: 'lecture',
          text: `À la place de «\u00a0${nowShowing.film.title}\u00a0»`,
          undo: putBack(nowShowing, showing),
        });
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  }

  /** Takes tonight's film off the TV at once, and says it on a ticket. */
  async function takeOff(
    said: { icon: 'vu' | 'ejecter'; text: string },
    work: () => Promise<unknown>,
    undo?: () => Promise<unknown>,
    onOpinion?: (liked: boolean) => void,
  ) {
    if (!nowShowing) return;
    setError(null);
    setShowing(null);
    try {
      await inTurn(work);
      tell({ ...said, undo: putBack(nowShowing, null, undo), onOpinion });
      void refresh();
    } catch (e) {
      setShowing(nowShowing);
      setError(messageOf(e));
    }
  }

  function seen() {
    const tmdbId = nowShowing?.film.tmdbId as number;
    // Seen before already: « Annuler » leaves that as it was.
    const already = data?.films.some((f) => f.tmdbId === tmdbId && f.seen);
    return takeOff(
      { icon: 'vu', text: 'Rangé dans tes films déjà vus' },
      () => markSeen(tmdbId),
      already ? undefined : () => unmarkSeen(tmdbId),
      (liked) => void rate(tmdbId, liked),
    );
  }

  /** « J'ai aimé » or « Pas pour moi », on the ticket of a film just seen. */
  async function rate(tmdbId: number, liked: boolean) {
    setError(null);
    try {
      await inTurn(() => markSeen(tmdbId, liked));
      tell({
        ...NOTED(liked),
        undo: undoing(async () => {
          await inTurn(() => markSeen(tmdbId, null)).catch((e: unknown) => setError(messageOf(e)));
        }),
      });
    } catch (e) {
      setError(messageOf(e));
    }
  }

  return {
    ...keys,
    data,
    loadError: data ? null : loadError,
    refreshing,
    refresh,
    settings,
    boxName,
    change,
    pool,
    genres,
    surprise,
    stage,
    reel,
    winner,
    nowShowing,
    busy,
    still,
    tick: () => {
      if (focused) play('tick', soundOn);
    },
    pull,
    stopped,
    keep,
    back,
    chooseAgain: () => setChoosing(true),
    seen,
    eject: () => takeOff({ icon: 'ejecter', text: 'Sorti du magnétoscope' }, ejectFilm),
  };
}

/** The genres of these films. */
const genresOf = (films: readonly MachineFilm[]) => [
  ...new Set(films.flatMap((f) => f.genres.filter((g) => GENRES[g]))),
];
