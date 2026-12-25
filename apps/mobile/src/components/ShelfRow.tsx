import type { ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { theme, type FilmSummary } from '@spinema/shared';
import { useLargeText } from '../lib/useLargeText';
import type { MyFilms } from '../lib/useMyFilms';
import { useReduceMotion } from '../lib/useReduceMotion';
import { Board } from './Board';
import { Icon } from './Icon';
import { Key } from './Key';
import { ShopPoster } from './ShopPoster';
import { Sign } from './Sign';
import { Text } from './Text';

/** One shelf of the video club: its lit sign, and films to go through sideways. */
export function ShelfRow({
  name,
  films,
  mine,
  width = 92,
  moving,
  onOpen,
  onAll,
  onRetry,
  children,
}: {
  name: string;
  /** null while they are on their way. */
  films: FilmSummary[] | null;
  mine: MyFilms;
  /** Of a poster. */
  width?: number;
  moving?: boolean;
  /** Stable, or every film is drawn again. */
  onOpen: (tmdbId: number) => void;
  /** « Tout voir ». */
  onAll?: () => void;
  /** The films did not come. */
  onRetry?: () => void;
  /** Stands on the board instead of films. */
  children?: ReactNode;
}) {
  const still = useReduceMotion();
  const large = useLargeText();
  return (
    <View style={styles.shelf}>
      <View style={[styles.head, large && styles.stacked]}>
        <Sign>{name}</Sign>
        {onAll && films?.length ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Tout voir, ${name}`}
            onPress={onAll}
            style={styles.all}
          >
            <Text style={styles.allText}>Tout voir</Text>
            <View style={styles.onwards}>
              <Icon name="retour" size={20} />
            </View>
          </Pressable>
        ) : null}
      </View>
      <View>
        {children ??
          (onRetry ? (
            <View style={styles.failed}>
              <Text style={styles.failedText}>Ce rayon n’est pas venu.</Text>
              <Key label="Réessayer" tone="dark" onPress={onRetry} />
            </View>
          ) : films ? (
            <FlatList
              horizontal
              testID={`rayon-${name}`}
              data={films}
              keyExtractor={(film) => String(film.tmdbId)}
              initialNumToRender={5}
              keyboardShouldPersistTaps="handled"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.films}
              renderItem={({ item }) => (
                <ShopPoster
                  film={item}
                  width={width}
                  place={mine.placeOf(item.tmdbId)}
                  moving={moving}
                  still={still}
                  onOpen={onOpen}
                  onToggle={mine.toggle}
                />
              )}
            />
          ) : (
            <View
              style={[styles.films, styles.row]}
              accessible
              accessibilityLabel={`${name}, les films arrivent`}
            >
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={[styles.empty, { width, height: width * 1.5 }]} />
              ))}
            </View>
          ))}
        <Board />
      </View>
    </View>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  shelf: { gap: 11 },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
  },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  all: {
    minHeight: theme.touche.zoneMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  allText: { fontFamily: theme.fonts.texteFort, fontSize: 16, color: c.etiquette },
  onwards: { transform: [{ scaleX: -1 }] },
  films: { gap: 15, paddingHorizontal: 20 },
  row: { flexDirection: 'row', overflow: 'hidden' },
  empty: { borderRadius: 6, borderWidth: 4, borderColor: '#171311', backgroundColor: '#3A2F28' },
  failed: { gap: 10, paddingHorizontal: 16, paddingBottom: 14 },
  failedText: { fontFamily: theme.fonts.texte, fontSize: 17, color: c.etiquette },
});
