import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme, type DiscoverList } from '@spinema/shared';
import { discoverFilms } from '../lib/films';
import { goTo, startTour, useGuidedMachine } from '../lib/guide';
import { useFilmPages } from '../lib/useFilmPages';
import { useLargeText } from '../lib/useLargeText';
import { useMyFilms } from '../lib/useMyFilms';
import { useReadFirst } from '../lib/useReadFirst';
import { Bobine } from './Bobine';
import { Bubble } from './Bubble';
import { Empty } from './Empty';
import { Key } from './Key';
import { Logo } from './Logo';
import { PosterWall } from './PosterWall';
import { Spotlight } from './Spotlight';
import { Text } from './Text';
import { Ticket } from './Ticket';
import { Trouble } from './Trouble';
import { Wall } from './Wall';

/** « Passer »: leaves the welcome for good. */
function Skip({ onPress, dark = false }: { onPress: () => void; dark?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Passer l’accueil"
      onPress={onPress}
      style={[styles.skip, dark && styles.skipDark]}
    >
      <Text style={styles.skipText}>Passer</Text>
    </Pressable>
  );
}

/** Four dots, the one we are at stretched. */
const Dots = ({ at }: { at: 1 | 2 | 3 | 4 }) => (
  <View
    style={styles.dots}
    accessible
    accessibilityRole="image"
    accessibilityLabel={`Étape ${at} sur 4`}
  >
    {[1, 2, 3, 4].map((n) => (
      <View key={n} style={[styles.dot, n === at && styles.dotOn]} />
    ))}
  </View>
);

/** 1 of 4: who Bobine is. */
export function Hello({ onSkip }: { onSkip: () => void }) {
  const title = useReadFirst('hello');
  return (
    <Wall
      head={<Logo size={18} />}
      aside={<Skip onPress={onSkip} />}
      foot={
        <>
          <Dots at={1} />
          <Key label="C’est parti" tall onPress={() => goTo('films')} />
        </>
      }
    >
      <Empty
        big
        titleRef={title}
        mood="salut"
        title="Salut, moi c’est Bobine"
        text="Je t’aide à choisir un film quand tu ne sais pas quoi regarder."
      />
    </Wall>
  );
}

/** How many films the first draw takes: « Pour toi » needs as many. */
const FIRST_FILMS = 3;
const MISSING = ['', 'Encore un film', 'Encore deux films', 'Choisis trois films'];
const popular = (page: number, signal: AbortSignal) =>
  discoverFilms(
    { list: 'populaires' satisfies DiscoverList, genres: [], decade: null },
    page,
    signal,
  );

