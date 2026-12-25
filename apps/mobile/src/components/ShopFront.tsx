import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { theme } from '@spinema/shared';
import { Bobine } from './Bobine';
import { Text } from './Text';

/** Height of the window's inside, on a screen with room for it. */
const WINDOW = 262;
/** What the rest of the page takes. */
const REST = 590;
const AWNING = 56;
const SCALLOP = 13;

/**
 * The front of the video club: its lit sign, its awning, and Bobine waving from the window. Only
 * the name is read by TalkBack.
 */
export function ShopFront() {
  const { height } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const inside = Math.max(150, Math.min(WINDOW, height - REST));
  const scale = inside / WINDOW;
  return (
    <View onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} testID="shop-front">
      <View style={styles.sign}>
        <Text
          style={styles.name}
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.2}
        >
          SPINEMA
        </Text>
      </View>
      <View importantForAccessibility="no-hide-descendants">
        <View style={styles.awning}>{width > 0 ? <Awning width={width} /> : null}</View>
        <View style={styles.wood}>
          {width > 0 ? <Grain width={width - 18} height={inside + 28} /> : null}
          <View style={[styles.window, { height: inside }]}>
            <View style={[styles.posters, { top: 30 * scale }]}>
              {POSTERS.map((poster) => (
                <WindowPoster key={poster[0]} colors={poster} width={Math.round(70 * scale)} />
              ))}
            </View>
            <View style={[styles.shelf, { top: 135 * scale }]} />
            <View style={styles.bobine}>
              <Bobine mood="salut" size={Math.round(166 * scale)} ink />
            </View>
            <View style={styles.glass} />
          </View>
        </View>
      </View>
    </View>
  );
}

/** Red canvas ending in scallops. */
function Awning({ width }: { width: number }) {
  const count = Math.round(width / 30);
  const step = width / count;
  const flat = AWNING - SCALLOP;
  const edge = Array.from(
    { length: count },
    (_, i) =>
      `Q${(width - step * i).toFixed(1)} ${AWNING} ${(width - step * (i + 0.5)).toFixed(1)} ${AWNING}` +
      `Q${(width - step * (i + 1)).toFixed(1)} ${AWNING} ${(width - step * (i + 1)).toFixed(1)} ${flat}`,
  ).join('');
  return (
    <Svg width={width} height={AWNING}>
      <Defs>
        <LinearGradient id="canvas" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#B34A3C" />
          <Stop offset="0.6" stopColor="#8A3429" />
          <Stop offset="1" stopColor="#6B241A" />
        </LinearGradient>
      </Defs>
      <Path d={`M0 0H${width}V${flat}${edge}Z`} fill="url(#canvas)" />
    </Svg>
  );
}

/** The veins of the wood around the window. */
function Grain({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      {VEINS.map(([at, bend, dark], i) => {
        const x = width * at;
        return (
          <Path
            key={i}
            d={`M${x} 0C${x + bend} ${height * 0.3} ${x - bend} ${height * 0.65} ${x + bend / 2} ${height}`}
            stroke={dark ? '#1E1006' : '#C08A54'}
            strokeOpacity={dark ? 0.55 : 0.28}
            strokeWidth={dark ? 1.6 : 1.2}
            fill="none"
          />
        );
      })}
    </Svg>
  );
}

/** A film nobody knows, in the window. */
function WindowPoster({ colors: [paper, moon], width }: { colors: Poster; width: number }) {
  return (
    <View style={styles.poster}>
      <Svg width={width} height={Math.round(width * 1.5)} viewBox="0 0 100 150">
        <Rect width={100} height={150} fill={paper} />
        <Circle cx={62} cy={48} r={20} fill={moon} fillOpacity={0.75} />
        <Path d="M0 98L38 74 68 92 100 76V150H0Z" fill="#0D0B0A" fillOpacity={0.55} />
      </Svg>
    </View>
  );
}

type Poster = readonly [paper: string, moon: string];
const POSTERS: Poster[] = [
  ['#2E3A66', '#E7B64C'],
  ['#8A3B2E', '#F1C98A'],
  ['#2F6B66', '#F2E4BE'],
];
/** Where each vein is across the frame, how much it bends, dark or light. */
const VEINS: [number, number, boolean][] = [
  [0.008, 2, false],
  [0.018, 3, true],
  [0.03, -2, true],
  [0.2, 6, true],
  [0.34, -5, false],
  [0.47, 5, true],
  [0.63, -6, true],
  [0.78, 5, false],
  [0.965, 2, true],
  [0.978, -3, true],
  [0.99, 2, false],
];

/** Every light and shadow below also has a plain colour, for the phones that cannot draw them. */
const styles = StyleSheet.create({
  sign: {
    zIndex: 2,
    minHeight: 78,
    marginTop: 18,
    marginHorizontal: 26,
    marginBottom: 15,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#8B8178',
    borderRadius: 8,
    backgroundColor: '#FBEDC6',
    backgroundImage: 'radial-gradient(120% 140% at 50% 40%, #fffef7, #fbedc6 70%, #ecd49a)',
    boxShadow: '0 0 32px rgba(255, 236, 180, 0.5), 0 6px 9px rgba(0, 0, 0, 0.5)',
  },
  name: {
    fontFamily: theme.fonts.imprime,
    fontSize: 43,
    letterSpacing: -0.5,
    color: theme.colors.feutre,
  },
  awning: { zIndex: 2, height: AWNING },
  wood: {
    marginTop: -SCALLOP,
    marginHorizontal: 9,
    padding: 14,
    overflow: 'hidden',
    borderBottomLeftRadius: 7,
    borderBottomRightRadius: 7,
    backgroundColor: '#5E3B1F',
    backgroundImage:
      'linear-gradient(90deg, #2a180a, #6d4524 4%, #7a4f2b 30%, #6a4323 60%, #744a27 94%, #2a180a)',
  },
  window: {
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#2A1809',
    backgroundColor: '#D99E4B',
    backgroundImage: 'radial-gradient(85% 90% at 50% 25%, #ffe7ae, #d99e4b 52%, #6f431b)',
  },
  posters: {
    position: 'absolute',
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  poster: { borderRadius: 2, overflow: 'hidden', borderWidth: 2, borderColor: '#171311' },
  shelf: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 9,
    backgroundColor: '#7C5026',
    backgroundImage: 'linear-gradient(#a06c39, #5a3614)',
    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.45)',
  },
  bobine: { position: 'absolute', left: 0, right: 0, bottom: -4, alignItems: 'center' },
  /** Light sliding over the glass. */
  glass: {
    ...StyleSheet.absoluteFill,
    backgroundImage:
      'linear-gradient(117deg, transparent 22%, rgba(255, 255, 255, 0.27) 23% 34%, transparent 35% 41%, rgba(255, 255, 255, 0.15) 42% 47%, transparent 48%)',
  },
});
