import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import {
  DECADES,
  GENRES,
  theme,
  type DecadeKey,
  type DiscoverList,
  type FilmSearch,
  type FilmSummary,
} from '@spinema/shared';
import { Jaquette } from '../../components/Jaquette';
import { Key } from '../../components/Key';
import { Note } from '../../components/Memo';
import { Sorter } from '../../components/Sorter';
import { TabScreen } from '../../components/TabScreen';
import {
  addToMyList,
  discoverFilms,
  getMyList,
  messageOf,
  searchFilms,
  type Shelf,
} from '../../lib/films';

/** Pause in typing before searching. */
const SEARCH_DELAY = 400;

type Status = 'loading' | 'done' | 'error';

const LISTS: readonly (readonly [DiscoverList, string])[] = [
  ['tendances', 'Tendances'],
  ['populaires', 'Populaires'],
  ['mieux-notes', 'Mieux notés'],
];
const ALL = 'tous';
// Alphabetical, without TV films: this is a cinema.
const GENRE_KEYS: readonly (readonly [string, string])[] = [
  [ALL, 'tous les genres'],
  ...Object.entries(GENRES)
    .filter(([id]) => id !== '10770')
    .sort((a, b) => a[1].localeCompare(b[1], 'fr'))
    .map(([id, name]) => [id, name.toLowerCase()] as const),
];
const DECADE_KEYS: readonly (readonly [string, string])[] = [
  [ALL, 'toutes les époques'],
  ...DECADES.map((d) => [d.key, d.label] as const),
];
const START: Shelf = { list: 'tendances', genre: null, decade: null };

