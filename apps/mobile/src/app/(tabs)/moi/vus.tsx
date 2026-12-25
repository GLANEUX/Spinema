import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import type { SeenFilm } from '@spinema/shared';
import { Empty } from '../../../components/Empty';
import { FilmShelf } from '../../../components/FilmShelf';
import { Key } from '../../../components/Key';
import { ListBar } from '../../../components/ListBar';
import { Note } from '../../../components/Memo';
import { Segment } from '../../../components/Segment';
import { SortRemote } from '../../../components/SortRemote';
import { TabScreen } from '../../../components/TabScreen';
import { getSeen } from '../../../lib/films';
import { filmCount } from '../../../lib/format';
import { markOf, SEEN_SORTS, sortFilms, tagOf } from '../../../lib/sort';
import { useFocusLoad } from '../../../lib/useFocusLoad';
import { useListSettings } from '../../../lib/useListSettings';

const openFilm = (tmdbId: number) => router.push(`/film/${tmdbId}`);
const WHICH = [
  { key: 'tous', label: 'Tous', icon: 'vu' },
  { key: 'aimes', label: 'Que j’ai aimés', icon: 'aime' },
] as const;

/** « Déjà vus »: the films I saw, with what I said of them, sorted with the remote. */
export default function Seen() {
  const { data, error, refreshing, refresh } = useFocusLoad(getSeen);
  const focused = useIsFocused();
  const { settings, change } = useListSettings('vus');
  const [remote, setRemote] = useState(false);
  const [which, setWhich] = useState<'tous' | 'aimes'>('tous');

  const { view, sort } = settings;
  const films = useMemo(
    () => sortFilms(data?.filter((f) => which === 'tous' || f.liked) ?? [], sort),
    [data, which, sort],
  );
  const tag = useCallback((film: SeenFilm) => tagOf(film, sort, undefined, SEEN_SORTS), [sort]);
  const some = data !== null && data.length > 0;

  return (
    <TabScreen
      help="moi"
      title="Déjà vus"
      subtitle={data === null && !error ? 'Je cherche tes films vus…' : undefined}
      back={{ label: 'Moi', onPress: () => router.dismissTo('/moi') }}
    >
      {some ? (
        <View style={styles.bar}>
          <Segment label="Quels films" options={WHICH} value={which} onChange={setWhich} />
          {films.length > 0 ? (
            <ListBar
              count={filmCount(films.length)}
              settings={settings}
              sorts={SEEN_SORTS}
              onChange={change}
              onSort={() => setRemote(true)}
            />
          ) : null}
        </View>
      ) : null}
      <FilmShelf
        films={films}
        lying={view === 'tranches'}
        bare
        tagOf={tag}
        markOf={markOf}
        moving={focused && !remote}
        onOpen={openFilm}
        refreshing={refreshing}
        onRefresh={() => void refresh()}
        header={
          error ? (
            <View style={{ gap: 12 }}>
              <Note tone="error" on="wall">
                {error}
              </Note>
              <Key label="Réessayer" tone="dark" busy={refreshing} onPress={() => void refresh()} />
            </View>
          ) : some && films.length === 0 ? (
            <Empty
              mood="cherche"
              title="Aucun pour l’instant"
              text="Ouvre un film déjà vu et touche « J’ai aimé ». Il apparaîtra ici, et je saurai mieux quoi te conseiller."
            />
          ) : data !== null && !some ? (
            <Empty
              mood="cherche"
              title="Rien vu pour l’instant"
              text="Sur la fiche d’un film, touche « Je l’ai vu ». Il viendra se ranger ici."
            >
              <Key
                label="Aller à mes films à voir"
                icon="avoir"
                onPress={() => router.navigate('/a-voir')}
              />
            </Empty>
          ) : undefined
        }
      />
      <SortRemote
        visible={remote}
        sort={sort}
        sorts={SEEN_SORTS}
        onChange={(next) => change({ sort: next })}
        onClose={() => setRemote(false)}
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({ bar: { paddingHorizontal: 16, paddingBottom: 12, gap: 12 } });
