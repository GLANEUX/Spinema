import { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MIN_POOL_SIZE } from '@spinema/shared';
import { BoxPicker } from '../../components/BoxPicker';
import { BoxSheet } from '../../components/BoxSheet';
import { DrawRemote } from '../../components/DrawRemote';
import { REMOTE_HINT } from '../../components/ListBar';
import { Note } from '../../components/Memo';
import { GoldKey, goldRoom, RubberKey, RubberKeys, type Gold } from '../../components/Rubber';
import { TabScreen } from '../../components/TabScreen';
import { Ticket } from '../../components/Ticket';
import { TvReel, WaitingFilms } from '../../components/TvReel';
import { TV_REST, TvBobine, TvPicture, TvSet, screenWidth } from '../../components/TvSet';
import { filmCount } from '../../lib/format';
import { spotRef } from '../../lib/guide';
import { filterCount } from '../../lib/machine';
import { SHELF_NAMES } from '../../lib/shelves';
import { useGuidedDraw } from '../../lib/useGuidedDraw';
import { useLargeText } from '../../lib/useLargeText';
import { useMachine, type Stage } from '../../lib/useMachine';

const TITLES: Record<Stage, string> = {
  choose: 'On pioche où\u00a0?',
  spinning: 'Ça tourne…',
  result: 'La machine a sorti…',
  tonight: 'Ce soir, c’est…',
};
const ELSEWHERE = {
  'pour-toi': 'Hors de ta liste, choisis pour toi',
  tendances: 'Hors de ta liste, dans les tendances',
  populaires: 'Hors de ta liste, parmi les populaires',
  'mieux-notes': 'Hors de ta liste, parmi les mieux notés',
};

const openFilm = (tmdbId: number) => router.push(`/film/${tmdbId}`);
const findFilms = () => router.navigate('/rechercher');
/** The golden key, for Bobine to point at. */
const goldSpot = spotRef('draw');

