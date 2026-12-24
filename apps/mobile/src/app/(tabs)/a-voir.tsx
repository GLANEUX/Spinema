import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { theme, type ListedFilm } from '@spinema/shared';
import { Empty } from '../../components/Empty';
import { FilmShelf } from '../../components/FilmShelf';
import { Icon } from '../../components/Icon';
import { Key } from '../../components/Key';
import { Note } from '../../components/Memo';
import { SortRemote } from '../../components/SortRemote';
import { TabScreen } from '../../components/TabScreen';
import type { IconName } from '../../components/icons';
import { getMyList } from '../../lib/films';
import { filmCount } from '../../lib/format';
import {
  DEFAULT_LIST,
  loadListSettings,
  saveListSettings,
  type ListSettings,
} from '../../lib/settings';
import { sortFilms, SORTS, tagOf } from '../../lib/sort';
import { useFocusLoad } from '../../lib/useFocusLoad';

const openFilm = (tmdbId: number) => router.push(`/film/${tmdbId}`);

/** « À voir »: the films I want to watch, as posters or lying boxes, sorted with the remote. */
export default function ToSee() {
  const { data, error, refreshing, refresh } = useFocusLoad(getMyList);
  const focused = useIsFocused();
  const [settings, setSettings] = useState<ListSettings>(DEFAULT_LIST);
  const [remote, setRemote] = useState(false);
  useEffect(() => {
    void loadListSettings().then(setSettings);
  }, []);

  const { view, sort } = settings;
  // Those I saw are in « Moi ».
  const films = useMemo(() => sortFilms(data?.filter((f) => !f.seen) ?? [], sort), [data, sort]);
  const tag = useCallback((film: ListedFilm) => tagOf(film, sort), [sort]);

  function change(patch: Partial<ListSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    void saveListSettings(next);
  }

  return (
    <TabScreen
      title="Mes films à voir"
      subtitle={data === null && !error ? 'Je range tes films…' : undefined}
    >
      {films.length > 0 ? (
        <View style={styles.bar}>
          <Text style={styles.count}>{filmCount(films.length)}</Text>
          <View style={styles.views} accessibilityRole="radiogroup" accessibilityLabel="Affichage">
            <ViewKey
              label="Affiches"
              icon="affiches"
              on={view === 'affiches'}
              onPress={() => change({ view: 'affiches' })}
            />
            <ViewKey
              label="Tranches"
              icon="tranches"
              on={view === 'tranches'}
              onPress={() => change({ view: 'tranches' })}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              sort
                ? `Trier, trié par ${SORTS[sort.key].label}, ${SORTS[sort.key].orders[sort.reversed ? 1 : 0]}`
                : 'Trier'
            }
            accessibilityHint="Sort la télécommande"
            onPress={() => setRemote(true)}
            style={[styles.key, styles.sort]}
          >
            <Icon name="trier" size={20} />
            <Text style={styles.sortText}>{sort ? SORTS[sort.key].label : 'Trier'}</Text>
          </Pressable>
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

function ViewKey({
  label,
  icon,
  on,
  onPress,
}: {
  label: string;
  icon: IconName;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={[styles.key, styles.view, on && styles.keyOn]}
    >
      <Icon name={icon} size={24} color={on ? c.feutre : c.etiquette} />
    </Pressable>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  count: { flexGrow: 1, fontFamily: theme.fonts.texte, fontSize: 16, color: c.etiquette },
  views: { flexDirection: 'row', gap: 4 },
  key: {
    minHeight: theme.touche.zoneMin,
    borderRadius: 6,
    borderBottomWidth: 3,
    borderBottomColor: '#120F0D',
    backgroundColor: '#4A423D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  view: { width: theme.touche.zoneMin },
  keyOn: { backgroundColor: c.etiquette, borderBottomColor: '#9C8F72' },
  sort: { flexDirection: 'row', gap: 8, paddingLeft: 10, paddingRight: 14 },
  sortText: { fontFamily: theme.fonts.texteFort, fontSize: 15, color: c.etiquette },
});
