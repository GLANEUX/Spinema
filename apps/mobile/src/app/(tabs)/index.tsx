import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  MIN_POOL_SIZE,
  spin as drawSpin,
  theme,
  type CollectionSummary,
  type MachineFilm,
  type MachineSetup,
  type NowShowing,
} from '@spinema/shared';
import { Icon } from '../../components/Icon';
import { Key } from '../../components/Key';
import { Logo } from '../../components/Logo';
import { Note } from '../../components/Memo';
import { Reel, type ReelSpin } from '../../components/Reel';
import { Remote } from '../../components/Remote';
import { Tv } from '../../components/Tv';
import type { IconName } from '../../components/icons';
import {
  ejectFilm,
  getCollections,
  getMachine,
  getNowShowing,
  markSeen,
  messageOf,
  showFilm,
} from '../../lib/films';
import {
  DEFAULT_SETTINGS,
  machinePool,
  parseSettings,
  randomInt,
  type MachineSettings,
} from '../../lib/machine';
import { loadMachineSettings, loadSound, saveMachineSettings } from '../../lib/settings';
import { buzz, play } from '../../lib/sound';
import { useReduceMotion } from '../../lib/useReduceMotion';

/** Pause between the reel stopping and the TV showing the film. */
const REVEAL_MS = 600;
const IDLE_SPINES = 14;

/**
 * « Piocher » (mockup, machine): the reel of cassettes, the TV with what is « À l'affiche », the
 * VCR and the remote. In the personal space the draw runs on the phone (PLAN.md « Dans l'espace
 * perso »): no vote, keep it or rewind.
 */