/** « Piocher »: the machine draws a film from my list, one of my boxes, or elsewhere. */
export default function Machine() {
  const [remote, setRemote] = useState(false);
  const [picking, setPicking] = useState(false);
  const [filing, setFiling] = useState(false);
  const boxesBefore = useRef<string[]>([]);
  const m = useMachine(remote);
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const large = useLargeText();
  const page = useRef<ScrollViewInstance>(null);
  // Bobine points at the golden key: on a small phone, it may be further down. Then back up, for
  // the film that comes out.
  const guided = useGuidedDraw(m);
  useEffect(() => {
    if (!guided) return;
    page.current?.scrollToEnd({ animated: false });
    return () => page.current?.scrollTo({ y: 0, animated: false });
  }, [guided]);

  const { stage, settings, pool, winner, nowShowing } = m;
  const { source } = settings;
  const surprising = source.kind === 'surprise';
  // « Pour toi » shows this week's trends until it knows my tastes.
  const learning = settings.list === 'pour-toi' && m.surprise.learning;
  const list = learning ? 'tendances' : settings.list;
  const machine = Math.min(width - 20, MAX_WIDTH);
  // The whole machine shows without scrolling, on all but the smallest phones.
  const room = height - insets.top - insets.bottom - AROUND - KEYS - TV_REST;
  const tv = Math.round(Math.max(172, Math.min(room, 292))) - (stage === 'result' ? 14 : 0);

  const play: Gold = { label: 'Piocher', icon: 'piocher', onPress: m.pull };
  const wait: Gold = { label: 'Patiente…', disabled: true, onPress: m.pull };
  /** What keeps the machine from drawing, and the golden key that helps. */
  function hurdle(): { mood: 'tourne' | 'dort' | 'cherche'; text: string; key: Gold } | null {
    if (!m.data)
      return m.loadError
        ? {
            mood: 'dort',
            text: m.loadError,
            key: {
              label: 'Réessayer',
              disabled: m.refreshing,
              onPress: () => void m.refresh(),
            },
          }
        : { mood: 'tourne', text: 'Je branche la machine…', key: wait };
    if (surprising && m.surprise.stale)
      return m.surprise.error
        ? {
            mood: 'dort',
            text: m.surprise.error,
            key: { label: 'Réessayer', onPress: m.surprise.again },
          }
        : { mood: 'cherche', text: 'Je cherche des films…', key: wait };
    if (pool.length >= MIN_POOL_SIZE) return null;
    const stuck: Gold = { ...play, disabled: true };
    if (filterCount(settings) > 0)
      return {
        mood: 'cherche',
        text: `Il me faut au moins ${MIN_POOL_SIZE} films. Enlève un réglage, et je pourrai piocher.`,
        key: stuck,
      };
    if (surprising)
      return {
        mood: 'cherche',
        text:
          list === 'pour-toi'
            ? 'Je n’ai plus rien à te conseiller. Change de rayon dans les réglages.'
            : 'Tu as déjà tout ce qu’il y a ici. Change de rayon dans les réglages.',
        key: stuck,
      };
    if (source.kind === 'a-voir')
      return {
        mood: 'cherche',
        text:
          pool.length === 1
            ? 'Ajoute encore un film à voir, et je pourrai piocher.'
            : 'Ajoute deux films à voir, et je piocherai dedans. Ou tente une surprise !',
        key: {
          label: 'Rechercher des films',
          icon: 'rechercher',
          smaller: true,
          onPress: findFilms,
        },
      };
    return {
      mood: 'cherche',
      text: `Il me faut au moins ${MIN_POOL_SIZE} films à voir dans ce carton.`,
      key: stuck,
    };
  }

  const stop = stage === 'choose' ? hurdle() : null;
  const gold = stage === 'spinning' ? wait : (stop?.key ?? play);
  const shown = winner ?? (stage === 'tonight' ? nowShowing?.film : undefined);
  const count = filmCount(pool.length);
  const [lcd, spoken] =
    stage === 'spinning'
      ? ['ÇA TOURNE', 'ça tourne']
      : stage === 'result'
        ? ['ÉJECTÉ', 'cassette éjectée']
        : stage === 'tonight'
          ? ['LECTURE', 'lecture']
          : !m.data
            ? ['- - -', 'éteint']
            : surprising
              ? [SHELF_NAMES[list].toLocaleUpperCase('fr'), SHELF_NAMES[list]]
              : [count.toUpperCase(), count];

  const screen =
    m.reel && stage === 'spinning' ? (
      <TvReel
        key={m.reel.id}
        spin={m.reel}
        width={screenWidth(machine)}
        height={tv}
        still={m.still}
        onTick={m.tick}
        onStop={m.stopped}
      />
    ) : shown ? (
      <TvPicture
        key={shown.tmdbId}
        film={shown}
        still={m.still}
        onOpen={() => openFilm(shown.tmdbId)}
      />
    ) : stop ? (
      <TvBobine mood={stop.mood} text={stop.text} height={tv} />
    ) : surprising ? (
      <TvBobine mood="content" height={tv} films={pool} />
    ) : (
      <WaitingFilms films={pool} width={screenWidth(machine)} height={tv} still={m.still} />
    );

  const sources = (
    <RubberKeys label="Où piocher">
      <RubberKey
        label="À voir"
        icon="avoir"
        on={source.kind === 'a-voir'}
        disabled={stage === 'spinning'}
        onPress={() => m.change({ source: { kind: 'a-voir' } })}
      />
      <RubberKey
        label="Un carton"
        icon="categories"
        hint="Ouvre la liste des cartons"
        on={source.kind === 'carton' || source.kind === 'auto'}
        disabled={stage === 'spinning' || !m.data}
        onPress={() => setPicking(true)}
      />
      <RubberKey
        label="Surprise"
        icon="surprise"
        hint="Des films que tu n’as pas encore"
        on={surprising}
        disabled={stage === 'spinning'}
        onPress={() => m.change({ source: { kind: 'surprise' } })}
      />
    </RubberKeys>
  );

  const filters = filterCount(settings);
  const keys =
    stage === 'result' && winner ? (
      <>
        <RubberKeys label="Ce film" choice={false}>
          <RubberKey
            kind="button"
            label="Un autre"
            icon="rembobiner"
            disabled={m.busy}
            onPress={m.pull}
          />
          <RubberKey
            kind="button"
            label="Sa fiche"
            icon="cassette"
            onPress={() => openFilm(winner.tmdbId)}
          />
          {surprising ? (
            <RubberKey
              kind="togglebutton"
              label="À voir"
              icon="avoir"
              on={winner.inMyList}
              onPress={m.toggleList}
            />
          ) : (
            <RubberKey
              kind="button"
              label="Carton"
              spoken={
                winner.collectionIds.length > 0 ? 'Dans un carton, déjà rangé' : 'Dans un carton'
              }
              icon="carton"
              lit={winner.collectionIds.length > 0}
              onPress={() => {
                boxesBefore.current = winner.collectionIds;
                m.dropTicket();
                void m.loadBoxes();
                setFiling(true);
              }}
            />
          )}
        </RubberKeys>
        <GoldKey
          label="On le regarde ce soir"
          icon="lecture"
          smaller
          disabled={m.busy}
          onPress={() => void m.keep()}
        />
      </>
    ) : stage === 'tonight' && shown ? (
      <>
        <RubberKeys label="Ce film" choice={false}>
          <RubberKey kind="button" label="Je l’ai vu" icon="vu" onPress={() => void m.seen()} />
          <RubberKey
            kind="button"
            label="Sa fiche"
            icon="cassette"
            onPress={() => openFilm(shown.tmdbId)}
          />
          <RubberKey
            kind="button"
            label="Éjecter"
            icon="ejecter"
            hint="Il ne sera plus prévu pour ce soir"
            onPress={() => void m.eject()}
          />
        </RubberKeys>
        <GoldKey label="Piocher autre chose" icon="piocher" smaller onPress={m.chooseAgain} />
      </>
    ) : (
      <>
        {sources}
        <View style={[styles.last, large && styles.stacked]}>
          <View style={large ? null : styles.settings}>
            <RubberKey
              kind="button"
              label="Réglages"
              spoken={filters > 0 ? `Réglages, ${filters} en place` : 'Réglages'}
              hint={REMOTE_HINT}
              icon="telecommande"
              lit={filters > 0}
              perRow={1}
              disabled={stage === 'spinning' || !m.data}
              onPress={() => setRemote(true)}
            />
          </View>
          <View
            ref={goldSpot}
            collapsable={false}
            style={large ? null : [styles.golden, { minWidth: goldRoom(gold, fontScale) }]}
          >
            <GoldKey {...gold} />
          </View>
        </View>
      </>
    );

  return (
    <TabScreen
      help="piocher"
      title={TITLES[stage]}
      subtitle={
        m.back
          ? undefined
          : stage === 'tonight'
            ? 'Bonne séance !'
            : surprising
              ? learning
                ? 'Dans les tendances, le temps de connaître tes goûts'
                : ELSEWHERE[list]
              : m.boxName
                ? `Dans «\u00a0${m.boxName}\u00a0»`
                : 'Dans tes films à voir'
      }
      back={
        m.back
          ? stage === 'result'
            ? { label: 'Retour', spoken: 'Retour à la machine', onPress: m.back }
            : {
                label: 'Le film de ce soir',
                spoken: 'Retour au film de ce soir',
                onPress: m.back,
              }
          : undefined
      }
    >
      <View style={styles.fill}>
        <ScrollView ref={page} contentContainerStyle={styles.page} alwaysBounceVertical={false}>
          <TvSet
            width={machine}
            height={tv}
            lcd={lcd as string}
            spoken={spoken as string}
            cassette={stage === 'result' ? winner?.title : undefined}
            still={m.still}
            screen={screen}
          >
            {m.error ? (
              <Note tone="error" on="wall">
                {m.error}
              </Note>
            ) : null}
            {keys}
          </TvSet>
        </ScrollView>
        {m.ticket ? (
          <View style={styles.ticket}>
            <Ticket message={m.ticket} onGone={m.dropTicket} />
          </View>
        ) : null}
      </View>

      {m.data ? (
        <>
          <DrawRemote
            visible={remote}
            settings={settings}
            onChange={m.change}
            onClose={() => setRemote(false)}
            count={pool.length}
            age={m.data.age}
            genres={m.genres}
          />
          <BoxPicker
            visible={picking}
            boxes={m.data.boxes}
            automatic={m.data.automatic}
            source={source}
            onPick={(next) => m.change({ source: next })}
            onClose={() => setPicking(false)}
          />
        </>
      ) : null}
      <BoxSheet
        visible={filing}
        boxes={m.boxes}
        inside={winner?.collectionIds ?? []}
        error={m.boxError ?? m.error}
        onToggle={m.toggleBox}
        onCreate={m.createBox}
        onClose={() => {
          setFiling(false);
          m.tellBoxes(boxesBefore.current);
        }}
      />
    </TabScreen>
  );
}

const MAX_WIDTH = 460;
/** Two rows of keys and the space above them. */
const KEYS = 74 * 2 + 16 * 2;
/** The page's title, the tab bar and some air. */
const AROUND = 126 + 82 + 14;
const styles = StyleSheet.create({
  page: { paddingTop: 2, paddingBottom: 26 },
  last: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  stacked: { flexDirection: 'column', flexWrap: 'nowrap' },
  // The golden key takes what is left, or a row of its own; the other one then fills its row too.
  settings: { flexGrow: 1, flexBasis: 104 },
  golden: { flexGrow: 1000, flexBasis: 0 },
  fill: { flex: 1 },
  /** Over the TV: down here are the keys one presses next. */
  ticket: { position: 'absolute', left: 14, right: 14, top: 14 },
});
