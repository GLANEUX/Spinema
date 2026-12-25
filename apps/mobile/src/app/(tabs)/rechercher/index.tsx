import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { theme, type DiscoverList } from '@spinema/shared';
import { Empty } from '../../../components/Empty';
import { ForYouHint } from '../../../components/ForYouHint';
import { FoundFilm } from '../../../components/FoundFilm';
import { Key } from '../../../components/Key';
import { NextPage } from '../../../components/PosterWall';
import { SearchField } from '../../../components/SearchField';
import { ShelfRow } from '../../../components/ShelfRow';
import { TabScreen } from '../../../components/TabScreen';
import { Ticket } from '../../../components/Ticket';
import { Trouble } from '../../../components/Trouble';
import { discoverFilms, getForYou, searchFilms } from '../../../lib/films';
import { filmCount } from '../../../lib/format';
import { SHELF_NAMES, mixed } from '../../../lib/shelves';
import { useFilmPages, type FilmPages } from '../../../lib/useFilmPages';
import { useFocusLoad } from '../../../lib/useFocusLoad';
import { useMyFilms, type MyFilms } from '../../../lib/useMyFilms';
import { Text } from '../../../components/Text';

/** Pause in typing before searching. */
const SEARCH_DELAY = 400;

const openFilm = (tmdbId: number) => router.push(`/film/${tmdbId}`);

/** The first films of a shelf, as it is. */
const firstOf = (list: DiscoverList) => (page: number, signal: AbortSignal) =>
  discoverFilms({ list, genres: [], decade: null }, page, signal);
const TRENDS = firstOf('tendances');
const POPULAR = firstOf('populaires');
const BEST = firstOf('mieux-notes');

/**
 * « Rechercher »: a video club to stroll through, its shelves under their signs; with a title
 * typed, the films found. Everywhere, « + » puts a film in « À voir ».
 */
export default function Find() {
  const [query, setQuery] = useState('');
  const mine = useMyFilms();
  const typed = query.trim();

  // The phone's back key empties the field before it leaves the page.
  const typing = useRef(false);
  typing.current = query !== '';
  useFocusEffect(
    useCallback(() => {
      const key = BackHandler.addEventListener('hardwareBackPress', () => {
        const stay = typing.current;
        if (stay) setQuery('');
        return stay;
      });
      return () => key.remove();
    }, []),
  );

  return (
    <TabScreen help="rechercher" title={'On cherche quoi\u00a0?'}>
      <View style={styles.search}>
        <SearchField value={query} onChange={setQuery} />
      </View>
      <View style={styles.fill}>
        {/* Kept behind a search: one comes back to it as it was. */}
        <View style={typed ? styles.away : styles.fill}>
          <Club mine={mine} hidden={typed !== ''} />
        </View>
        {typed ? <Results typed={typed} mine={mine} onClear={() => setQuery('')} /> : null}
        {mine.error ? (
          <View style={styles.ticket}>
            <Ticket message={{ ...mine.error, icon: 'alerte' }} onGone={mine.dropError} />
          </View>
        ) : null}
      </View>
    </TabScreen>
  );
}

/** The shelves, « Pour toi » first. */
function Club({ mine, hidden }: { mine: MyFilms; hidden: boolean }) {
  const forYou = useFocusLoad(getForYou);
  const trends = useFilmPages(TRENDS);
  const popular = useFilmPages(POPULAR);
  const best = useFilmPages(BEST);
  const moving = useIsFocused() && !hidden;
  const shelves: [DiscoverList, FilmPages][] = [
    ['tendances', trends],
    ['populaires', popular],
    ['mieux-notes', best],
  ];
  const { data, refresh } = forYou;

  // Each « + » brings « Pour toi » nearer: it fills up as soon as it can.
  const waiting = (data?.missing ?? 0) > 0;
  useEffect(() => {
    if (waiting) void refresh();
  }, [mine.count]);

  function again() {
    for (const [, pages] of shelves) pages.again();
    void refresh();
  }
  if (shelves.every(([, pages]) => pages.status === 'failed'))
    return (
      <ScrollView contentContainerStyle={styles.alone}>
        <Trouble error={trends.error} onRetry={again} />
      </ScrollView>
    );

  const picks = data ? mixed(data.groups) : null;
  return (
    <ScrollView
      contentContainerStyle={styles.club}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={
        <RefreshControl
          refreshing={false}
          onRefresh={again}
          colors={[theme.colors.moutarde]}
          progressBackgroundColor={theme.colors.plastique}
        />
      }
    >
      <ShelfRow
        name={SHELF_NAMES['pour-toi']}
        films={picks}
        mine={mine}
        moving={moving}
        onOpen={openFilm}
        onAll={() => router.push('/rechercher/pour-toi')}
        onRetry={!data && forYou.error ? () => void refresh() : undefined}
      >
        {data && picks?.length === 0 ? <ForYouHint missing={data.missing} /> : undefined}
      </ShelfRow>
      {shelves.map(([list, pages]) => (
        <ShelfRow
          key={list}
          name={SHELF_NAMES[list]}
          films={pages.status === 'done' ? pages.films : null}
          mine={mine}
          moving={moving}
          onOpen={openFilm}
          onAll={() => router.push(`/rechercher/${list}`)}
          onRetry={pages.status === 'failed' ? pages.again : undefined}
        />
      ))}
    </ScrollView>
  );
}

/** The films found for a title. */
function Results({ typed, mine, onClear }: { typed: string; mine: MyFilms; onClear: () => void }) {
  const find = useMemo(
    () => (page: number, signal: AbortSignal) => searchFilms(typed, page, signal),
    [typed],
  );
  const pages = useFilmPages(find, SEARCH_DELAY);
  const { films, status, goesOn } = pages;

  return (
    <FlatList
      testID="results"
      data={films}
      extraData={mine.placeOf}
      keyExtractor={(film) => String(film.tmdbId)}
      initialNumToRender={8}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={styles.results}
      onEndReached={pages.next}
      onEndReachedThreshold={0.6}
      ListHeaderComponent={
        status === 'failed' ? (
          <Trouble error={pages.error} onRetry={pages.again} />
        ) : status === 'done' && films.length === 0 ? (
          <Empty
            mood="cherche"
            title={`Rien pour «\u00a0${typed}\u00a0»`}
            text="Vérifie l’orthographe, ou essaie le titre original du film."
          >
            <Key label="Revenir aux rayons" onPress={onClear} />
          </Empty>
        ) : (
          <Text style={styles.count} accessibilityLiveRegion="polite">
            {status === 'loading'
              ? 'Je cherche…'
              : `${goesOn ? 'Plus de ' : ''}${filmCount(films.length)} trouvé${films.length > 1 ? 's' : ''}`}
          </Text>
        )
      }
      ListFooterComponent={<NextPage pages={pages} />}
      renderItem={({ item }) => (
        <FoundFilm
          film={item}
          place={mine.placeOf(item.tmdbId)}
          onOpen={openFilm}
          onToggle={mine.toggle}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  /** There, and not to be seen nor read. */
  away: { display: 'none' },
  search: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12 },
  club: { gap: 21, paddingTop: 4, paddingBottom: 36 },
  alone: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16 },
  results: { paddingHorizontal: 16, paddingBottom: 36 },
  count: { fontFamily: theme.fonts.texte, fontSize: 17, color: theme.colors.etiquette },
  ticket: { position: 'absolute', left: 14, right: 14, bottom: 18 },
});