export default function Machine() {
  const [setup, setSetup] = useState<MachineSetup | null>(null);
  const [boxes, setBoxes] = useState<CollectionSummary[]>([]);
  const [nowShowing, setNowShowing] = useState<NowShowing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<MachineSettings>(DEFAULT_SETTINGS);
  const [soundOn, setSoundOn] = useState(true);
  const reduceMotion = useReduceMotion();
  const [remote, setRemote] = useState(false);
  const [reel, setReel] = useState<ReelSpin | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<MachineFilm | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const [machine, collections, showing] = await Promise.all([
        getMachine(signal),
        getCollections(signal),
        getNowShowing(signal),
      ]);
      setSetup(machine);
      setBoxes(collections);
      setNowShowing(showing);
      setError(null);
    } catch (e) {
      if (!signal?.aborted) setError(messageOf(e));
    }
  }, []);

  // Again each time the tab comes back: films, boxes and the sound setting change elsewhere, and
  // « Piocher dans ce carton » changes where the machine draws from.
  useFocusEffect(
    useCallback(() => {
      const ctrl = new AbortController();
      void load(ctrl.signal);
      void loadSound().then(setSoundOn);
      void loadMachineSettings().then((raw) => setSaved(parseSettings(raw)));
      return () => ctrl.abort();
    }, [load]),
  );

  const { source } = saved;
  const from = source.kind === 'carton' ? boxes.find((box) => box.id === source.id) : undefined;
  // A box thrown away since: back to the whole list.
  const settings = useMemo<MachineSettings>(
    () =>
      setup && saved.source.kind === 'carton' && !from
        ? { ...saved, source: DEFAULT_SETTINGS.source }
        : saved,
    [saved, setup, from],
  );

  const pool = useMemo(
    () => (setup ? machinePool(setup.films, setup.age, settings) : []),
    [setup, settings],
  );

  function changeSettings(next: MachineSettings) {
    setSaved(next);
    void saveMachineSettings(next);
  }

  function pull() {
    if (spinning || pool.length < MIN_POOL_SIZE) return;
    setActionError(null);
    setWinner(null);
    const drawn = drawSpin(
      pool.map((f) => ({ ...f, seenBy: [] })),
      randomInt,
    );
    const byId = new Map(pool.map((f) => [f.tmdbId, f]));
    setSpinning(true);
    setReel((previous) => ({
      id: (previous?.id ?? 0) + 1,
      films: drawn.reel.map((f) => byId.get(f.tmdbId) as MachineFilm),
      winnerIndex: drawn.winnerIndex,
    }));
  }

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function stopped() {
    play('clunk', soundOn);
    buzz('stop');
    const film = (reel?.films[reel.winnerIndex] as MachineFilm | undefined) ?? null;
    if (film) AccessibilityInfo.announceForAccessibility(`${film.title} est sorti de la machine.`);
    timer.current = setTimeout(
      () => {
        setSpinning(false);
        setWinner(film);
      },
      reduceMotion ? 0 : REVEAL_MS,
    );
  }

  async function keep(film: MachineFilm) {
    setBusy(true);
    setActionError(null);
    try {
      const showing = await showFilm(film.tmdbId);
      setNowShowing(showing);
      setWinner(null);
      play('fanfare', soundOn);
      buzz('success');
    } catch (e) {
      setActionError(messageOf(e));
    }
    setBusy(false);
  }

  function askKeep(film: MachineFilm) {
    if (!nowShowing || nowShowing.film.tmdbId === film.tmdbId) {
      void keep(film);
      return;
    }
    Alert.alert(
      `Remplacer « ${nowShowing.film.title} » ?`,
      `Il est à l’affiche. « ${film.title} » prendra sa place.`,
      [
        { text: 'Garder l’ancien', style: 'cancel' },
        { text: 'Remplacer', onPress: () => void keep(film) },
      ],
    );
  }

  function rewind() {
    setWinner(null);
    pull();
  }

  async function eject() {
    setActionError(null);
    try {
      await ejectFilm();
      setNowShowing(null);
    } catch (e) {
      setActionError(messageOf(e));
    }
  }

  async function seen() {
    if (!nowShowing) return;
    setActionError(null);
    try {
      await markSeen(nowShowing.film.tmdbId);
      setNowShowing(null);
      await load();
    } catch (e) {
      setActionError(messageOf(e));
    }
  }

  function openFilm(tmdbId: number) {
    setWinner(null);
    router.push(`/film/${tmdbId}`);
  }

  const empty = setup !== null && setup.films.length === 0;
  const tooFew = setup !== null && !empty && pool.length < MIN_POOL_SIZE;
  const lcd = spinning
    ? '◀◀ REW'
    : nowShowing
      ? '▶ PLAY'
      : `${String(pool.length).padStart(2, '0')} K7`;
  // The LCD keeps its VCR words; TalkBack says them in French.
  const lcdSpoken = spinning
    ? 'rembobine'
    : nowShowing
      ? 'lecture'
      : `${pool.length} cassette${pool.length > 1 ? 's' : ''}`;
  const idle = (pool.length ? pool : (setup?.films ?? [])).slice(0, IDLE_SPINES);

  return (
    <SafeAreaView style={styles.wall} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      >
        <Logo size={18} />
        {error ? (
          <>
            <Note tone="error" on="wall">
              {error}
            </Note>
            <Key label="Réessayer" tone="dark" busy={refreshing} onPress={() => void refresh()} />
          </>
        ) : null}
        <Reel
          idle={idle}
          spin={reel}
          reduceMotion={reduceMotion}
          onTick={() => play('tick', soundOn)}
          onStop={stopped}
        />

        <View style={styles.console}>
          <View style={styles.stack}>
            <Tv
              film={nowShowing?.film}
              scribble={
                nowShowing
                  ? undefined
                  : spinning
                    ? 'Ça tourne…'
                    : setup === null
                      ? error
                        ? undefined
                        : 'Je charge la machine…'
                      : 'Rien à l’affiche.'
              }
              onPress={nowShowing ? () => openFilm(nowShowing.film.tmdbId) : undefined}
            />
            <View style={styles.vcr}>
              <View style={styles.slot} />
              <Text style={styles.lcd} accessibilityLabel={`Magnéto : ${lcdSpoken}`}>
                {lcd}
              </Text>
              {nowShowing && !spinning ? (
                <View style={styles.vcrKeys}>
                  <VcrKey
                    label="Éjecter"
                    icon="ejecter"
                    a11y="Éjecter le film à l’affiche"
                    onPress={() => void eject()}
                  />
                  <VcrKey
                    label="Je l’ai vu"
                    icon="vu"
                    a11y="Je l’ai vu"
                    onPress={() => void seen()}
                  />
                </View>
              ) : null}
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Télécommande : réglages de la machine"
            onPress={() => setRemote(true)}
            style={styles.remoteButton}
          >
            <View style={styles.remoteMini}>
              <View style={[styles.remoteDot, styles.remoteDotWide]} />
              {Array.from({ length: 6 }, (_, i) => (
                <View key={i} style={[styles.remoteDot, i === 0 && styles.remoteDotRed]} />
              ))}
            </View>
            <Text style={styles.remoteLabel}>réglages</Text>
          </Pressable>
        </View>

        {actionError && !winner ? (
          <Note tone="error" on="wall">
            {actionError}
          </Note>
        ) : null}

        <Key
          label="Piocher un film"
          icon="piocher"
          disabled={spinning || pool.length < MIN_POOL_SIZE}
          accessibilityHint={
            setup !== null && pool.length < MIN_POOL_SIZE
              ? `Il faut au moins ${MIN_POOL_SIZE} films.`
              : undefined
          }
          onPress={pull}
        />
        {from ? <Text style={styles.hand}>Je pioche dans « {from.name} ».</Text> : null}
        {empty ? (
          <>
            <Text style={styles.hand}>
              Tu n’as pas encore de film à voir. Ajoutes-en deux, et la machine piochera dedans.
            </Text>
            <Key
              label="Rechercher des films"
              icon="rechercher"
              tone="dark"
              onPress={() => router.navigate('/rechercher')}
            />
          </>
        ) : tooFew ? (
          <Text style={styles.hand}>
            Il faut au moins {MIN_POOL_SIZE} films : élargis les réglages de la télécommande.
          </Text>
        ) : null}
      </ScrollView>

      {setup ? (
        <Remote
          visible={remote}
          settings={settings}
          onChange={changeSettings}
          onClose={() => setRemote(false)}
          count={pool.length}
          age={setup.age}
          films={setup.films}
          boxes={boxes}
        />
      ) : null}

      <Modal visible={winner !== null} animationType="fade" onRequestClose={() => setWinner(null)}>
        {winner ? (
          <SafeAreaView style={styles.watch}>
            <ScrollView contentContainerStyle={styles.watchContent}>
              <Text style={styles.hand} accessibilityRole="header">
                La machine a sorti…
              </Text>
              <Tv film={winner} big onPress={() => openFilm(winner.tmdbId)} />
              <Text style={styles.hand}>Touche l’écran pour sa fiche.</Text>
              {actionError ? (
                <Note tone="error" on="wall">
                  {actionError}
                </Note>
              ) : null}
              <View style={styles.pair}>
                <View style={styles.half}>
                  <Key
                    label="Un autre"
                    icon="rembobiner"
                    tone="dark"
                    disabled={busy}
                    onPress={rewind}
                  />
                </View>
                <View style={styles.half}>
                  <Key
                    label="On garde"
                    icon="ok"
                    tone="green"
                    busy={busy}
                    onPress={() => askKeep(winner)}
                  />
                </View>
              </View>
            </ScrollView>
          </SafeAreaView>
        ) : null}
      </Modal>
    </SafeAreaView>
  );
}

