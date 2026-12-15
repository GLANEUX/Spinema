import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme, tmdbImage, type FilmSummary } from '@spinema/shared';
import { labelColor } from './Jaquette';

/**
 * The old TV of the living room (mockup « tv »): a rounded screen showing a film's poster, or a
 * handwritten line scribbled across the glass.
 */
export function Tv({
  film,
  scribble,
  onPress,
  big = false,
  children,
}: {
  film?: FilmSummary | null;
  scribble?: string;
  onPress?: () => void;
  big?: boolean;
  children?: ReactNode;
}) {
  const screen = (
    <View style={[styles.screen, big && styles.screenBig]}>
      {film ? (
        film.posterPath ? (
          <Image
            source={{ uri: tmdbImage(film.posterPath, big ? 'w500' : 'w342') }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: labelColor(film.tmdbId) }]} />
        )
      ) : null}
      {film ? (
        <View style={styles.caption}>
          <Text style={styles.title} numberOfLines={2}>
            {film.title}
          </Text>
        </View>
      ) : null}
      {scribble ? <Text style={styles.scribble}>{scribble}</Text> : null}
      <View style={styles.glass} pointerEvents="none" />
      {children}
    </View>
  );
  return (
    <View style={[styles.tv, big && styles.tvBig]}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={film ? `${film.title} : ouvrir la fiche` : 'Télé'}
          onPress={onPress}
        >
          {screen}
        </Pressable>
      ) : (
        screen
      )}
      <View style={styles.chin} importantForAccessibility="no-hide-descendants">
        <Text style={styles.brand}>SPINEMA</Text>
        <View style={styles.power} />
      </View>
    </View>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  tv: {
    width: '100%',
    maxWidth: 280,
    alignSelf: 'center',
    backgroundColor: c.plastiqueClair,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    padding: 12,
    paddingBottom: 8,
    gap: 7,
    elevation: 8,
  },
  tvBig: { maxWidth: 360 },
  screen: {
    aspectRatio: 4 / 3,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#070707',
    borderWidth: 3,
    borderColor: '#121010',
    justifyContent: 'center',
  },
  screenBig: { aspectRatio: 3 / 4 },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  title: {
    fontFamily: theme.fonts.imprime,
    fontSize: 20,
    lineHeight: 21,
    textTransform: 'uppercase',
    color: '#FFFFFF',
  },
  scribble: {
    padding: 14,
    textAlign: 'center',
    fontFamily: theme.fonts.feutre,
    fontSize: 23,
    lineHeight: 27,
    color: c.etiquette,
    transform: [{ rotate: '-6deg' }],
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowRadius: 8,
  },
  glass: {
    ...StyleSheet.absoluteFill,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  chin: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  brand: {
    fontFamily: theme.fonts.imprime,
    fontSize: 9,
    letterSpacing: 1,
    color: '#8A837D',
  },
  power: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FF5A4A' },
});
