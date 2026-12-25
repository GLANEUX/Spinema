import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { theme, type ForYouGroup } from '@spinema/shared';
import { Empty } from '../../../components/Empty';
import { GAP, SIDE, inRows, usePosterGrid } from '../../../components/FilmShelf';
import { forYouText } from '../../../components/ForYouHint';
import { Key } from '../../../components/Key';
import { Note } from '../../../components/Memo';
import { ShopPoster } from '../../../components/ShopPoster';
import { TabScreen } from '../../../components/TabScreen';
import { Ticket } from '../../../components/Ticket';
import { getForYou } from '../../../lib/films';
import { SHELF_NAMES } from '../../../lib/shelves';
import { useFocusLoad } from '../../../lib/useFocusLoad';
import { useMyFilms } from '../../../lib/useMyFilms';
import { useReduceMotion } from '../../../lib/useReduceMotion';
import { Text } from '../../../components/Text';

const openFilm = (tmdbId: number) => router.push(`/film/${tmdbId}`);
const back = () => router.dismissTo('/rechercher');

const BECAUSE: Record<ForYouGroup['because'], string> = {
  aime: 'Parce que tu as aimé',
  'a-voir': 'Parce que tu veux voir',
};

/** « Pour toi », open: films to discover, and why each is there. */
export default function ForYouShelf() {
  const { data, error, refreshing, refresh } = useFocusLoad(getForYou);
  const mine = useMyFilms();
  const focused = useIsFocused();
  const still = useReduceMotion();
  const { perRow, poster } = usePosterGrid();

  return (
    <TabScreen
      help="rechercher"
      sign
      title={SHELF_NAMES['pour-toi']}
      back={{ label: 'Rechercher', onPress: back }}
    >
      <View style={styles.fill}>
        <FlatList
          key={perRow}
          testID="reasons"
          data={data?.groups ?? []}
          extraData={mine.placeOf}
          keyExtractor={(group) => String(group.film.tmdbId)}
          initialNumToRender={3}
          contentContainerStyle={styles.page}
          ListHeaderComponent={
            error ? (
              <View style={styles.header}>
                <Note tone="error" on="wall">
                  {error}
                </Note>
                <Key
                  label="Réessayer"
                  tone="dark"
                  busy={refreshing}
                  onPress={() => void refresh()}
                />
              </View>
            ) : !data ? (
              <Text style={[styles.reason, styles.header]}>Je cherche ce qui te plairait…</Text>
            ) : data.groups.length === 0 ? (
              <View style={styles.header}>
                <Empty mood="pointe" title="Rien pour l’instant" text={forYouText(data.missing)}>
                  <Key label="Revenir aux rayons" onPress={back} />
                </Empty>
              </View>
            ) : undefined
          }
          renderItem={({ item: { because, film, films } }) => (
            <View style={styles.group}>
              <Text style={styles.reason} accessibilityRole="header">
                {BECAUSE[because]} <Text style={styles.film}>{film.title}</Text>
              </Text>
              {inRows(films, perRow).map((row) => (
                <View key={row[0]?.tmdbId} style={styles.row}>
                  {row.map((one) => (
                    <ShopPoster
                      key={one.tmdbId}
                      film={one}
                      width={poster}
                      place={mine.placeOf(one.tmdbId)}
                      moving={focused}
                      still={still}
                      onOpen={openFilm}
                      onToggle={mine.toggle}
                    />
                  ))}
                </View>
              ))}
            </View>
          )}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void refresh()}
              colors={[theme.colors.moutarde]}
              progressBackgroundColor={theme.colors.plastique}
            />
          }
        />
        {mine.error ? (
          <View style={styles.ticket}>
            <Ticket message={{ ...mine.error, icon: 'alerte' }} onGone={mine.dropError} />
          </View>
        ) : null}
      </View>
    </TabScreen>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { gap: 24, paddingTop: 6, paddingBottom: 36 },
  header: { gap: 12, paddingHorizontal: SIDE },
  group: { gap: 11 },
  reason: {
    paddingHorizontal: SIDE,
    fontFamily: theme.fonts.texte,
    fontSize: 17,
    lineHeight: 22,
    color: c.etiquette,
  },
  film: { fontFamily: theme.fonts.texteFort },
  row: { flexDirection: 'row', gap: GAP, paddingHorizontal: SIDE, paddingBottom: 4 },
  ticket: { position: 'absolute', left: 14, right: 14, bottom: 18 },
});
