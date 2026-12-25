import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { theme } from '@spinema/shared';
import { findSpot, type Spot } from '../lib/guide';

/** Between what is lit and its golden ring. */
const AIR = 3;
/** The page may still be moving into place when it is first looked at. */
const LOOKS = [0, 120, 400, 900];

/**
 * Darkens the page but for one thing, ringed in gold: `children` say what it is, told where it
 * lies. Nothing behind can be touched; with `onPress`, the lit thing can.
 */
export function Spotlight({
  name,
  radius,
  label,
  onPress,
  children,
}: {
  /** Which spot of lib/guide.ts, null while there is nothing to show. */
  name: string | null;
  radius: number;
  /** What the lit thing is called, when it can be pressed. */
  label?: string;
  onPress?: () => void;
  children: (at: { spot: Spot | null; width: number; height: number }) => ReactNode;
}) {
  const root = useRef<ViewInstance>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const [spot, setSpot] = useState<Spot | null>(null);

  useEffect(() => {
    if (!name) return setSpot(null);
    const timers = LOOKS.map((wait) =>
      setTimeout(() => {
        if (root.current) findSpot(name, root.current, setSpot);
      }, wait),
    );
    return () => timers.forEach(clearTimeout);
  }, [name, width, height]);

  const hole = spot && {
    left: spot.x - AIR,
    top: spot.y - AIR,
    width: spot.width + AIR * 2,
    height: spot.height + AIR * 2,
  };
  return (
    <View
      ref={root}
      style={StyleSheet.absoluteFill}
      testID="spotlight"
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setSize({ width: w, height: h });
      }}
    >
      {width > 0 ? (
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Path
            d={`M0 0H${width}V${height}H0Z${hole ? rounded(hole, radius) : ''}`}
            fill="#0C0806"
            fillOpacity={0.8}
            fillRule="evenodd"
          />
        </Svg>
      ) : null}
      {hole ? (
        <View
          style={[
            styles.halo,
            {
              left: hole.left - HALO - RING,
              top: hole.top - HALO - RING,
              width: hole.width + (HALO + RING) * 2,
              height: hole.height + (HALO + RING) * 2,
              borderRadius: radius + HALO + RING,
            },
          ]}
        >
          {onPress ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={onPress}
              style={[styles.ring, { borderRadius: radius + RING }]}
            />
          ) : (
            <View style={[styles.ring, { borderRadius: radius + RING }]} />
          )}
        </View>
      ) : null}
      {height > 0 ? children({ spot, width, height }) : null}
    </View>
  );
}

/** A rounded rectangle, as a path. */
function rounded(box: { left: number; top: number; width: number; height: number }, r: number) {
  const { left, top, width, height } = box;
  const arc = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
  return (
    `M${left + r} ${top}h${width - r * 2}${arc(r, r)}v${height - r * 2}${arc(-r, r)}` +
    `h${r * 2 - width}${arc(-r, -r)}v${r * 2 - height}${arc(r, -r)}Z`
  );
}

const RING = 4;
const HALO = 5;
const styles = StyleSheet.create({
  halo: { position: 'absolute', borderWidth: HALO, borderColor: 'rgba(217, 164, 65, 0.35)' },
  ring: { flex: 1, borderWidth: RING, borderColor: theme.colors.moutarde },
});
