import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import type { ListedFilm } from '@spinema/shared';
import { Empty } from '../../components/Empty';
import { FilmShelf } from '../../components/FilmShelf';
import { Key } from '../../components/Key';
import { ListBar } from '../../components/ListBar';
import { Note } from '../../components/Memo';
import { SortRemote } from '../../components/SortRemote';
import { TabScreen } from '../../components/TabScreen';
import { getMyList } from '../../lib/films';
import { filmCount } from '../../lib/format';
import { drawFrom } from '../../lib/settings';
import { sortFilms, tagOf } from '../../lib/sort';
import { useFocusLoad } from '../../lib/useFocusLoad';
import { useListSettings } from '../../lib/useListSettings';

const openFilm = (tmdbId: number) => router.push(`/film/${tmdbId}`);

/** « À voir »: the films I want to watch, as posters or lying boxes, sorted with the remote. */
export default function ToSee() {
  const { data, error, refreshing, refresh } = useFocusLoad(getMyList);
  const focused = useIsFocused();
  const { settings, change } = useListSettings('a-voir');
  const [remote, setRemote] = useState(false);

  const { view, sort } = settings;
  // Those I saw are in « Moi ».
  const films = useMemo(() => sortFilms(data?.filter((f) => !f.seen) ?? [], sort), [data, sort]);
  const tag = useCallback((film: ListedFilm) => tagOf(film, sort), [sort]);

  return (
    <TabScreen
      help="a-voir"
      title="Mes films à voir"
      subtitle={data === null && !error ? 'Je range tes films…' : undefined}
    >
      {films.length > 0 ? (
        <View style={styles.bar}>
          <ListBar
            count={filmCount(films.length)}
            settings={settings}
            onChange={change}
            onSort={() => setRemote(true)}
          />
        </View>
      ) : null}
      <FilmShelf
        films={films}
        lying={view === 'tranches'}
        tagOf={tag}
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
          ) : data !== null && films.length === 0 ? (
            <Empty
              mood="dort"
              title="Je dors, réveille-moi"
              text="Ajoute deux films qui te tentent, et je pourrai piocher dedans."
            >
              <Key
                label="Rechercher des films"
                icon="rechercher"
                onPress={() => router.navigate('/rechercher')}
              />
              <Key
                label="Piocher une surprise"
                tone="dark"
                onPress={() => void drawFrom({ kind: 'surprise' }).then(() => router.navigate('/'))}
              />
            </Empty>
          ) : undefined
        }
      />
      <SortRemote
        visible={remote}
        sort={sort}
        onChange={(next) => change({ sort: next })}
        onClose={() => setRemote(false)}
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({ bar: { paddingHorizontal: 16, paddingBottom: 12 } });
