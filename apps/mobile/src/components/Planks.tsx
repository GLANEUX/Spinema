import type { ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import { theme, type FilmSummary } from '@spinema/shared';
import { SPINE_WIDTH, Spine } from './Spine';

const GAP = 4;
const SIDE = 16;

/** Cut a list into shelf rows. */
function rows<T>(items: T[], perRow: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += perRow) out.push(items.slice(i, i + perRow));
  return out;
}

/** Cassettes standing on wooden planks. Only the planks near the screen are drawn. */
export function Planks({
  films,
  onOpen,
  refreshing,
  onRefresh,
  header,
}: {
  films: FilmSummary[];
  onOpen: (tmdbId: number) => void;
  refreshing: boolean;
  onRefresh: () => void;
  /** Above the planks: an error, or the empty page. */
  header?: ReactElement;
}) {
  const { width } = useWindowDimensions();
  const perRow = Math.max(1, Math.floor((width - 2 * SIDE + GAP) / (SPINE_WIDTH + GAP)));
  return (
    <FlatList
      testID="shelf"
      data={rows(films, perRow)}
      keyExtractor={(row) => String(row[0]?.tmdbId)}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListHeaderComponent={header}
      renderItem={({ item: row }) => (
        <View style={styles.plank}>
          <View style={styles.row}>
            {row.map((film) => (
              <Spine key={film.tmdbId} film={film} onPress={() => onOpen(film.tmdbId)} />
            ))}
          </View>
          <View style={styles.board} />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SIDE, paddingTop: 12, paddingBottom: 40, gap: 22 },
  plank: { paddingTop: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: GAP },
  board: {
    height: 14,
    marginHorizontal: -SIDE + 2,
    backgroundColor: theme.colors.boisClair,
    borderBottomWidth: 6,
    borderBottomColor: '#2F241C',
    elevation: 6,
  },
});
