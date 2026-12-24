import { memo, type ReactElement, type Ref } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { theme, type FilmSummary } from '@spinema/shared';
import { useReduceMotion } from '../lib/useReduceMotion';
import { GAP, inRows, SIDE, usePosterGrid } from './FilmShelf';
import { Icon } from './Icon';
import { PosterArt, spokenFilm } from './Poster';

/** Films to tick, as posters. Only what shows is drawn. */
export function FilmPicker({
  films,
  picked,
  onToggle,
  header,
  listRef,
}: {
  films: FilmSummary[];
  /** Ids, in the order they were ticked. */
  picked: number[];
  /** Stable, or every film is drawn again. */
  onToggle: (tmdbId: number) => void;
  header?: ReactElement;
  listRef?: Ref<FlatList<FilmSummary[]>>;
}) {
  const { perRow, poster } = usePosterGrid();
  const still = useReduceMotion();
  return (
    <FlatList
      key={perRow}
      ref={listRef}
      testID="picker"
      data={inRows(films, perRow)}
      extraData={picked}
      keyExtractor={(row) => String(row[0]?.tmdbId)}
      initialNumToRender={4}
      windowSize={7}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.page}
      ListHeaderComponent={header}
      renderItem={({ item: row }) => (
        <View style={styles.row}>
          {row.map((film) => (
            <TickPoster
              key={film.tmdbId}
              film={film}
              width={poster}
              on={picked.includes(film.tmdbId)}
              still={still}
              onToggle={onToggle}
            />
          ))}
        </View>
      )}
    />
  );
}

const TickPoster = memo(function TickPoster({
  film,
  width,
  on,
  still,
  onToggle,
}: {
  film: FilmSummary;
  width: number;
  on: boolean;
  still: boolean;
  onToggle: (tmdbId: number) => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={spokenFilm(film)}
      onPress={() => onToggle(film.tmdbId)}
      style={[styles.case, { width, height: width * 1.5 }]}
    >
      <PosterArt film={film} moving still={still} />
      {on ? <View style={[StyleSheet.absoluteFill, styles.frame]} /> : null}
      <View style={[styles.tick, on ? styles.tickOn : styles.tickOff]}>
        {on ? <Icon name="ok" size={22} color={theme.colors.feutre} /> : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  page: { paddingBottom: 24 },
  row: { flexDirection: 'row', gap: GAP, paddingHorizontal: SIDE, paddingBottom: 16 },
  case: {
    borderWidth: 4,
    borderColor: '#171311',
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#3A2F28',
  },
  frame: { borderWidth: 5, borderColor: theme.colors.moutarde },
  tick: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 32,
    height: 32,
    borderRadius: 7,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickOn: { borderColor: theme.colors.feutre, backgroundColor: theme.colors.moutarde },
  tickOff: { borderColor: '#FFFFFF', backgroundColor: 'rgba(20, 17, 15, 0.72)' },
});
