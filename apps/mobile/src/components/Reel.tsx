import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { theme, type FilmSummary } from '@spinema/shared';
import { SPINE_WIDTH, Spine } from './Spine';

const GAP = 4;
const STEP = SPINE_WIDTH + GAP;
const PAD = 16;
/** How long the reel runs, and how it slows down onto the winner (charte « défilement »). */
const [x1, y1, x2, y2] = theme.motion.defilement.easing as unknown as [
  number,
  number,
  number,
  number,
];

export interface ReelSpin {
  /** Changes for every new draw. */
  id: number;
  films: FilmSummary[];
  winnerIndex: number;
}

/**
 * The cassettes scrolling on a plank (mockup « plank / row »). Idle, it shows a few films of the
 * machine; for a draw, it runs the reel and slows down onto the winner, then lifts it.
 */
export function Reel({
  idle,
  spin,
  reduceMotion,
  onTick,
  onStop,
}: {
  idle: FilmSummary[];
  spin: ReelSpin | null;
  reduceMotion: boolean;
  /** A cassette passed the middle: the clicking sound. */
  onTick?: () => void;
  onStop: () => void;
}) {
  const x = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  const [lifted, setLifted] = useState<number | null>(null);
  const onStopRef = useRef(onStop);
  onStopRef.current = onStop;
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;

  useEffect(() => {
    if (!spin) return;
    setLifted(null);
    x.setValue(0);
    const target = Math.min(0, width / 2 - (PAD + spin.winnerIndex * STEP + SPINE_WIDTH / 2));
    let last = 0;
    const listener = x.addListener(({ value }) => {
      const passed = Math.floor(-value / STEP);
      if (passed !== last) {
        last = passed;
        onTickRef.current?.();
      }
    });
    const run = Animated.timing(x, {
      toValue: target,
      duration: reduceMotion ? 0 : theme.motion.defilement.duree,
      easing: Easing.bezier(x1, y1, x2, y2),
      useNativeDriver: true,
    });
    run.start(({ finished }) => {
      x.removeListener(listener);
      if (!finished) return;
      setLifted(spin.winnerIndex);
      onStopRef.current();
    });
    return () => {
      run.stop();
      x.removeListener(listener);
    };
    // A new draw is a new id; the width is read when it starts.
  }, [spin?.id]);

  const films = spin ? spin.films : idle;
  return (
    <View
      style={styles.plank}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="reel"
    >
      <Animated.View style={[styles.row, { transform: [{ translateX: spin ? x : 0 }] }]}>
        {films.map((film, i) => (
          <View key={`${i}-${film.tmdbId}`} style={lifted === i ? styles.lifted : undefined}>
            <Spine film={film} compact />
          </View>
        ))}
      </Animated.View>
      <View style={styles.board} />
    </View>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  plank: { overflow: 'hidden', paddingTop: 34, marginHorizontal: -PAD },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: GAP, paddingHorizontal: PAD },
  lifted: { transform: [{ translateY: -28 }, { rotate: '-5deg' }] },
  board: {
    height: 14,
    backgroundColor: c.boisClair,
    borderBottomWidth: 6,
    borderBottomColor: '#2F241C',
    elevation: 6,
  },
});
