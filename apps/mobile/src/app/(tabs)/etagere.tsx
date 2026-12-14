import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { theme } from '@spinema/shared';
import { Key } from '../../components/Key';
import { Memo, Note } from '../../components/Memo';
import { SPINE_WIDTH, Spine } from '../../components/Spine';
import { TabScreen } from '../../components/TabScreen';
import { getMyList, messageOf, type ListedFilm } from '../../lib/films';

const GAP = 4;
const SIDE = 16;

/** Cut a list into shelf rows. */
function rows<T>(items: T[], perRow: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += perRow) out.push(items.slice(i, i + perRow));
  return out;
}

/** « Étagère » (mockup, library): my « À voir » as cassettes standing on planks. */
export default function Shelf() {
  const [films, setFilms] = useState<ListedFilm[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const { width } = useWindowDimensions();
  const perRow = Math.max(1, Math.floor((width - 2 * SIDE + GAP) / (SPINE_WIDTH + GAP)));

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      setFilms(await getMyList(signal));
      setError(null);
    } catch (e) {
      if (!signal?.aborted) setError(messageOf(e));
    }
  }, []);

  // Again each time the tab comes back: a film may have been added from « Trouver ».
  useFocusEffect(
    useCallback(() => {
      const ctrl = new AbortController();
      void load(ctrl.signal);
      return () => ctrl.abort();
    }, [load]),
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const count = films?.length ?? 0;
  const subtitle =
    films === null
      ? undefined
      : count === 0
        ? 'Rien en rayon pour l’instant.'
        : `${count} cassette${count > 1 ? 's' : ''} à voir · touche-en une pour sa fiche`;

  return (
    <TabScreen title="Mes films à voir" subtitle={subtitle}>
      <ScrollView
        testID="shelf"
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      >
        {error ? <Note tone="error">{error}</Note> : null}
        {films !== null && count === 0 ? (
          <Memo title="Ton étagère est vide">
            <Note>
              Cherche des films dans « Trouver » et ajoute ceux qui te tentent : ils viendront se
              ranger ici.
            </Note>
            <Key label="Trouver des films" onPress={() => router.navigate('/trouver')} />
          </Memo>
        ) : null}
        {rows(films ?? [], perRow).map((row, i) => (
          <View key={i} style={styles.plank}>
            <View style={styles.row}>
              {row.map((film) => (
                <Spine
                  key={film.tmdbId}
                  film={film}
                  onPress={() => router.push(`/film/${film.tmdbId}`)}
                />
              ))}
            </View>
            <View style={styles.board} />
          </View>
        ))}
      </ScrollView>
    </TabScreen>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  content: { paddingHorizontal: SIDE, paddingTop: 12, paddingBottom: 32, gap: 22 },
  plank: { paddingTop: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: GAP },
  board: {
    height: 14,
    marginHorizontal: -SIDE + 2,
    backgroundColor: c.boisClair,
    borderBottomWidth: 6,
    borderBottomColor: '#2F241C',
    elevation: 6,
  },
});
