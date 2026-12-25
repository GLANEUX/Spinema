import type { ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import { theme, type FilmSummary } from '@spinema/shared';
import type { Mark, Tag } from '../lib/sort';
import { useLargeText } from '../lib/useLargeText';
import { useReduceMotion } from '../lib/useReduceMotion';
import { Board } from './Board';
import { LyingBox } from './LyingBox';
import { Poster } from './Poster';

export const SIDE = 16;
export const GAP = 14;
/** The narrowest poster whose corner still holds « Aujourd’hui ». */
const MIN_POSTER = 96;

/** Cut a list into shelf rows. */
export function inRows<T>(items: T[], perRow: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += perRow) out.push(items.slice(i, i + perRow));
  return out;
}

/** How many posters stand side by side on this phone, and how wide they are. */
export function usePosterGrid() {
  const inner = useWindowDimensions().width - SIDE * 2;
  const perRow = Math.max(2, Math.floor((inner + GAP) / (MIN_POSTER + GAP)));
  return { perRow, poster: (inner - GAP * (perRow - 1)) / perRow };
}

/**
 * Films on wooden shelves, seen from the front, or lying in a pile. Only what shows is drawn, so
 * a list of hundreds of films still scrolls.
 */
export function FilmShelf<T extends FilmSummary>({
  films,
  lying = false,
  tagOf,
  markOf,
  moving = true,
  onOpen,
  refreshing,
  onRefresh,
  header,
  footer,
  bare = false,
}: {
  films: T[];
  lying?: boolean;
  /** What the current sort shows on each film. */
  tagOf?: (film: T) => Tag | null;
  /** What I said of it. */
  markOf?: (film: T) => Mark | null;
  /** Titles too long slide: off when the page is behind another one. */
  moving?: boolean;
  /** Stable, or every film is drawn again. */
  onOpen: (tmdbId: number) => void;
  refreshing: boolean;
  onRefresh: () => void;
  header?: ReactElement;
  footer?: ReactElement;
  /** In a box there is no wood under the posters. */
  bare?: boolean;
}) {
  const { perRow, poster } = usePosterGrid();
  const still = useReduceMotion();
  const large = useLargeText();
  return (
    <FlatList
      // Another layout starts again from the top.
      key={lying ? 'pile' : `planches-${perRow}`}
      testID="shelf"
      data={inRows(films, lying ? 1 : perRow)}
      keyExtractor={(row) => String(row[0]?.tmdbId)}
      initialNumToRender={lying ? 10 : 4}
      windowSize={7}
      // The name of a box is typed above the films: its keys work with the keyboard open.
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.page}
      ListHeaderComponent={header ? <View style={styles.header}>{header}</View> : undefined}
      ListFooterComponent={footer ? <View style={styles.header}>{footer}</View> : undefined}
      renderItem={({ item: row }) =>
        lying ? (
          <View style={styles.lying}>
            {row.map((film) => (
              <LyingBox
                key={film.tmdbId}
                film={film}
                large={large}
                tag={tagOf?.(film)}
                mark={markOf?.(film)}
                moving={moving}
                still={still}
                onOpen={onOpen}
              />
            ))}
          </View>
        ) : (
          <View style={styles.plank}>
            <View style={styles.row}>
              {row.map((film) => (
                <Poster
                  key={film.tmdbId}
                  film={film}
                  width={poster}
                  tag={tagOf?.(film)}
                  mark={markOf?.(film)}
                  moving={moving}
                  still={still}
                  onOpen={onOpen}
                />
              ))}
            </View>
            {bare ? null : <Board />}
          </View>
        )
      }
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[theme.colors.moutarde]}
          progressBackgroundColor={theme.colors.plastique}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 6, paddingBottom: 48 },
  header: { paddingHorizontal: 16, paddingBottom: 12 },
  lying: { paddingHorizontal: 16, paddingBottom: 3 },
  plank: { paddingBottom: 16 },
  row: { flexDirection: 'row', gap: GAP, paddingHorizontal: SIDE },
});
