import { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import { router, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import { goTo, welcomeSeen, type Stage } from '../lib/guide';
import { useLargeText } from '../lib/useLargeText';
import { useReadFirst } from '../lib/useReadFirst';
import { Bobine } from './Bobine';
import { Bubble } from './Bubble';
import { Spotlight } from './Spotlight';
import { Text } from './Text';
import { FirstDraw, FirstFilm, Hello, KeepFilms, Ready } from './Welcome';

interface Stop {
  route: string;
  href: Href;
  name: string;
  text: string;
}
/** One stop per tab, from left to right. */
const STOPS: readonly Stop[] = [
  {
    route: 'a-voir',
    href: '/a-voir',
    name: 'À voir',
    text: 'c’est ta liste : les films que tu as envie de regarder.',
  },
  {
    route: 'categories',
    href: '/categories',
    name: 'Catégories',
    text: 'c’est là que tu ranges tes films, dans des cartons.',
  },
  {
    route: 'index',
    href: '/',
    name: 'Piocher',
    text: 'c’est ici que je choisis un film pour toi.',
  },
  {
    route: 'rechercher',
    href: '/rechercher',
    name: 'Rechercher',
    text: 'c’est le vidéo-club : tape un titre ou fouille les rayons.',
  },
  {
    route: 'moi',
    href: '/moi',
    name: 'Moi',
    text: 'c’est ton coin : tes films déjà vus, tes réglages et ton compte.',
  },
];

/** Bobine over the tabs: the welcome of a new account, or the tour. */
export function Guide({ stage }: { stage: Stage }) {
  useEffect(() => {
    const key = BackHandler.addEventListener('hardwareBackPress', () => back(stage));
    return () => key.remove();
  }, [stage]);
  // Reached its end, the welcome does not come back, even if the app is closed there.
  useEffect(() => {
    if (stage === 'ready') void welcomeSeen();
  }, [stage]);

  switch (stage) {
    case 'hello':
      return <Over page={<Hello onSkip={leave} />} />;
    case 'films':
      return <Over page={<KeepFilms onSkip={leave} />} />;
    case 'draw':
      return <FirstDraw onSkip={leave} />;
    case 'drawing':
      // Only the reel to look at: nothing to touch until it stops.
      return <View style={StyleSheet.absoluteFill} testID="drawing" />;
    case 'drawn':
      return <FirstFilm />;
    case 'ready':
      return <Over page={<Ready onDone={leave} />} />;
    default:
      return <Tour stop={stage.stop} />;
  }
}

const Over = ({ page }: { page: React.ReactElement }) => (
  <View style={StyleSheet.absoluteFill}>{page}</View>
);

function leave() {
  void welcomeSeen();
  goTo(null);
}

/** The phone's back key: one step back. True when it is dealt with here. */
function back(stage: Stage): boolean {
  if (stage === 'hello') return false;
  if (stage === 'films') goTo('hello');
  else if (stage === 'draw') goTo('films');
  // Also while the reel runs: whatever happens to the machine, nobody stays stuck behind it.
  else if (stage === 'drawing' || stage === 'drawn') goTo('ready');
  else if (stage === 'ready') goTo(null);
  else if (typeof stage === 'object')
    goTo(stage.stop === 1 ? null : { stop: (stage.stop - 1) as 1 | 2 | 3 | 4 });
  return true;
}

function Tour({ stop }: { stop: 1 | 2 | 3 | 4 | 5 }) {
  const { route, href, name, text } = STOPS[stop - 1] as Stop;
  const insets = useSafeAreaInsets();
  const large = useLargeText();
  const words = useReadFirst<ViewInstance>(stop);
  useEffect(() => router.navigate(href), [href]);
  const last = stop === STOPS.length;

  return (
    <Spotlight name={`tab-${route}`} radius={route === 'index' ? 18 : 10}>
      {({ spot, height }) => {
        const top = spot ? spot.y : height - insets.bottom - 90;
        return (
          <View
            style={[styles.stop, { bottom: height - top + 26, maxHeight: top - insets.top - 40 }]}
          >
            <Bubble
              tail={spot ? 'below' : undefined}
              tailAt={spot ? spot.x + spot.width / 2 - SIDE : 0}
              foot={
                <View style={styles.foot}>
                  <Text style={styles.count} accessibilityLabel={`Étape ${stop} sur 5`}>
                    {stop} sur 5
                  </Text>
                  {last ? null : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Arrêter la visite"
                      onPress={() => goTo(null)}
                      style={styles.stopKey}
                    >
                      <Text style={styles.stopText}>Arrêter</Text>
                    </Pressable>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={last ? 'Terminer' : 'Suivant'}
                    onPress={() => goTo(last ? null : { stop: (stop + 1) as 2 | 3 | 4 | 5 })}
                    style={({ pressed }) => [styles.next, pressed && styles.down]}
                  >
                    <Text style={styles.nextText}>{last ? 'Terminer' : 'Suivant'}</Text>
                  </Pressable>
                </View>
              }
            >
              <View ref={words} accessible style={styles.words}>
                {large ? null : <Bobine mood={stop === 1 ? 'pointe' : 'content'} size={92} ink />}
                <Text style={styles.text}>
                  <Text style={styles.strong}>{name}</Text>, {text}
                </Text>
              </View>
            </Bubble>
          </View>
        );
      }}
    </Spotlight>
  );
}

const SIDE = 14;
const c = theme.colors;
const styles = StyleSheet.create({
  stop: { position: 'absolute', left: SIDE, right: SIDE },
  words: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: {
    flex: 1,
    fontFamily: theme.fonts.texte,
    fontSize: 18,
    lineHeight: 25,
    color: c.feutre,
  },
  strong: { fontFamily: theme.fonts.texteFort },
  foot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    paddingTop: 11,
  },
  count: { flexGrow: 1, fontFamily: theme.fonts.texte, fontSize: 16, color: c.feutre },
  stopKey: { minHeight: theme.touche.zoneMin, justifyContent: 'center', paddingHorizontal: 10 },
  stopText: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 16,
    color: c.feutre,
    textDecorationLine: 'underline',
  },
  next: {
    minHeight: theme.touche.zoneMin,
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: 8,
    borderBottomWidth: 4,
    borderBottomColor: c.moutardeOmbre,
    backgroundColor: c.moutarde,
  },
  down: { transform: [{ translateY: 2 }] },
  nextText: { fontFamily: theme.fonts.texteFort, fontSize: 17, color: c.feutre },
});
