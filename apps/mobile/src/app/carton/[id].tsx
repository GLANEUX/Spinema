import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type TextInstance,
} from 'react-native';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { MIN_POOL_SIZE, theme, type ListedFilm } from '@spinema/shared';
import { BottomBar } from '../../components/BottomBar';
import { shaded } from '../../components/Carton';
import { FilmShelf } from '../../components/FilmShelf';
import { Icon } from '../../components/Icon';
import { Key } from '../../components/Key';
import { ListBar } from '../../components/ListBar';
import { Note } from '../../components/Memo';
import { NameField } from '../../components/NameField';
import { SEEN_TAG } from '../../components/ShopPoster';
import { SortRemote } from '../../components/SortRemote';
import { BackKey, TITLE_SCALE } from '../../components/TabScreen';
import type { IconName } from '../../components/icons';
import {
  deleteCollection,
  getCategories,
  getCollection,
  getMyList,
  messageOf,
  renameCollection,
} from '../../lib/films';
import { longestWord } from '../../lib/fit';
import { filmCount } from '../../lib/format';
import { drawFrom } from '../../lib/settings';
import { sortFilms, tagOf } from '../../lib/sort';
import { useFocusLoad } from '../../lib/useFocusLoad';
import { useLargeText } from '../../lib/useLargeText';
import { useListSettings } from '../../lib/useListSettings';
import { useReadFirst } from '../../lib/useReadFirst';
import { Text } from '../../components/Text';

interface Opened {
  name: string;
  films: ListedFilm[];
  /** A box of mine (add, rename, throw away) rather than an automatic one. */
  mine: boolean;
}

/** Load a box: one of mine by id, or an automatic category (`id` = 'auto', `key` = its key). */
async function open(id: string, key: string | undefined, signal?: AbortSignal): Promise<Opened> {
  if (id !== 'auto') {
    const { collection, films } = await getCollection(id, signal);
    return { name: collection.name, films, mine: true };
  }
  const [categories, list] = await Promise.all([getCategories(signal), getMyList(signal)]);
  const category = categories.find((c) => c.key === key);
  const byId = new Map(list.map((f) => [f.tmdbId, f]));
  return {
    name: category?.label ?? 'Carton vide',
    films: (category?.tmdbIds ?? []).flatMap((i) => byId.get(i) ?? []),
    mine: false,
  };
}

const close = () => (router.canGoBack() ? router.back() : router.replace('/categories'));
const openFilm = (tmdbId: number) => router.push(`/film/${tmdbId}`);

