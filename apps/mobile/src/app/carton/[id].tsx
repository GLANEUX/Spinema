import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme, type ShelfFilm } from '@spinema/shared';
import { CartonForm } from '../../components/CartonForm';
import { Icon } from '../../components/Icon';
import { Jaquette } from '../../components/Jaquette';
import { Key } from '../../components/Key';
import { Note } from '../../components/Memo';
import { TextLink } from '../../components/TextLink';
import {
  deleteCollection,
  getCategories,
  getCollection,
  getMyList,
  messageOf,
  renameCollection,
} from '../../lib/films';

interface Opened {
  name: string;
  films: ShelfFilm[];
  /** A box of mine (rename, throw away) rather than an automatic one. */
  mine: boolean;
}

/** Load a box: one of mine by id, or an automatic category (`id` = 'auto', `key` = its key). */
async function open(id: string, key: string | undefined, signal: AbortSignal): Promise<Opened> {
  if (id !== 'auto') {
    const { collection, films } = await getCollection(id, signal);
    return { name: collection.name, films, mine: true };
  }
  const [categories, list] = await Promise.all([getCategories(signal), getMyList(signal)]);
  const category = categories.find((c) => c.key === key);
  const byId = new Map(list.map((f) => [f.tmdbId, f]));
  return {
    name: category?.label ?? 'Carton vide',
    films: (category?.tmdbIds ?? []).flatMap((i) => {
      const film = byId.get(i);
      return film ? [film] : [];
    }),
    mine: false,
  };
}

/** A box opened (mockup « openBox »): its cassettes, and for my boxes, rename or throw away. */
export default function CartonPage() {
  const { id, key } = useLocalSearchParams<{ id: string; key?: string }>();
  const [box, setBox] = useState<Opened | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [renaming, setRenaming] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    setError(null);
    open(id, key, ctrl.signal)
      .then(setBox)
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setError(messageOf(e));
      });
    return () => ctrl.abort();
  }, [id, key, attempt]);

  const close = useCallback(
    () => (router.canGoBack() ? router.back() : router.replace('/categories')),
    [],
  );

  async function rename(name: string) {
    const renamed = await renameCollection(id, name);
    setBox((b) => b && { ...b, name: renamed.name });
    setRenaming(false);
  }

  function throwAway() {
    if (!box) return;
    Alert.alert(
      `Jeter « ${box.name} » ?`,
      'Le carton disparaît. Ses films restent dans ton « À voir » et tes autres cartons.',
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

  const seen = box?.films.filter((f) => f.seen).length ?? 0;
  const count = box?.films.length ?? 0;

  return (
    <SafeAreaView style={styles.veil}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.sheet}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fermer"
            onPress={close}
            style={styles.close}
          >
            <Icon name="fermer" />
          </Pressable>
          {box ? (
            <>
              <Text style={styles.title} accessibilityRole="header">
                {box.name}
              </Text>
              <Text style={styles.sub}>
                {count === 0
                  ? box.mine
                    ? 'Carton vide : range des films depuis leur fiche.'
                    : 'Plus aucun film ici.'
                  : `${count} cassette${count > 1 ? 's' : ''}${seen ? ` · dont ${seen} vue${seen > 1 ? 's' : ''}` : ''}`}
              </Text>
              <View style={styles.crate}>
                {box.films.map((film) => (
                  <View key={film.tmdbId} style={styles.item}>
                    <Jaquette
                      film={film}
                      seen={film.seen}
                      onPress={() => router.push(`/film/${film.tmdbId}`)}
                    />
                  </View>
                ))}
              </View>
              {error ? (
                <Note tone="error" on="carton">
                  {error}
                </Note>
              ) : null}
              {box.mine && !renaming ? (
                <View style={styles.tools}>
                  <TextLink label="Renommer" ink onPress={() => setRenaming(true)} />
                  <TextLink label="Jeter le carton" ink onPress={throwAway} />
                </View>
              ) : null}
            </>
          ) : error ? (
            <View style={styles.state}>
              <Note tone="error" on="carton">
                {error}
              </Note>
              <Key label="Réessayer" tone="dark" onPress={() => setAttempt((n) => n + 1)} />
            </View>
          ) : (
            <Text style={styles.loading}>J’ouvre le carton…</Text>
          )}
        </View>
        {renaming && box ? (
          <CartonForm
            title="Renommer le carton"
            submitLabel="Enregistrer"
            initial={box.name}
            onSubmit={rename}
            onCancel={() => setRenaming(false)}
          />
        ) : null}
        <TextLink label="Refermer le carton" light onPress={close} />
      </ScrollView>
    </SafeAreaView>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  veil: { flex: 1, backgroundColor: c.mur },
  scroll: { padding: 14, paddingTop: 24, gap: 16, alignItems: 'center' },
  sheet: {
    alignSelf: 'stretch',
    backgroundColor: c.carton,
    borderRadius: 6,
    padding: 16,
    gap: 12,
    elevation: 8,
  },
  close: {
    position: 'absolute',
    top: -14,
    right: -6,
    zIndex: 2,
    width: theme.touche.zoneMin,
    height: theme.touche.zoneMin,
    borderRadius: theme.touche.zoneMin / 2,
    backgroundColor: c.plastique,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  title: {
    fontFamily: theme.fonts.feutre,
    fontSize: 30,
    lineHeight: 34,
    color: c.feutre,
    paddingRight: 34,
  },
  sub: { fontFamily: theme.fonts.main, fontSize: 19, color: c.feutre, marginTop: -6 },
  crate: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  item: { width: '30%' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  state: { gap: 12, paddingTop: 24 },
  loading: {
    paddingVertical: 32,
    textAlign: 'center',
    fontFamily: theme.fonts.main,
    fontSize: 22,
    color: c.feutre,
  },
});
