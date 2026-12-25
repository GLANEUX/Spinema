import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { Text } from './Text';

/** Slow enough to read along, in dp per second. */
const SPEED = { line: 45, block: 14 };
/** Time to read what shows, before leaving and before coming back. */
const PAUSE = 1800;

/** Slides by `overflow` and comes back, for as long as `moving`. */
function useGlide(overflow: number, moving: boolean, speed: number) {
  const at = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    at.setValue(0);
    if (!moving || overflow < 1) return;
    const slide = (toValue: number) =>
      Animated.timing(at, {
        toValue,
        duration: Math.max(900, (overflow / speed) * 1000),
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });
    const loop = Animated.loop(
      Animated.sequence([Animated.delay(PAUSE), slide(-overflow), Animated.delay(PAUSE), slide(0)]),
    );
    loop.start();
    return () => loop.stop();
  }, [at, overflow, moving, speed]);
  return at;
}

interface GlideProps {
  children: string;
  style: StyleProp<TextStyle>;
  /** Off screen, or with the phone's animations turned off, nothing moves. */
  moving: boolean;
}

/** A title on one line: too long, it slides sideways to be read to its end, then comes back. */
export function GlideLine({ children, style, moving }: GlideProps) {
  const [room, setRoom] = useState(0);
  const [length, setLength] = useState(0);
  const at = useGlide(room > 0 ? length - room : 0, moving, SPEED.line);
  return (
    <View
      style={styles.window}
      onLayout={(e: LayoutChangeEvent) => setRoom(e.nativeEvent.layout.width)}
      testID="glide-window"
    >
      {/* Much wider than the window, so the text lies at its full length. */}
      <View style={styles.rail}>
        <Animated.View
          style={{ transform: [{ translateX: at }] }}
          onLayout={(e: LayoutChangeEvent) => setLength(e.nativeEvent.layout.width)}
          testID="glide-text"
        >
          <Text style={style} numberOfLines={1}>
            {children}
          </Text>
        </Animated.View>
      </View>
    </View>
  );
}

/** A title on a few lines: too long for `maxHeight`, it slides up to its end, then comes back. */
export function GlideBlock({
  children,
  style,
  moving,
  maxHeight,
  maxFontSizeMultiplier,
}: GlideProps & { maxHeight: number; maxFontSizeMultiplier?: number }) {
  const [height, setHeight] = useState(0);
  const at = useGlide(height - maxHeight, moving, SPEED.block);
  return (
    <View style={{ maxHeight, overflow: 'hidden' }}>
      <Animated.View
        style={[styles.block, { transform: [{ translateY: at }] }]}
        onLayout={(e: LayoutChangeEvent) => setHeight(e.nativeEvent.layout.height)}
        testID="glide-text"
      >
        <Text style={style} maxFontSizeMultiplier={maxFontSizeMultiplier}>
          {children}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  window: { flex: 1, overflow: 'hidden' },
  rail: { width: 4000, flexDirection: 'row' },
  block: { flexShrink: 0 },
});
