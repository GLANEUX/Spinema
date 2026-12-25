import { memo } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { theme, tmdbImage, type BoxPreview } from '@spinema/shared';
import { filmCount } from '../lib/format';
import { Icon } from './Icon';
import { labelColor } from './Poster';
import { Text } from './Text';

/** Films dropped in by hand never stand quite straight. */
const TILT = ['-3deg', '1.5deg', '-1deg', '3deg'] as const;
const SINK = [4, 0, 6, 2] as const;
const POSTER = 52;

/**
 * A box of films (mockup, carton 3): cream cardboard with Spinema's four stripes and a cut-out
 * handle, the posters of its first films sticking out.
 */
export const Carton = memo(function Carton({
  id,
  label,
  count,
  previews,
  onOpen,
}: {
  id: string;
  label: string;
  count: number;
  previews: BoxPreview[];
  /** Stable, or every box is drawn again. */
  onOpen: (id: string) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${filmCount(count)}`}
      accessibilityHint="Ouvre le carton"
      onPress={() => onOpen(id)}
      style={styles.box}
    >
      {({ pressed }) => (
        <>
          <View style={styles.back} />
          <View style={[styles.films, pressed && styles.up]}>
            {previews.map((film, i) => (
              <View
                key={film.tmdbId}
                style={[
                  styles.film,
                  i > 0 && styles.behind,
                  { backgroundColor: labelColor(film.tmdbId) },
                  { transform: [{ rotate: TILT[i % 4] as string }, { translateY: SINK[i % 4]! }] },
                ]}
              >
                {film.posterPath ? (
                  <Image
                    source={{ uri: tmdbImage(film.posterPath, 'w185') }}
                    style={StyleSheet.absoluteFill}
                    accessibilityIgnoresInvertColors
                  />
                ) : (
                  <Icon name="cassette" size={26} color={theme.colors.feutre} />
                )}
              </View>
            ))}
          </View>
          <View style={styles.front}>
            <View style={styles.handle} />
            <View style={styles.stripes}>
              {STRIPES.map((color) => (
                <View key={color} style={[styles.stripe, { backgroundColor: color }]} />
              ))}
            </View>
            <View style={styles.words}>
              <Text style={styles.name}>{label}</Text>
              <Text style={styles.count}>{filmCount(count)}</Text>
            </View>
          </View>
        </>
      )}
    </Pressable>
  );
});

const c = theme.colors;
const STRIPES = [c.rouge, c.orange, c.moutarde, c.bleuVert];
/** Height of the films above the front of the box. */
const ABOVE = 70;
/** Cream cardboard; the plain colour is for the phones that cannot draw the light. */
export const CARDBOARD = {
  backgroundColor: '#EFE1C1',
  backgroundImage: 'linear-gradient(#f7edd3, #e6d5ad)',
} as const;
/** The same, darker near its sides. */
export const shaded = (edge: number, strength: number) => ({
  ...CARDBOARD,
  backgroundImage: `linear-gradient(90deg, rgba(80, 50, 10, ${strength}), rgba(80, 50, 10, 0) ${edge}%, rgba(80, 50, 10, 0) ${100 - edge}%, rgba(80, 50, 10, ${strength})), ${CARDBOARD.backgroundImage}`,
});
const styles = StyleSheet.create({
  // Two boxes side by side stay as tall as each other when a name takes two lines.
  box: { flexGrow: 1, paddingTop: ABOVE },
  back: {
    position: 'absolute',
    left: 4,
    right: 4,
    top: 50,
    height: 36,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    backgroundColor: '#6B583A',
    backgroundImage: 'linear-gradient(#3b2f1d, #8d7a55)',
  },
  films: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  up: { transform: [{ translateY: -4 }] },
  film: {
    width: POSTER,
    height: POSTER * 1.5,
    borderRadius: 4,
    borderWidth: 3,
    borderColor: '#171311',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  behind: { marginLeft: -14 },
  front: {
    flexGrow: 1,
    minHeight: 122,
    overflow: 'hidden',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    ...shaded(9, 0.22),
    boxShadow: '0 9px 12px rgba(0, 0, 0, 0.55), inset 0 3px 1px #fffaf0',
  },
  handle: {
    alignSelf: 'center',
    width: 50,
    height: 15,
    marginTop: 9,
    marginBottom: 8,
    borderRadius: 8,
    backgroundColor: '#33271A',
    backgroundImage: 'linear-gradient(#1a120a, #4d3a22)',
    boxShadow: 'inset 0 2px 3px #000000, 0 1px 0 #ffffff',
  },
  stripes: { height: 20 },
  stripe: { flex: 1 },
  words: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 9,
  },
  name: {
    fontFamily: theme.fonts.imprime,
    fontSize: 17,
    lineHeight: 19,
    textAlign: 'center',
    color: c.feutre,
  },
  count: { fontFamily: theme.fonts.texte, fontSize: 15, color: c.feutre },
});