/** An open box, seen from above: its films inside, its keys at the bottom. */
export default function OpenBox() {
  const { id, key } = useLocalSearchParams<{ id: string; key?: string }>();
  const fetcher = useCallback((signal?: AbortSignal) => open(id, key, signal), [id, key]);
  const { data: box, setData, error: loadError, refreshing, refresh } = useFocusLoad(fetcher);
  const title = useReadFirst<TextInstance>(box ? id : null);
  const { settings, change } = useListSettings('cartons');
  const [remote, setRemote] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const focused = useIsFocused();
  const large = useLargeText();

  const { view, sort } = settings;
  const films = useMemo(() => sortFilms(box?.films ?? [], sort), [box, sort]);
  const tag = useCallback(
    (film: ListedFilm) => {
      const sorted = tagOf(film, sort);
      // In my boxes, the films I saw stay: their corner says so.
      if (!film.seen) return sorted;
      return sorted ? { ...sorted, spoken: `${sorted.spoken}, ${SEEN_TAG.spoken}` } : SEEN_TAG;
    },
    [sort],
  );
  const seen = films.filter((f) => f.seen).length;
  const drawable = films.length - seen >= MIN_POOL_SIZE;

  async function rename() {
    const trimmed = name?.trim();
    if (!trimmed) {
      setError('Donne un nom au carton.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const renamed = await renameCollection(id, trimmed);
      setData((b) => b && { ...b, name: renamed.name });
      setName(null);
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  }

  function throwAway() {
    if (!box) return;
    Alert.alert(
      `Jeter « ${box.name} » ?`,
      'Le carton disparaît, pas ses films : ils restent dans ta liste et dans tes autres cartons.',
      [
        { text: 'Garder', style: 'cancel' },
        {
          text: 'Jeter',
          style: 'destructive',
          onPress: () => {
            deleteCollection(id)
              .then(close)
              .catch((e: unknown) => setError(messageOf(e)));
          },
        },
      ],
    );
  }

  async function draw() {
    await drawFrom(key ? { kind: 'auto', key } : { kind: 'carton', id });
    // Back to the tabs already open, rather than a second set of them.
    router.dismissTo('/');
  }

  const add = () => router.push({ pathname: '/carton/ajouter', params: { id } });

  const keys =
    !box || (!box.mine && films.length === 0) ? null : (
      <>
        {films.length > 0 ? (
          <>
            <Key
              label="Piocher dans ce carton"
              icon="piocher"
              disabled={!drawable}
              onPress={() => void draw()}
            />
            {drawable ? null : (
              <Text style={styles.why}>Il faut au moins {MIN_POOL_SIZE} films pas encore vus.</Text>
            )}
          </>
        ) : (
          <Key label="Ajouter des films" icon="plus" onPress={add} />
        )}
        {box.mine ? (
          <View style={[styles.tools, large && styles.stacked]}>
            {films.length > 0 ? (
              <Tool label="Ajouter" icon="plus" wide={large} onPress={add} />
            ) : null}
            <Tool
              label="Renommer"
              icon="renommer"
              wide={large}
              onPress={() => {
                setError(null);
                setName(box.name);
              }}
            />
            <Tool label="Jeter" icon="jeter" wide={large} onPress={throwAway} />
          </View>
        ) : null}
      </>
    );

  return (
    <SafeAreaView style={styles.wall} edges={['top', 'left', 'right']}>
      <View style={styles.head}>
        <BackKey label="Catégories" onPress={close} />
      </View>
      <Flaps />
      <View style={styles.inside}>
        <View style={styles.edge} />
        <FilmShelf
          bare
          films={films}
          lying={view === 'tranches'}
          tagOf={tag}
          moving={focused && !remote}
          onOpen={openFilm}
          refreshing={refreshing}
          onRefresh={() => void refresh()}
          header={
            <View style={styles.header}>
              {box ? (
                name === null ? (
                  <Text
                    ref={title}
                    style={styles.title}
                    accessibilityRole="header"
                    maxFontSizeMultiplier={TITLE_SCALE}
                  >
                    {box.name}
                  </Text>
                ) : (
                  <>
                    <NameField
                      autoFocus
                      value={name}
                      onChange={setName}
                      onSubmit={() => void rename()}
                    />
                    <View style={[styles.tools, large && styles.stacked]}>
                      <View style={large ? null : styles.half}>
                        <Key label="Enregistrer" busy={busy} onPress={() => void rename()} />
                      </View>
                      <View style={large ? null : styles.half}>
                        <Key
                          label="Annuler"
                          tone="dark"
                          disabled={busy}
                          onPress={() => {
                            setError(null);
                            setName(null);
                          }}
                        />
                      </View>
                    </View>
                  </>
                )
              ) : loadError ? null : (
                <Text style={styles.text}>J’ouvre le carton…</Text>
              )}
              {(error ?? loadError) ? (
                <Note tone="error" on="carton">
                  {error ?? loadError}
                </Note>
              ) : null}
              {loadError ? (
                <Key
                  label="Réessayer"
                  tone="dark"
                  busy={refreshing}
                  onPress={() => void refresh()}
                />
              ) : null}
              {films.length > 0 ? (
                <ListBar
                  paper
                  count={
                    filmCount(films.length) +
                    (seen ? `, dont ${seen} vu${seen > 1 ? 's' : ''}` : '')
                  }
                  settings={settings}
                  onChange={change}
                  onSort={() => setRemote(true)}
                />
              ) : box ? (
                <Text style={styles.text}>
                  {box.mine
                    ? 'Ce carton est vide pour l’instant.'
                    : 'Plus aucun film à voir dans ce carton.'}
                </Text>
              ) : null}
            </View>
          }
          footer={large && keys ? <View style={styles.header}>{keys}</View> : undefined}
        />
        {/* Large text leaves too little room above: the keys then come after the films. */}
        {keys && !large && name === null ? <BottomBar paper>{keys}</BottomBar> : null}
      </View>
      <SortRemote
        visible={remote}
        sort={sort}
        onChange={(next) => change({ sort: next })}
        onClose={() => setRemote(false)}
      />
    </SafeAreaView>
  );
}

/** The two flaps of the box, folded back. */
function Flaps() {
  return (
    <Svg
      width="100%"
      height={34}
      viewBox="0 0 100 34"
      preserveAspectRatio="none"
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <LinearGradient id="rabat" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#A8946A" />
          <Stop offset="1" stopColor="#DCCB9F" />
        </LinearGradient>
      </Defs>
      <Path d="M0 0H43L50 34H0zM57 0H100V34H50z" fill="url(#rabat)" />
    </Svg>
  );
}

function Tool({
  label,
  icon,
  wide,
  onPress,
}: {
  label: string;
  icon: IconName;
  /** Large text: one key a line, its words beside its icon. */
  wide: boolean;
  onPress: () => void;
}) {
  const { fontScale } = useWindowDimensions();
  // The longest of the three takes some room from the others.
  const minWidth = Math.ceil(longestWord(label, 15) * fontScale) + 10;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tool,
        wide ? styles.toolWide : [styles.half, { minWidth }],
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} size={24} color={theme.colors.feutre} />
      <Text style={styles.toolText}>{label}</Text>
    </Pressable>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  wall: { flex: 1, backgroundColor: c.mur },
  head: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 },
  inside: { flex: 1, ...shaded(5, 0.18) },
  /** The edge of the cardboard catches the light. */
  edge: {
    height: 4,
    backgroundColor: '#FFFAF0',
    boxShadow: '0 2px 3px rgba(80, 50, 10, 0.35)',
  },
  header: { gap: 12, paddingTop: 12 },
  title: { fontFamily: theme.fonts.imprime, fontSize: 31, lineHeight: 35, color: c.feutre },
  text: { fontFamily: theme.fonts.texte, fontSize: 17, lineHeight: 24, color: c.feutre },
  why: {
    fontFamily: theme.fonts.texte,
    fontSize: 15,
    textAlign: 'center',
    color: c.feutre,
  },
  tools: { flexDirection: 'row', gap: 10 },
  stacked: { flexDirection: 'column' },
  half: { flex: 1 },
  tool: {
    minHeight: 66,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 2,
    paddingVertical: 6,
    borderWidth: 3,
    borderColor: c.feutre,
    borderRadius: 8,
  },
  toolWide: { flexDirection: 'row', gap: 10 },
  pressed: { backgroundColor: 'rgba(80, 50, 10, 0.18)' },
  toolText: { fontFamily: theme.fonts.texteFort, fontSize: 15, color: c.feutre },
});
