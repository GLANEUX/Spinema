import type { ReactElement } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { theme } from '@spinema/shared';
import type { FilmPages } from '../lib/useFilmPages';
import type { MyFilms } from '../lib/useMyFilms';
import { useReduceMotion } from '../lib/useReduceMotion';
import { GAP, SIDE, inRows, usePosterGrid } from './FilmShelf';
import { Key } from './Key';
import { ShopPoster } from './ShopPoster';
import { Text } from './Text';

/** Every film of a shelf, three by three, for as long as one scrolls. */
export function PosterWall({
  pages,
  mine,
  moving,
  header,
  onOpen,
}: {
  pages: FilmPages;
  mine: MyFilms;
  moving?: boolean;
  header?: ReactElement;
  /** Stable, or every film is drawn again. Without it, a poster does what its « + » does. */
  onOpen?: (tmdbId: number) => void;
}) {
  const { perRow, poster } = usePosterGrid();
  const still = useReduceMotion();
  return (
    <FlatList
      key={perRow}
      testID="wall"
      data={inRows(pages.films, perRow)}
      extraData={mine.placeOf}
      keyExtractor={(row) => String(row[0]?.tmdbId)}
      initialNumToRender={4}
      windowSize={7}
      contentContainerStyle={styles.page}
      onEndReached={pages.next}
      onEndReachedThreshold={0.6}
      ListHeaderComponent={header ? <View style={styles.header}>{header}</View> : undefined}
      ListFooterComponent={<NextPage pages={pages} />}
      renderItem={({ item: row }) => (
        <View style={styles.row}>
          {row.map((film) => (
            <ShopPoster
              key={film.tmdbId}
              film={film}
              width={poster}
              place={mine.placeOf(film.tmdbId)}
              moving={moving}
              still={still}
              onOpen={onOpen}
              onToggle={mine.toggle}
            />
          ))}
        </View>
      )}
    />
  );
}

/** Under the last films: the next ones are coming, or did not. */
export function NextPage({ pages: { more, next } }: { pages: FilmPages }) {
  if (more === 'no') return null;
  return (
    <View style={styles.next} accessibilityLiveRegion="polite">
      <Text style={styles.nextText}>
        {more === 'loading' ? 'D’autres films arrivent…' : 'La suite n’est pas venue.'}
      </Text>
      {more === 'failed' ? <Key label="Réessayer" tone="dark" onPress={next} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 4, paddingBottom: 36 },
  header: { paddingHorizontal: SIDE, paddingBottom: 14 },
  row: { flexDirection: 'row', gap: GAP, paddingHorizontal: SIDE, paddingBottom: 18 },
  next: { gap: 10, paddingHorizontal: SIDE, paddingVertical: 8 },
  nextText: {
    fontFamily: theme.fonts.texte,
    fontSize: 17,
    textAlign: 'center',
    color: theme.colors.etiquette,
  },
});
