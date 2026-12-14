import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { theme, type FilmSummary } from '@spinema/shared';
import { Jaquette } from '../../components/Jaquette';
import { Note } from '../../components/Memo';
import { TabScreen } from '../../components/TabScreen';
import { addToMyList, getMyList, messageOf, searchFilms } from '../../lib/films';

/** Pause in typing before searching. */
const SEARCH_DELAY = 400;

type Status = 'idle' | 'loading' | 'done' | 'error';

/** « Trouver » (mockup, discover): search TMDB through the API, add to my « À voir ». */
export default function Find() {
  const [query, setQuery] = useState('');
  const [films, setFilms] = useState<FilmSummary[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [mine, setMine] = useState<Set<number>>(new Set());
  const [more, setMore] = useState(false);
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

  const load = useCallback(async (q: string, p: number) => {
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    try {
      const found = await searchFilms(q, p, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setFilms((before) => (p === 1 ? found.results : [...before, ...found.results]));
      setPage(found.page);
      setTotalPages(found.totalPages);
      setStatus('done');
    } catch (e) {
      if (ctrl.signal.aborted) return;
      setError(messageOf(e));
      setStatus('error');
    } finally {
      if (!ctrl.signal.aborted) setMore(false);
    }
  }, []);

  useEffect(() => {
    const q = query.trim();
    request.current?.abort();
    setError(null);
    if (!q) {
      setFilms([]);
      setStatus('idle');
      return;
    }
    setStatus('loading');
    const timer = setTimeout(() => void load(q, 1), SEARCH_DELAY);
    return () => clearTimeout(timer);
  }, [query, load]);

  function nextPage() {
    if (status !== 'done' || more || page >= totalPages) return;
    setMore(true);
    void load(query.trim(), page + 1);
  }

  async function add(film: FilmSummary) {
    setMine((m) => new Set(m).add(film.tmdbId));
    try {
      await addToMyList(film.tmdbId);
    } catch (e) {
      setMine((m) => {
        const next = new Set(m);
        next.delete(film.tmdbId);
        return next;
      });
      setError(messageOf(e));
    }
  }

  const caption =
    status === 'loading'
      ? 'Je fouille les bacs…'
      : status === 'done'
        ? films.length === 0
          ? 'Aucun film trouvé.'
          : `${films.length}${page < totalPages ? '+' : ''} trouvé${films.length > 1 ? 's' : ''}`
        : null;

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
      {error ? (
        <View style={styles.note}>
          <Note tone="error">{error}</Note>
        </View>
      ) : null}
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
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
        ListEmptyComponent={
          status === 'idle' ? (
            <Text style={styles.hint}>
              Un titre, même approximatif, suffit. Les films sortent en français quand ils existent.
            </Text>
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
  note: { paddingHorizontal: 16 },
  caption: {
    paddingHorizontal: 16,
    paddingBottom: 6,
    fontFamily: theme.fonts.main,
    fontSize: 21,
    color: c.etiquette,
  },
  crate: { paddingHorizontal: 12, paddingBottom: 24, gap: 16 },
  row: { gap: 10 },
  item: { flex: 1 / 3, gap: 8 },
  add: {
    minHeight: 40,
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
    paddingHorizontal: 4,
    fontFamily: theme.fonts.main,
    fontSize: 20,
    lineHeight: 24,
    color: c.poussiere,
  },
});