function VcrKey({
  label,
  icon,
  a11y,
  onPress,
}: {
  label: string;
  icon: IconName;
  a11y: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      style={styles.vcrKey}
    >
      <Icon name={icon} size={20} />
      <Text style={styles.vcrKeyText}>{label}</Text>
    </Pressable>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  wall: { flex: 1, backgroundColor: c.mur },
  content: { padding: 16, gap: 18 },
  console: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  stack: { flex: 1 },
  vcr: {
    marginHorizontal: 6,
    marginTop: -2,
    backgroundColor: '#1C1918',
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    elevation: 6,
  },
  slot: { flex: 1, height: 9, backgroundColor: '#080707', borderRadius: 2 },
  lcd: {
    fontFamily: theme.fonts.led,
    fontSize: 13,
    color: c.led,
    backgroundColor: c.ledFond,
    paddingHorizontal: 7,
    paddingVertical: 5,
    minWidth: 70,
    textAlign: 'center',
  },
  vcrKeys: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  vcrKey: {
    minHeight: theme.touche.zoneMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    borderRadius: 3,
    backgroundColor: '#3F3A37',
    borderBottomWidth: 2,
    borderBottomColor: '#0E0C0B',
  },
  vcrKeyText: { fontFamily: theme.fonts.texteFort, fontSize: 15, color: c.etiquette },
  remoteButton: {
    width: 64,
    minHeight: theme.touche.zoneMin,
    alignItems: 'center',
    gap: 4,
    transform: [{ rotate: '12deg' }],
    marginBottom: 4,
  },
  remoteMini: {
    width: 40,
    height: 132,
    borderRadius: 12,
    backgroundColor: '#2E2A27',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 7,
    paddingVertical: 12,
    rowGap: 5,
    elevation: 6,
  },
  remoteDot: { width: 11, height: 7, borderRadius: 3, backgroundColor: '#4B4541' },
  remoteDotWide: { width: '100%', height: 9, backgroundColor: c.moutarde },
  remoteDotRed: { backgroundColor: '#8F362D' },
  remoteLabel: { fontFamily: theme.fonts.main, fontSize: 16, color: c.etiquette },
  hand: {
    fontFamily: theme.fonts.main,
    fontSize: 22,
    lineHeight: 27,
    color: c.etiquette,
    textAlign: 'center',
  },
  watch: { flex: 1, backgroundColor: '#0E0C0B' },
  watchContent: { padding: 16, gap: 18, flexGrow: 1, justifyContent: 'center' },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
});
