import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, PixelRatio, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { genreNames, theme, type BoxPreview, type ScreenFilm } from '@spinema/shared';
import { formatRuntime, listOf } from '../lib/format';
import { pictureOf } from '../lib/machine';
import { Bobine, type Mood } from './Bobine';
import { GlideBlock } from './Glide';
import { Icon } from './Icon';
import { MiniPoster, labelColor } from './Poster';
import { LCD_GLASS } from './RemoteShell';
import { Text } from './Text';

/** Around the screen: the plastic, and what sits under it. */
const SIDE = 17;
const TOP = 18;
const GAP = 16;
const SLOT = 44;
/** Height of the machine without its screen nor its keys. */
export const TV_REST = TOP + 20 + GAP * 2 + SLOT;
export const screenWidth = (width: number) => width - SIDE * 2;

/**
 * The machine (mockup, machine 1): a TV and its VCR in one block of black plastic. `children` are
 * its keys.
 */
export function TvSet({
  width,
  height,
  lcd,
  spoken,
  cassette,
  still,
  screen,
  children,
}: {
  width: number;
  /** Of the screen. */
  height: number;
  /** The green letters of the VCR, and what TalkBack says for them. */
  lcd: string;
  spoken: string;
  /** Title of the cassette coming out of the slot. */
  cassette?: string;
  still: boolean;
  screen: ReactNode;
  children: ReactNode;
}) {
  const inside = screenWidth(width);
  return (
    <View style={[styles.body, { width }]}>
      <View style={[styles.screen, { height }]}>
        {screen}
        <View style={styles.glass} pointerEvents="none">
          <Svg width={inside} height={height}>
            <Path d={lines(inside, height)} stroke="#000000" strokeOpacity={0.13} strokeWidth={1} />
          </Svg>
        </View>
      </View>
      <View style={[styles.vcr, cassette ? styles.room : null]}>
        <View style={styles.slot} importantForAccessibility="no-hide-descendants">
          {cassette ? <Cassette title={cassette} still={still} /> : null}
        </View>
        <View
          style={[styles.lcd, LCD_GLASS]}
          accessible
          accessibilityLabel={`Magnétoscope : ${spoken}`}
        >
          <Text style={styles.lcdText} maxFontSizeMultiplier={1.2} numberOfLines={1}>
            {lcd}
          </Text>
        </View>
      </View>
      {children}
    </View>
  );
}

/** The dark lines of an old screen. */
const lines = (width: number, height: number) =>
  Array.from({ length: Math.ceil(height / 3) }, (_, i) => `M0 ${i * 3 + 0.5}H${width}`).join('');

/** Pushed out by the VCR, title first. */
function Cassette({ title, still }: { title: string; still: boolean }) {
  const out = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(out, {
      toValue: 1,
      duration: still ? 0 : 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [out, still]);
  return (
    <View style={styles.mouth}>
      <Animated.View
        style={[
          styles.cassette,
          {
            transform: [
              { translateY: out.interpolate({ inputRange: [0, 1], outputRange: [-52, 0] }) },
            ],
          },
        ]}
      >
        <Text style={styles.cassetteText} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {title}
        </Text>
      </Animated.View>
    </View>
  );
}

/** Lines of title over the picture; a longer one slides. */
const TITLE_LINES = 3;
const TITLE_LINE = 35;
const TITLE_SCALE = 1.25;

/** A film filling the screen: its large picture, its title and a line about it. */
export function TvPicture({
  film,
  still,
  onOpen,
}: {
  film: ScreenFilm;
  still: boolean;
  onOpen: () => void;
}) {
  const [broken, setBroken] = useState(false);
  const shown = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(shown, {
      toValue: 1,
      duration: still ? 0 : 260,
      useNativeDriver: true,
    }).start();
  }, [shown, still]);
  const picture = pictureOf(film);
  const genres = genreNames(film.genres).map((g) => g.toLocaleLowerCase('fr'));
  const about = [film.year, film.runtime && formatRuntime(film.runtime), listOf(genres.slice(0, 2))]
    .filter(Boolean)
    .join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[film.title, about].filter(Boolean).join(', ')}
      accessibilityHint="Ouvre sa fiche"
      onPress={onOpen}
      style={StyleSheet.absoluteFill}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: shown }]}>
        {picture && !broken ? (
          <Image
            testID="picture"
            source={{ uri: picture }}
            // A poster is far taller than a TV: its top says the most.
            style={film.backdropPath ? StyleSheet.absoluteFill : styles.tall}
            onError={() => setBroken(true)}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <View style={[styles.plain, { backgroundColor: labelColor(film.tmdbId) }]}>
            <Icon name="cassette" size={92} color={theme.colors.feutre} />
          </View>
        )}
        <View style={styles.shade} />
        <View style={styles.words}>
          {still ? (
            <Text
              style={styles.title}
              numberOfLines={TITLE_LINES}
              maxFontSizeMultiplier={TITLE_SCALE}
            >
              {film.title}
            </Text>
          ) : (
            <GlideBlock
              style={styles.title}
              moving
              maxHeight={
                TITLE_LINES * TITLE_LINE * Math.min(PixelRatio.getFontScale(), TITLE_SCALE)
              }
              maxFontSizeMultiplier={TITLE_SCALE}
            >
              {film.title}
            </GlideBlock>
          )}
          {about ? (
            <Text style={styles.about} maxFontSizeMultiplier={1.4}>
              {about}
            </Text>
          ) : null}
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** Where a few films drift behind Bobine. */
const DRIFT = [
  { left: -14, top: '6%', rotate: '-9deg' },
  { right: -10, top: '3%', rotate: '8deg' },
  { left: 12, top: '56%', rotate: '7deg' },
  { right: -4, top: '57%', rotate: '-7deg' },
] as const;

