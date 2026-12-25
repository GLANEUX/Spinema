import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { theme } from '@spinema/shared';
import { useReduceMotion } from '../lib/useReduceMotion';
import { GlideLine } from './Glide';
import { Text } from './Text';

const REEL = 62;
/** Tape wound on both reels together, in dp: it goes from one to the other as films are seen. */
const TAPE = 26;
const TEETH = [0, 60, 120, 180, 240, 300];

/**
 * « Moi »: a real cassette, with my name on its label. The tape is on the left reel for the films
 * to see, on the right one for those seen.
 */
export function Cassette({
  name,
  line,
  seen = 0,
  moving,
}: {
  name: string;
  line: string;
  /** Share of my films already seen, from 0 to 1. */
  seen?: number;
  /** A pseudo too long for the label slides. */
  moving: boolean;
}) {
  const still = useReduceMotion();
  const right = Math.round(4 + (TAPE - 8) * seen);
  return (
    <View
      style={styles.shell}
      accessible
      accessibilityRole="header"
      accessibilityLabel={`${name}, ${line}`}
    >
      {SCREWS.map((place, i) => (
        <View key={i} style={[styles.screw, place]}>
          <View style={styles.slot} />
        </View>
      ))}
      <View style={styles.label}>
        {still ? (
          <Text style={styles.name} numberOfLines={2}>
            {name}
          </Text>
        ) : (
          <View style={styles.line}>
            <GlideLine style={styles.name} moving={moving}>
              {name}
            </GlideLine>
          </View>
        )}
        <Text style={styles.under}>{line}</Text>
      </View>
      <View style={styles.window}>
        <Reel tape={TAPE - right} />
        <Reel tape={right} />
        <View style={styles.shine} />
      </View>
    </View>
  );
}

function Reel({ tape }: { tape: number }) {
  const size = REEL + tape * 2;
  return (
    <Svg width={REEL} height={REEL} viewBox="-31 -31 62 62" style={styles.reel}>
      <Circle r={size / 2} fill="#3A2A1E" />
      <Circle r={REEL / 2 + 3} fill="#221A14" />
      <Circle r={REEL / 2} fill="#17171A" />
      {TEETH.map((turn) => (
        <Path
          key={turn}
          d="M-1.5 -10L-3.8 -30.7H3.8L1.5 -10z"
          fill="#E9E1CD"
          transform={`rotate(${turn})`}
        />
      ))}
      <Circle r={12} fill="#E9E1CD" />
      <Circle r={6.5} fill="#0D0D0E" />
    </Svg>
  );
}

const EDGE = 6;
const SCREWS = [
  { left: EDGE, top: EDGE },
  { right: EDGE, top: EDGE },
  { left: EDGE, bottom: EDGE },
  { right: EDGE, bottom: EDGE },
];
/** Every light and shadow below also has a plain colour, for the phones that cannot draw them. */
const styles = StyleSheet.create({
  shell: {
    minHeight: 196,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    gap: 14,
    borderRadius: 9,
    borderBottomLeftRadius: 13,
    borderBottomRightRadius: 13,
    backgroundColor: '#29292D',
    backgroundImage:
      'linear-gradient(100deg, #0e0e10, #37373c 12%, #29292d 50%, #1c1c1f 88%, #080809)',
    boxShadow:
      '0 13px 18px rgba(0, 0, 0, 0.65), inset 0 2px 2px rgba(255, 255, 255, 0.3), inset 0 -4px 5px rgba(0, 0, 0, 0.7)',
  },
  screw: {
    position: 'absolute',
    width: 11,
    height: 11,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#55555B',
    boxShadow: '0 0 0 1px #050505',
  },
  slot: { width: 9, height: 2, backgroundColor: '#0C0C0D', transform: [{ rotate: '-45deg' }] },
  label: {
    minHeight: 78,
    paddingHorizontal: 16,
    paddingVertical: 8,
    justifyContent: 'center',
    gap: 3,
    borderRadius: 4,
    backgroundColor: theme.colors.etiquette,
    backgroundImage: 'linear-gradient(#fbf6e6, #efe3c4)',
    boxShadow: '0 1px 0 rgba(255, 255, 255, 0.35), inset 0 1px 3px rgba(80, 55, 15, 0.5)',
  },
  line: { flexDirection: 'row' },
  name: {
    fontFamily: theme.fonts.feutre,
    fontSize: 31,
    lineHeight: 36,
    color: theme.colors.feutre,
  },
  under: { fontFamily: theme.fonts.texte, fontSize: 16, color: theme.colors.feutre },
  window: {
    height: 72,
    borderRadius: 5,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 46,
    backgroundColor: '#120F0D',
    backgroundImage: 'linear-gradient(#0a0908, #1a1512)',
    boxShadow: 'inset 0 3px 7px #000, 0 1px 0 rgba(255, 255, 255, 0.18)',
  },
  reel: { overflow: 'visible' },
  shine: {
    ...StyleSheet.absoluteFill,
    backgroundImage:
      'linear-gradient(112deg, transparent 30%, rgba(255, 255, 255, 0.13) 31% 43%, transparent 44%)',
  },
});
