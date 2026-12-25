import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { DISCOVER_LISTS, theme } from '@spinema/shared';
import { Empty } from '../../../components/Empty';
import { Key } from '../../../components/Key';
import { REMOTE_HINT, SmallKey } from '../../../components/ListBar';
import { PosterWall } from '../../../components/PosterWall';
import { ShelfRemote } from '../../../components/ShelfRemote';
import { TabScreen } from '../../../components/TabScreen';
import { Ticket } from '../../../components/Ticket';
import { Trouble } from '../../../components/Trouble';
import { discoverFilms, type Shelf } from '../../../lib/films';
import { SHELF_NAMES, filterLine } from '../../../lib/shelves';
import { useFilmPages } from '../../../lib/useFilmPages';
import { useMyFilms } from '../../../lib/useMyFilms';
import { Text } from '../../../components/Text';

/** Pause between two presses on the remote before looking: each one is a call to the API. */
const REMOTE_DELAY = 500;

const openFilm = (tmdbId: number) => router.push(`/film/${tmdbId}`);

/** One shelf of the video club, open: all its films, and the remote to narrow them. */
export default function OpenShelf() {
  const { rayon } = useLocalSearchParams<{ rayon: string }>();
  const [shelf, setShelf] = useState<Shelf>({
    list: DISCOVER_LISTS.find((list) => list === rayon) ?? 'tendances',
    genres: [],
    decade: null,
  });
  const [remote, setRemote] = useState(false);
  const mine = useMyFilms();
  const focused = useIsFocused();
  const find = useMemo(
    () => (page: number, signal: AbortSignal) => discoverFilms(shelf, page, signal),
    [shelf],
  );
  const pages = useFilmPages(find, remote ? REMOTE_DELAY : 0);
  const { status, films } = pages;
  const filters = filterLine(shelf);

  return (
    <TabScreen
      help="rechercher"
      sign
      title={SHELF_NAMES[shelf.list]}
      back={{ label: 'Rechercher', onPress: () => router.dismissTo('/rechercher') }}
    >
      <View style={styles.fill}>
        <PosterWall
          pages={pages}
          mine={mine}
          moving={focused && !remote}
          onOpen={openFilm}
          header={
            <>
              <View style={styles.bar}>
                <Text style={styles.filters}>
                  {filters ||
                    (shelf.list === 'tendances' ? 'On en parle cette semaine' : 'Sans filtre')}
                </Text>
                <SmallKey
                  label="Filtrer"
                  icon="filtrer"
                  accessibilityHint={REMOTE_HINT}
                  onPress={() => setRemote(true)}
                />
              </View>
              {status === 'failed' ? (
                <Trouble error={pages.error} onRetry={pages.again} />
              ) : status === 'loading' ? (
                <Text style={styles.filters} accessibilityLiveRegion="polite">
                  Je remplis le rayon…
                </Text>
              ) : films.length === 0 ? (
                <Empty
                  mood="cherche"
                  title="Rien dans ce rayon"
                  text="Enlève un filtre, et je regarde encore."
                >
                  <Key
                    label="Enlever les filtres"
                    onPress={() => setShelf({ ...shelf, genres: [], decade: null })}
                  />
                </Empty>
              ) : null}
            </>
          }
        />
        {mine.error ? (
          <View style={styles.ticket}>
            <Ticket message={{ ...mine.error, icon: 'alerte' }} onGone={mine.dropError} />
          </View>
        ) : null}
      </View>
      <ShelfRemote
        visible={remote}
        shelf={shelf}
        onChange={setShelf}
        onClose={() => setRemote(false)}
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  filters: {
    flexShrink: 1,
    fontFamily: theme.fonts.texte,
    fontSize: 17,
    lineHeight: 22,
    color: theme.colors.etiquette,
  },
  ticket: { position: 'absolute', left: 14, right: 14, bottom: 18 },
});