/** 2 of 4: three films to put in « À voir », from the popular ones. */
export function KeepFilms({ onSkip }: { onSkip: () => void }) {
  const pages = useFilmPages(popular);
  const mine = useMyFilms();
  const large = useLargeText();
  const title = useReadFirst('films');
  const missing = FIRST_FILMS - mine.count;

  const intro = (
    <View style={[styles.intro, large && styles.stacked]}>
      <Bobine mood="pointe" size={106} />
      <View style={styles.introWords}>
        <Text ref={title} style={styles.introTitle} accessibilityRole="header">
          Garde les films qui te tentent
        </Text>
        <Text style={styles.introText}>
          Touche le + de trois films. Ils vont dans «&nbsp;À voir&nbsp;».
        </Text>
      </View>
    </View>
  );
  return (
    <SafeAreaView style={styles.wall}>
      <View style={styles.head}>
        <Logo size={18} />
        <Skip onPress={onSkip} />
      </View>
      <View style={styles.fill}>
        {/* Nothing to read yet: the whole poster keeps the film. */}
        <PosterWall
          pages={pages}
          mine={mine}
          moving
          header={
            <>
              {intro}
              {pages.status === 'failed' ? (
                <Trouble error={pages.error} onRetry={pages.again} />
              ) : pages.status === 'loading' ? (
                <Text style={styles.introText} accessibilityLiveRegion="polite">
                  Je sors les affiches…
                </Text>
              ) : null}
            </>
          }
        />
        {mine.error ? (
          <View style={styles.ticket}>
            <Ticket message={{ ...mine.error, icon: 'alerte' }} onGone={mine.dropError} />
          </View>
        ) : null}
      </View>
      <View style={styles.foot}>
        <Dots at={2} />
        {/* The key also says how many are missing: TalkBack hears it change. */}
        <View accessibilityLiveRegion="polite">
          <Key
            label={
              missing > 0 ? (MISSING[missing] as string) : `Continuer avec ${mine.count} films`
            }
            tall
            disabled={missing > 0}
            onPress={() => goTo('draw')}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

/** Bobine and its bubble over the page, `bottom` away from the bottom of the screen. */
function Says({
  bottom,
  room,
  mood,
  children,
  foot,
}: {
  bottom: number;
  /** Height it may take. */
  room: number;
  mood: 'pointe' | 'content';
  children: ReactNode;
  foot?: ReactNode;
}) {
  const large = useLargeText();
  return (
    <View style={[styles.says, { bottom, maxHeight: room }]}>
      {large ? null : <Bobine mood={mood} size={128} />}
      <Bubble tail={large ? undefined : 'left'} foot={foot} style={styles.beside}>
        {children}
      </Bubble>
    </View>
  );
}

/** 3 of 4: the real machine, with my films in it. Bobine shows the key to press. */
export function FirstDraw({ onSkip }: { onSkip: () => void }) {
  const insets = useSafeAreaInsets();
  const machine = useGuidedMachine();
  const status = machine?.status ?? 'waiting';
  const words = useReadFirst<ViewInstance>(status);
  return (
    <Spotlight
      name={status === 'ready' ? 'draw' : null}
      radius={12}
      label="Piocher"
      onPress={() => {
        machine?.pull();
        goTo('drawing');
      }}
    >
      {({ spot, height }) => {
        const top = spot ? spot.y : height * 0.7;
        return (
          <>
            <Says
              bottom={height - top + 24}
              room={top - insets.top - 84}
              mood="pointe"
              foot={
                status === 'failed' ? (
                  <View style={styles.retry}>
                    <Key label="Revenir aux affiches" onPress={() => goTo('films')} />
                  </View>
                ) : undefined
              }
            >
              <View ref={words} accessible style={styles.said}>
                {status === 'failed' ? (
                  <Text style={styles.saidText}>
                    Je n’arrive pas à sortir tes films. Regarde si tu as du réseau.
                  </Text>
                ) : (
                  <>
                    <Text style={styles.saidTitle}>Et la machine choisit</Text>
                    <Text style={styles.saidText}>
                      Je pioche dans ta liste, dans un carton, ou je te fais une surprise. Touche{' '}
                      <Text style={styles.strong}>«&nbsp;Piocher&nbsp;»</Text>&nbsp;!
                    </Text>
                  </>
                )}
              </View>
            </Says>
            <View style={[styles.corner, { top: insets.top + 12 }]}>
              <Skip onPress={onSkip} dark />
            </View>
          </>
        );
      }}
    </Spotlight>
  );
}

/** The film is out, on the TV behind: time to look at it before the last step. */
export function FirstFilm() {
  const words = useReadFirst<ViewInstance>('drawn');
  return (
    <View style={StyleSheet.absoluteFill}>
      <Says
        bottom={useSafeAreaInsets().bottom + 108}
        room={420}
        mood="content"
        foot={
          <View style={styles.retry}>
            <Key label="Continuer" onPress={() => goTo('ready')} />
          </View>
        }
      >
        <View ref={words} accessible style={styles.said}>
          <Text style={styles.saidTitle}>Et voilà&nbsp;!</Text>
          <Text style={styles.saidText}>
            Il ne te plaît pas&nbsp;? Je t’en sors un autre quand tu veux.
          </Text>
        </View>
      </Says>
    </View>
  );
}

/** 4 of 4: the way to the tour, for now or for later. */
export function Ready({ onDone }: { onDone: () => void }) {
  const title = useReadFirst('ready');
  return (
    <Wall
      head={<Logo size={18} />}
      foot={
        <>
          <Dots at={4} />
          <Key label="Voir la visite" tall onPress={startTour} />
          <Key label="Plus tard" tall tone="dark" onPress={onDone} />
          <Text style={styles.later}>
            Tu la retrouveras en touchant Bobine, en haut à&nbsp;droite.
          </Text>
        </>
      }
    >
      <Empty
        big
        titleRef={title}
        mood="content"
        title={'Tu sais piocher\u00a0!'}
        text="Tu veux que je te montre le reste&nbsp;? Je t’emmène dans les cinq onglets."
      />
    </Wall>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  wall: { flex: 1, backgroundColor: c.mur },
  fill: { flex: 1 },
  head: {
    minHeight: theme.touche.zoneMin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingHorizontal: 16,
  },
  skip: {
    minHeight: theme.touche.zoneMin,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  skipDark: { borderRadius: 8, backgroundColor: '#14100D' },
  skipText: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 16,
    color: c.etiquette,
    textDecorationLine: 'underline',
  },
  corner: { position: 'absolute', right: 16 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 9, paddingBottom: 4 },
  dot: { width: 11, height: 11, borderRadius: 6, backgroundColor: '#7A6655' },
  dotOn: { width: 27, backgroundColor: c.moutarde },
  intro: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: -8 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', marginLeft: 0 },
  introWords: { flexShrink: 1, flexGrow: 1, gap: 5 },
  introTitle: {
    fontFamily: theme.fonts.feutre,
    fontSize: 23,
    lineHeight: 28,
    color: c.etiquette,
  },
  introText: { fontFamily: theme.fonts.texte, fontSize: 16, lineHeight: 23, color: c.etiquette },
  ticket: { position: 'absolute', left: 14, right: 14, bottom: 14 },
  foot: { gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 18 },
  says: {
    position: 'absolute',
    left: 6,
    right: 14,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  beside: { flex: 1, marginBottom: 14 },
  said: { gap: 7 },
  saidTitle: { fontFamily: theme.fonts.feutre, fontSize: 21, lineHeight: 26, color: c.feutre },
  saidText: { fontFamily: theme.fonts.texte, fontSize: 17, lineHeight: 24, color: c.feutre },
  strong: { fontFamily: theme.fonts.texteFort },
  retry: { paddingTop: 10 },
  later: {
    textAlign: 'center',
    fontFamily: theme.fonts.texte,
    fontSize: 16,
    lineHeight: 23,
    color: c.etiquette,
  },
});