/** What the crate shows when nothing is typed. */
function shelfCaption(shelf: Shelf): string {
  if (shelf.list === 'tendances') return 'Les tendances de la semaine';
  const decade = DECADES.find((d) => d.key === shelf.decade);
  return [
    shelf.list === 'populaires' ? 'Les plus populaires' : 'Les mieux notés',
    shelf.genre !== null ? `en ${(GENRES[shelf.genre] as string).toLowerCase()}` : null,
    decade ? `des ${decade.label}`.replace('des avant', 'd’avant') : null,
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * « Trouver » (mockup, discover): with nothing typed, a crate of trends or of the catalogue by
 * genre and decade; with a title, a TMDB search. Both scroll forever; add to my « À voir ».
 */
export default function Find() {
  const [query, setQuery] = useState('');
  const [shelf, setShelf] = useState<Shelf>(START);
  const [films, setFilms] = useState<FilmSummary[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const [mine, setMine] = useState<Set<number>>(new Set());
  const [more, setMore] = useState(false);
  /** The next page failed: the crate stays, with a key to try again. */
  const [moreFailed, setMoreFailed] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);

  // What is already on my shelf, again each time the tab comes back.
  useFocusEffect(
    useCallback(() => {
      const ctrl = new AbortController();
      getMyList(ctrl.signal)
        .then((list) => setMine(new Set(list.map((f) => f.tmdbId))))
        .catch(() => {});
      return () => ctrl.abort();
    }, []),
  );

  const load = useCallback(async (q: string, current: Shelf, p: number) => {
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    try {
      const found: FilmSearch = q
        ? await searchFilms(q, p, ctrl.signal)
        : await discoverFilms(current, p, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setFilms((before) => {
        if (p === 1) return found.results;
        // TMDB pages can overlap when its order moves between two pages.
        const seen = new Set(before.map((f) => f.tmdbId));
        return [...before, ...found.results.filter((f) => !seen.has(f.tmdbId))];
      });
      setMoreFailed(false);
      setPage(found.page);
      setTotalPages(found.totalPages);
      setStatus('done');
    } catch (e) {
      if (ctrl.signal.aborted) return;
      if (p > 1) setMoreFailed(true);
      else {
        setError(messageOf(e));
        setStatus('error');
      }
    } finally {
      if (!ctrl.signal.aborted) setMore(false);
    }
  }, []);

  const typed = query.trim();
  useEffect(() => {
    request.current?.abort();
    setError(null);
    setMoreFailed(false);
    setFilms([]);
    setStatus('loading');
    // The crate opens at once; a search waits for a pause in typing.
    const timer = setTimeout(() => void load(typed, shelf, 1), typed ? SEARCH_DELAY : 0);
    return () => clearTimeout(timer);
  }, [typed, shelf, load]);

  // Leaving the screen for good: no answer should land on it afterwards.
  useEffect(() => () => request.current?.abort(), []);

  function retry() {
    setError(null);
    setStatus('loading');
    void load(typed, shelf, 1);
  }

  function nextPage() {
    if (status !== 'done' || more || page >= totalPages) return;
    setMoreFailed(false);
    setMore(true);
    void load(typed, shelf, page + 1);
  }

  function changeList(list: DiscoverList) {
    // Trends cannot be narrowed: TMDB gives them as they are.
    setShelf((s) => (list === 'tendances' ? START : { ...s, list }));
  }

  function narrow(patch: Partial<Shelf>) {
    setShelf((s) => ({ ...s, list: s.list === 'tendances' ? 'populaires' : s.list, ...patch }));
  }

  async function add(film: FilmSummary) {
    setMine((m) => new Set(m).add(film.tmdbId));
    setAddError(null);
    try {
      await addToMyList(film.tmdbId);
    } catch (e) {
      setMine((m) => {
        const next = new Set(m);
        next.delete(film.tmdbId);
        return next;
      });
      setAddError(messageOf(e));
    }
  }

  const caption =
    status === 'loading'
      ? 'Je fouille les bacs…'
      : status === 'done'
        ? films.length === 0
          ? 'Aucun film trouvé.'
          : typed
            ? `${films.length}${page < totalPages ? '+' : ''} trouvé${films.length > 1 ? 's' : ''}`
            : shelfCaption(shelf)
        : null;

  const shelves = typed ? null : (
    <View style={styles.shelves}>
      <Sorter label="Quel bac" options={LISTS} value={shelf.list} onChange={changeList} />
      <Sorter
        label="Genre"
        options={GENRE_KEYS}
        value={shelf.genre === null ? ALL : String(shelf.genre)}
        onChange={(key) => narrow({ genre: key === ALL ? null : Number(key) })}
      />
      <Sorter
        label="Époque"
        options={DECADE_KEYS}
        value={shelf.decade ?? ALL}
        onChange={(key) => narrow({ decade: key === ALL ? null : (key as DecadeKey) })}
      />
    </View>
  );

  return (
    <TabScreen
      title="Trouver des films"
      subtitle="Ajoute-les à ton étagère pour pouvoir les piocher."
    >
      <View style={styles.searchWrap}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="cherche un titre…"
          placeholderTextColor="rgba(29,27,46,0.55)"
          accessibilityLabel="Rechercher un film"
          returnKeyType="search"
          autoCorrect={false}
          style={styles.search}
        />
      </View>
      {error || addError ? (
        <View style={styles.note}>
          <Note tone="error">{error ?? addError}</Note>
          {error ? <Key label="Réessayer" tone="dark" onPress={retry} /> : null}
        </View>
      ) : null}
      <FlatList
        testID="results"
        data={films}
        keyExtractor={(f) => String(f.tmdbId)}
        numColumns={3}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.crate}
        columnWrapperStyle={styles.row}
        onEndReached={nextPage}
        onEndReachedThreshold={0.6}
        ListHeaderComponent={
          <>
            {shelves}
            {caption ? <Text style={styles.caption}>{caption}</Text> : null}
          </>
        }
        ListFooterComponent={
          more ? (
            <Text style={styles.hint}>Je sors le bac suivant…</Text>
          ) : moreFailed ? (
            <View style={styles.footer}>
              <Text style={styles.hint}>Le bac suivant n’est pas venu.</Text>
              <Key label="Réessayer" tone="dark" onPress={nextPage} />
            </View>
          ) : undefined
        }
        renderItem={({ item, index }) => {
          const added = mine.has(item.tmdbId);
          return (
            <View
              style={[styles.item, { transform: [{ rotate: `${((index % 3) - 1) * 0.8}deg` }] }]}
            >
              <Jaquette film={item} onPress={() => router.push(`/film/${item.tmdbId}`)} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  added ? `${item.title} est sur ton étagère` : `Ajouter ${item.title}`
                }
                accessibilityState={{ disabled: added }}
                disabled={added}
                onPress={() => void add(item)}
                style={[styles.add, added && styles.added]}
              >
                <Text style={[styles.addText, added && styles.addedText]}>
                  {added ? '✓ ajouté' : '+ ajouter'}
                </Text>
              </Pressable>
            </View>
          );
        }}
      />
    </TabScreen>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  searchWrap: { paddingHorizontal: 16, paddingBottom: 8 },
  search: {
    minHeight: theme.touche.zoneMin,
    backgroundColor: c.scotch,
    color: c.feutre,
    fontFamily: theme.fonts.main,
    fontSize: 22,
    paddingHorizontal: 16,
    paddingVertical: 8,
    transform: [{ rotate: '-1deg' }],
  },
  note: { paddingHorizontal: 16, gap: 8, paddingBottom: 8 },
  footer: { gap: 8, paddingTop: 8 },
  shelves: { gap: 2, paddingBottom: 4, marginHorizontal: -12, paddingLeft: 12 },
  caption: {
    paddingHorizontal: 4,
    fontFamily: theme.fonts.main,
    fontSize: 21,
    color: c.etiquette,
  },
  crate: { paddingHorizontal: 12, paddingBottom: 24, gap: 16 },
  row: { gap: 10 },
  item: { flex: 1 / 3, gap: 8 },
  add: {
    minHeight: theme.touche.zoneMin,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.moutarde,
    borderBottomWidth: 3,
    borderBottomColor: c.moutardeOmbre,
  },
  added: { backgroundColor: '#2F4A48', borderBottomColor: '#1C2C2B' },
  addText: { fontFamily: theme.fonts.main, fontSize: 18, color: c.feutre },
  addedText: { color: '#CFE0D6' },
  hint: {
    textAlign: 'center',
    paddingHorizontal: 4,
    fontFamily: theme.fonts.main,
    fontSize: 20,
    lineHeight: 24,
    color: c.poussiere,
  },
});
