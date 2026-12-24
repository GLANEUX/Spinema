import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme, type FilmSummary } from '@spinema/shared';
import { certificationLabel } from './CertBadge';
import { labelColor } from './Jaquette';

export const SPINE_WIDTH = 34;
const LABEL_WIDTH = 26;

/** A cassette standing on the shelf: its spine with a handwritten label (mockup, « vt »). */
export function Spine({
  film,
  compact = false,
  onPress,
}: {
  film: FilmSummary;
  /** Shorter, for the machine's reel. */
  compact?: boolean;
  onPress?: () => void;
}) {
  // Not all the same height, like real boxes.
  const height = (compact ? 112 : 160) + (film.tmdbId % 3) * 8;
  const label = height - 22;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${film.title}, ${certificationLabel(film.certification)}`}
      accessibilityHint={onPress ? 'Ouvre sa fiche' : undefined}
      disabled={!onPress}
      onPress={onPress}
      // Spines are narrow: the gap around them counts as the spine.
      hitSlop={{ left: 4, right: 4, top: 8 }}
      style={({ pressed }) => [styles.spine, { height }, pressed && styles.pulled]}
    >
      <View style={[styles.label, { height: label, backgroundColor: labelColor(film.tmdbId) }]}>
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
          style={[
            styles.title,
            {
              width: label,
              left: (LABEL_WIDTH - label) / 2,
              top: (label - LABEL_WIDTH) / 2,
            },
          ]}
        >
          {film.title}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  spine: {
    width: SPINE_WIDTH,
    backgroundColor: '#1F1C1B',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    paddingTop: 7,
    alignItems: 'center',
  },
  pulled: { transform: [{ translateY: -12 }, { rotate: '-4deg' }] },
  label: { width: LABEL_WIDTH, overflow: 'hidden' },
  title: {
    position: 'absolute',
    height: LABEL_WIDTH,
    lineHeight: LABEL_WIDTH,
    textAlign: 'center',
    fontFamily: theme.fonts.feutre,
    fontSize: 14,
    color: theme.colors.feutre,
    transform: [{ rotate: '-90deg' }],
  },
});
