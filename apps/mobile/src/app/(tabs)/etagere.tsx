import { useCallback, useState, type ReactNode } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import {
  CRITERIA,
  CRITERION_LABELS,
  theme,
  type Category,
  type CollectionSummary,
  type Criterion,
  type ShelfFilm,
} from '@spinema/shared';
import { Carton } from '../../components/Carton';
import { CartonForm } from '../../components/CartonForm';
import { Key } from '../../components/Key';
import { Memo, Note } from '../../components/Memo';
import { Sorter } from '../../components/Sorter';
import { SPINE_WIDTH, Spine } from '../../components/Spine';
import { TabScreen } from '../../components/TabScreen';
import {
  createCollection,
  getCategories,
  getCollections,
  getMyList,
  getSeen,
  messageOf,
  type ListedFilm,
} from '../../lib/films';

const GAP = 4;
const SIDE = 16;

type Sort = 'tout' | Criterion;
const SORTS: (readonly [Sort, string])[] = [
  ['tout', 'étagère'],
  ...CRITERIA.map((c) => [c, CRITERION_LABELS[c]] as const),
];

/** Cut a list into shelf rows. */
function rows<T>(items: T[], perRow: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += perRow) out.push(items.slice(i, i + perRow));
  return out;
}

interface Shelf {
  films: ListedFilm[];
  seen: ShelfFilm[];
  collections: CollectionSummary[];
  categories: Category[];
}

/**
 * « Étagère » (mockup, library): my « À voir » as cassettes standing on planks, the films I saw
 * on a « Déjà vus » plank, then my boxes. « Ranger par » puts the films to see in boxes instead.
 */
export default function ShelfScreen() {
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [sort, setSort] = useState<Sort>('tout');
  const [creating, setCreating] = useState(false);
  const { width } = useWindowDimensions();
  const perRow = Math.max(1, Math.floor((width - 2 * SIDE + GAP) / (SPINE_WIDTH + GAP)));

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const [films, seen, collections, categories] = await Promise.all([
        getMyList(signal),
        getSeen(signal),
        getCollections(signal),
        getCategories(signal),
      ]);
      setShelf({ films, seen, collections, categories });
      setError(null);
    } catch (e) {
      if (!signal?.aborted) setError(messageOf(e));
    }
  }, []);

  // Again each time the tab comes back: a film may have been added, seen or boxed elsewhere.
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

  async function create(name: string) {
    const collection = await createCollection(name);
    setCreating(false);
    setShelf((s) => s && { ...s, collections: [...s.collections, collection] });
    router.push(`/carton/${collection.id}`);
  }

  const toSee = shelf?.films.filter((f) => !f.seen) ?? [];
  const count = toSee.length;
  const subtitle =
    shelf === null
      ? undefined
      : count === 0
        ? 'Rien à voir en rayon pour l’instant.'
        : `${count} cassette${count > 1 ? 's' : ''} à voir · touche-en une pour sa fiche`;
  const open = (tmdbId: number) => router.push(`/film/${tmdbId}`);
  const boxes = shelf?.categories.filter((c) => c.criterion === sort) ?? [];

  return (
    <TabScreen title="Mes films à voir" subtitle={subtitle}>
      <ScrollView
        testID="shelf"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      >
        {error ? <Note tone="error">{error}</Note> : null}
        {shelf === null ? (
          error ? (
            <Key label="Réessayer" tone="dark" busy={refreshing} onPress={() => void refresh()} />
          ) : (
            <Text style={styles.small}>Je range l’étagère…</Text>
          )
        ) : null}
        {shelf !== null && shelf.films.length === 0 && shelf.seen.length === 0 ? (
          <Memo title="Ton étagère est vide">
            <Note>
              Cherche des films dans « Trouver » et ajoute ceux qui te tentent : ils viendront se
              ranger ici.
            </Note>
            <Key label="Trouver des films" onPress={() => router.navigate('/trouver')} />
          </Memo>
        ) : null}

        {shelf !== null && count > 0 ? (
          <View style={styles.sorter}>
            <Text style={styles.small} importantForAccessibility="no">
              Ranger par
            </Text>
            <Sorter label="Ranger par" options={SORTS} value={sort} onChange={setSort} />
          </View>
        ) : null}

        {sort === 'tout' || count === 0 ? (
          <>
            {rows(toSee, perRow).map((row, i) => (
              <Plank key={`a${i}`}>
                {row.map((film) => (
                  <Spine key={film.tmdbId} film={film} onPress={() => open(film.tmdbId)} />
                ))}
              </Plank>
            ))}
            {rows(shelf?.seen ?? [], perRow).map((row, i) => (
              <Plank
                key={`v${i}`}
                tag={i === 0 ? `Déjà vus · ${shelf?.seen.length ?? 0}` : undefined}
              >
                {row.map((film) => (
                  <Spine key={film.tmdbId} film={film} seen onPress={() => open(film.tmdbId)} />
                ))}
              </Plank>
            ))}
          </>
        ) : (
          <View style={styles.grid} testID="categories">
            {boxes.length === 0 ? (
              <Text style={styles.small}>Aucun carton automatique pour ce tri.</Text>
            ) : null}
            {boxes.map((box, i) => (
              <View key={box.key} style={styles.cell}>
                <Carton
                  label={box.label}
                  tmdbIds={box.tmdbIds}
                  tilt={i % 2 ? 2 : -2}
                  onPress={() =>
                    router.push({ pathname: '/carton/[id]', params: { id: 'auto', key: box.key } })
                  }
                />
              </View>
            ))}
          </View>
        )}

        {shelf !== null ? (
          <>
            <Text style={styles.heading} accessibilityRole="header">
              Mes cartons
            </Text>
            <View style={styles.grid}>
              {shelf.collections.map((box, i) => (
                <View key={box.id} style={styles.cell}>
                  <Carton
                    label={box.name}
                    tmdbIds={box.tmdbIds}
                    tilt={i % 2 ? -2 : 2}
                    onPress={() => router.push(`/carton/${box.id}`)}
                  />
                </View>
              ))}
              {creating ? null : (
                <View style={styles.cell}>
                  <Carton
                    label="+ nouveau carton"
                    fresh
                    tilt={0}
                    onPress={() => setCreating(true)}
                  />
                </View>
              )}
            </View>
            {creating ? (
              <CartonForm
                title="Nouveau carton"
                submitLabel="Ranger ce carton"
                onSubmit={create}
                onCancel={() => setCreating(false)}
              />
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </TabScreen>
  );
}

/** A wooden plank with its cassettes, and maybe a scotch tag on its edge. */
function Plank({ children, tag }: { children: ReactNode; tag?: string }) {
  return (
    <View style={styles.plank}>
      <View style={styles.row}>{children}</View>
      <View style={styles.board} />
      {tag ? (
        <Text style={styles.tag} accessibilityRole="header">
          {tag}
        </Text>
      ) : null}
    </View>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  content: { paddingHorizontal: SIDE, paddingTop: 12, paddingBottom: 32, gap: 22 },
  sorter: { gap: 4 },
  small: { fontFamily: theme.fonts.main, fontSize: 17, color: c.poussiere },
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
  tag: {
    position: 'absolute',
    left: 2,
    bottom: -12,
    backgroundColor: c.scotch,
    color: c.feutre,
    fontFamily: theme.fonts.feutre,
    fontSize: 13,
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 2,
    transform: [{ rotate: '-3deg' }],
    elevation: 7,
  },
  heading: { fontFamily: theme.fonts.feutre, fontSize: 22, color: c.etiquette, marginTop: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 24, columnGap: 14, paddingTop: 12 },
  cell: { width: '47%' },
});
