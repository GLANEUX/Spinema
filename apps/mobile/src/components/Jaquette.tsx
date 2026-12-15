import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme, tmdbImage, type FilmSummary } from '@spinema/shared';
import { CertBadge, certificationLabel } from './CertBadge';

/** Label colour of a film, always the same for the same film. */
export const labelColor = (tmdbId: number) =>
  theme.colors.etiquettes[tmdbId % theme.colors.etiquettes.length] as string;

/** A VHS box seen from the front: the poster in its plastic case (mockup, « jaq »). */
export function Jaquette({
  film,
  seen = false,
  onPress,
}: {
  film: FilmSummary;
  /** Seen: greyed with a red « vu » across. */
  seen?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${film.title}${film.year ? `, ${film.year}` : ''}, ${certificationLabel(film.certification)}${seen ? ', vu' : ''}`}
      accessibilityHint="Ouvre sa fiche"
      onPress={onPress}
      style={({ pressed }) => [styles.case, pressed && styles.pressed]}
    >
      <View style={styles.spine} />
      <View style={styles.art}>
        {film.posterPath ? (
          <Image
            source={{ uri: tmdbImage(film.posterPath, 'w185') }}
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <View
            style={[
              StyleSheet.absoluteFill,
              styles.blank,
              { backgroundColor: labelColor(film.tmdbId) },
            ]}
          >
            <Text style={styles.blankTitle} numberOfLines={4}>
              {film.title}
            </Text>
          </View>
        )}
        <View style={styles.cert}>
          <CertBadge certification={film.certification} size={24} />
        </View>
        {seen ? (
          <View style={styles.seen} accessible={false}>
            <Text style={styles.stamp}>vu</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  case: {
    flexDirection: 'row',
    backgroundColor: c.plastique,
    borderRadius: 4,
    padding: 5,
    paddingLeft: 0,
    elevation: 6,
  },
  pressed: { transform: [{ translateY: 2 }] },
  spine: { width: 10 },
  art: { flex: 1, aspectRatio: 2 / 3, overflow: 'hidden', backgroundColor: c.etagere },
  blank: { justifyContent: 'flex-end', padding: 6 },
  blankTitle: {
    fontFamily: theme.fonts.imprime,
    fontSize: 14,
    lineHeight: 15,
    color: c.feutre,
    textTransform: 'uppercase',
  },
  cert: { position: 'absolute', top: 4, right: 4 },
  seen: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(36, 33, 32, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stamp: {
    fontFamily: theme.fonts.feutre,
    fontSize: 30,
    color: '#E0503F',
    transform: [{ rotate: '-18deg' }],
  },
});