/** No film to show: Bobine on the screen, saying why if there is a reason. */
export function TvBobine({
  mood,
  text,
  height,
  films = [],
}: {
  mood: Mood;
  text?: string;
  /** Of the screen. */
  height: number;
  /** A few posters behind it. */
  films?: BoxPreview[];
}) {
  return (
    <View style={styles.bobine}>
      {DRIFT.map(({ rotate, ...at }, i) => {
        const film = films[i];
        return film ? (
          <View key={film.tmdbId} style={[styles.drift, at, { transform: [{ rotate }] }]}>
            <MiniPoster film={film} width={Math.round(height * 0.28)} />
          </View>
        ) : null;
      })}
      <Bobine mood={mood} size={Math.round(height * (text ? 0.42 : 0.58))} />
      {text ? (
        <Text style={styles.said} accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.5}>
          {text}
        </Text>
      ) : null}
    </View>
  );
}

const c = theme.colors;
/** Every light and shadow below also has a plain colour, for the phones that cannot draw them. */
const styles = StyleSheet.create({
  body: {
    alignSelf: 'center',
    paddingTop: TOP,
    paddingHorizontal: SIDE,
    paddingBottom: 20,
    gap: GAP,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    backgroundColor: '#2C2C30',
    backgroundImage:
      'linear-gradient(90deg, #060606 0%, #232326 4%, #38383d 22%, #303034 60%, #232326 92%, #080808 100%)',
    boxShadow:
      '0 16px 26px rgba(0, 0, 0, 0.7), inset 0 3px 3px rgba(255, 255, 255, 0.26), inset 0 -5px 8px rgba(0, 0, 0, 0.7)',
  },
  screen: {
    borderRadius: 31,
    overflow: 'hidden',
    backgroundColor: '#0E1413',
    backgroundImage: 'radial-gradient(90% 90% at 50% 45%, #1f2a29, #060908)',
    boxShadow: '0 0 0 4px #000000, 0 0 0 6px rgba(255, 255, 255, 0.09)',
  },
  /** Light from the window on the bulge of the screen, dark corners. */
  glass: {
    ...StyleSheet.absoluteFill,
    backgroundImage:
      'linear-gradient(152deg, rgba(255, 255, 255, 0.2) 0%, rgba(255, 255, 255, 0.03) 24%, rgba(255, 255, 255, 0) 34%), radial-gradient(75% 75% at 50% 50%, rgba(0, 0, 0, 0) 62%, rgba(0, 0, 0, 0.6) 100%)',
  },
  vcr: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  room: { marginBottom: 14 },
  slot: {
    flex: 1,
    height: SLOT,
    borderRadius: 5,
    backgroundColor: '#1B1B1D',
    backgroundImage:
      'linear-gradient(#000000 0%, #000000 18%, #17171a 20%, #2b2b2f 60%, #1b1b1d 100%)',
    boxShadow: 'inset 0 3px 7px #000000, 0 1px 0 rgba(255, 255, 255, 0.2)',
  },
  /** Hides the cassette as long as it is inside. */
  mouth: { position: 'absolute', left: 0, right: 0, top: 9, height: 62, overflow: 'hidden' },
  cassette: {
    marginHorizontal: '5%',
    marginTop: 2,
    height: 46,
    paddingHorizontal: 9,
    paddingTop: 7,
    paddingBottom: 10,
    borderRadius: 4,
    backgroundColor: '#2A2B2F',
    backgroundImage: 'linear-gradient(#17181a, #2e2f33 70%, #111214)',
    boxShadow: '0 5px 7px rgba(0, 0, 0, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
  },
  cassetteText: {
    flex: 1,
    paddingHorizontal: 9,
    backgroundColor: c.etiquette,
    fontFamily: theme.fonts.imprime,
    fontSize: 16,
    lineHeight: 28,
    color: c.feutre,
  },
  lcd: { minWidth: 122, height: SLOT, paddingHorizontal: 6 },
  lcdText: { fontFamily: theme.fonts.led, fontSize: 17, color: c.led },
  tall: { position: 'absolute', left: 0, right: 0, top: 0, aspectRatio: 2 / 3 },
  plain: { ...StyleSheet.absoluteFill, alignItems: 'center', paddingTop: 24 },
  shade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '66%',
    backgroundImage: 'linear-gradient(rgba(6, 6, 6, 0) 0%, rgba(6, 6, 6, 0.93) 62%)',
  },
  words: { position: 'absolute', left: 22, right: 22, bottom: 20, gap: 5 },
  title: {
    fontFamily: theme.fonts.imprime,
    fontSize: 33,
    lineHeight: TITLE_LINE,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowRadius: 6,
  },
  about: { fontFamily: theme.fonts.texte, fontSize: 16, lineHeight: 21, color: c.etiquette },
  bobine: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 24,
  },
  drift: { position: 'absolute', opacity: 0.4 },
  said: {
    fontFamily: theme.fonts.texte,
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
    color: c.etiquette,
  },
});
