import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { theme, type FilmSummary } from '@spinema/shared';
import { PosterArt } from './Poster';

const GAP = 16;
/** How long the reel runs, and how it slows down onto the winner (charte « défilement »). */
const [x1, y1, x2, y2] = theme.motion.defilement.easing as unknown as [
  number,
  number,
  number,
  number,
];
/** Off the middle, a film waiting is smaller and darker. */
const ASIDE = { opacity: 0.55, transform: [{ scale: 0.84 }] };

export interface ReelSpin {
  /** Changes for every new draw. */
  id: number;
  films: FilmSummary[];
  winnerIndex: number;
}

interface ReelProps {
  /** Of the TV screen. */
  width: number;
  height: number;
  still: boolean;
}

const posterWidth = (height: number) => Math.round(height * 0.52);

function Slot({ film, width, still }: { film: FilmSummary; width: number; still: boolean }) {
  return (
    <View style={[styles.poster, { width, height: width * 1.5 }]}>
      <PosterArt film={film} still={still} />
    </View>
  );
}

/** Before a draw: a film of the machine in the middle of the screen, one more on each side. */
export function WaitingFilms({
  films,
  width,
  height,
  still,
}: ReelProps & { films: FilmSummary[] }) {
  const poster = posterWidth(height);
  const [middle, right, left] = films;
  return (
    <View style={styles.screen} importantForAccessibility="no-hide-descendants">
      {[left, middle, right].map((film, i) =>
        film ? (
          <View
            key={film.tmdbId}
            style={[
              styles.waiting,
              { left: (width - poster) / 2 + (i - 1) * (poster + GAP) },
              i !== 1 && ASIDE,
            ]}
          >
            <Slot film={film} width={poster} still={still} />
          </View>
        ) : null,
      )}
    </View>
  );
}

/** The draw: the posters run across the screen, then slow down onto the winner. */
export function TvReel({
  spin,
  width,
  height,
  still,
  onTick,
  onStop,
}: ReelProps & {
  spin: ReelSpin;
  /** A film passed the middle: the clicking sound. */
  onTick: () => void;
  onStop: () => void;
}) {
  const x = useRef(new Animated.Value(0)).current;
  const calls = useRef({ onTick, onStop });
  calls.current = { onTick, onStop };
  const poster = posterWidth(height);
  const step = poster + GAP;

  useEffect(() => {
    let last = 0;
    const listener = x.addListener(({ value }) => {
      const passed = Math.floor(-value / step);
      if (passed === last) return;
      last = passed;
      calls.current.onTick();
    });
    const run = Animated.timing(x, {
      toValue: -spin.winnerIndex * step,
      duration: still ? 0 : theme.motion.defilement.duree,
      easing: Easing.bezier(x1, y1, x2, y2),
      useNativeDriver: true,
    });
    run.start(({ finished }) => {
      x.removeListener(listener);
      if (finished) calls.current.onStop();
    });
    return () => {
      run.stop();
      x.removeListener(listener);
    };
    // One draw, one run: this reel is made anew for the next.
  }, []);

  return (
    <View style={styles.screen} importantForAccessibility="no-hide-descendants" testID="reel">
      <Animated.View
        style={[styles.row, { left: (width - poster) / 2, transform: [{ translateX: x }] }]}
      >
        {spin.films.map((film, i) => (
          <Slot key={`${i}-${film.tmdbId}`} film={film} width={poster} still />
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
  waiting: { position: 'absolute' },
  row: { position: 'absolute', flexDirection: 'row', gap: GAP },
  poster: {
    borderWidth: 3,
    borderColor: '#0B0A0A',
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#3A2F28',
  },
});
