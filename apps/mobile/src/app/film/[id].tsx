import { useCallback, useEffect, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme, tmdbImage, type CollectionSummary, type Film } from '@spinema/shared';
import { CartonForm } from '../../components/CartonForm';
import { CertBadge } from '../../components/CertBadge';
import { Key } from '../../components/Key';
import { Note } from '../../components/Memo';
import { TextLink } from '../../components/TextLink';
import {
  addToCollection,
  addToMyList,
  createCollection,
  getCollections,
  getFilm,
  markSeen,
  messageOf,
  removeFromCollection,
  removeFromMyList,
  unmarkSeen,
} from '../../lib/films';

const formatNote = (n: number) => n.toFixed(1).replace('.', ',');
const formatRuntime = (min: number) =>
  min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;

/** Film page: the back of the VHS box (mockup, « back »), over the tabs. */
export default function FilmPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tmdbId = Number(id);
  const [film, setFilm] = useState<Film | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [boxes, setBoxes] = useState<CollectionSummary[]>([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    setError(null);
    getFilm(tmdbId, ctrl.signal)
      .then(setFilm)
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setError(messageOf(e));
      });
    // The boxes only help to file the film: without them the page still works.
    getCollections(ctrl.signal)
      .then(setBoxes)
      .catch(() => {});
    return () => ctrl.abort();
  }, [tmdbId, attempt]);

  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), []);

  async function toggleList() {
    if (!film) return;
    setBusy(true);
    setActionError(null);
    try {
      if (film.inMyList) await removeFromMyList(film.tmdbId);
      else await addToMyList(film.tmdbId);
      setFilm({ ...film, inMyList: !film.inMyList });
    } catch (e) {
      setActionError(messageOf(e));
    }
    setBusy(false);
  }

  async function toggleSeen() {
    if (!film) return;
    setActionError(null);
    const seen = !film.seen;
    setFilm({ ...film, seen });
    try {
      if (seen) await markSeen(film.tmdbId);
      else await unmarkSeen(film.tmdbId);
    } catch (e) {
      setFilm({ ...film, seen: !seen });
      setActionError(messageOf(e));
    }
  }

  async function toggleBox(id: string) {
    if (!film) return;
    setActionError(null);
    const inside = film.collectionIds.includes(id);
    const before = film;
    setFilm({
      ...film,
      collectionIds: inside
        ? film.collectionIds.filter((c) => c !== id)
        : [...film.collectionIds, id],
    });
    try {
      if (inside) await removeFromCollection(id, film.tmdbId);
      else await addToCollection(id, film.tmdbId);
    } catch (e) {
      setFilm(before);
      setActionError(messageOf(e));
    }
  }

  async function createBox(name: string) {
    if (!film) return;
    const box = await createCollection(name);
    setBoxes((b) => [...b, box]);
    setCreating(false);
    await toggleBox(box.id);
  }

  return (
    <SafeAreaView style={styles.veil}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.back}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fermer"
            onPress={close}
            style={styles.close}
          >
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
          {film ? (
            <Content film={film} />
          ) : error ? (
            <View style={styles.state}>
              <Note tone="error">{error}</Note>
              <Key label="Réessayer" tone="dark" onPress={() => setAttempt((n) => n + 1)} />
            </View>
          ) : (
            <Text style={styles.loading}>Je cherche la cassette…</Text>
          )}
          {film ? (
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: film.seen }}
                accessibilityLabel={film.seen ? 'Vu, touche pour annuler' : 'Je l’ai vu'}
                onPress={() => void toggleSeen()}
                style={[styles.stamp, film.seen && styles.stampOn]}
              >
                <Text style={[styles.stampText, film.seen && styles.stampTextOn]}>
                  {film.seen ? 'Vu ✓' : 'Je l’ai vu'}
                </Text>
              </Pressable>
              <View style={styles.bins}>
                <Text style={styles.binsTitle}>Ranger dans un carton</Text>
                <View style={styles.tickets}>
                  {boxes.map((box, i) => {
                    const on = film.collectionIds.includes(box.id);
                    return (
                      <Pressable
                        key={box.id}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                        accessibilityLabel={box.name}
                        onPress={() => void toggleBox(box.id)}
                        style={[
                          styles.ticket,
                          on && styles.ticketOn,
                          { transform: [{ rotate: `${[-1.5, 1, -0.5][i % 3]}deg` }] },
                        ]}
                      >
                        <Text style={styles.ticketText}>{on ? `✓ ${box.name}` : box.name}</Text>
                      </Pressable>
                    );
                  })}
                  {creating ? null : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Nouveau carton"
                      onPress={() => setCreating(true)}
                      style={[styles.ticket, styles.ticketNew]}
                    >
                      <Text style={styles.ticketNewText}>+ nouveau</Text>
                    </Pressable>
                  )}
                </View>
                {creating ? (
                  <CartonForm
                    title="Nouveau carton"
                    submitLabel="Créer et ranger"
                    onSubmit={createBox}
                    onCancel={() => setCreating(false)}
                  />
                ) : null}
              </View>
              {actionError ? <Note tone="error">{actionError}</Note> : null}
              <Key
                label={film.inMyList ? 'Retirer de mon « À voir »' : 'Ajouter à mon « À voir »'}
                tone={film.inMyList ? 'dark' : 'big'}
                busy={busy}
                onPress={() => void toggleList()}
              />
            </View>
          ) : null}
        </View>
        <TextLink label="Remettre la cassette en rayon" light onPress={close} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Content({ film }: { film: Film }) {
  const director = film.directors.map((d) => d.name).join(' et ');
  const cast = film.cast
    .slice(0, 4)
    .map((p) => p.name)
    .join(' · ');
  const facts = [
    film.genres.join(' · '),
    film.year ? String(film.year) : null,
    film.voteAverage ? `note ${formatNote(film.voteAverage)}/10` : null,
  ].filter(Boolean);
  return (
    <>
      <View style={styles.titles}>
        <Text style={styles.title} accessibilityRole="header">
          {film.title}
        </Text>
        {film.originalTitle !== film.title ? (
          <Text style={styles.original}>{film.originalTitle}</Text>
        ) : null}
      </View>

      <View style={styles.frames}>
        {film.backdropPath ? (
          <Image
            source={{ uri: tmdbImage(film.backdropPath, 'w500') }}
            style={[styles.frame, styles.still]}
            accessibilityIgnoresInvertColors
          />
        ) : film.posterPath ? (
          <Image
            source={{ uri: tmdbImage(film.posterPath, 'w342') }}
            style={[styles.frame, styles.still]}
            resizeMode="cover"
          />
        ) : null}
        {film.trailerYoutubeKey ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voir la bande-annonce"
            accessibilityHint="S’ouvre dans YouTube"
            onPress={() =>
              void Linking.openURL(
                `https://www.youtube.com/watch?v=${encodeURIComponent(film.trailerYoutubeKey ?? '')}`,
              )
            }
            style={[styles.frame, styles.trailer]}
          >
            <Text style={styles.play}>▶</Text>
            <Text style={styles.trailerText}>bande-annonce</Text>
          </Pressable>
        ) : null}
      </View>

      <Text style={styles.synopsis}>{film.overview || 'Pas encore de résumé en français.'}</Text>

      {director || cast || facts.length > 0 ? (
        <View style={styles.billing}>
          {director ? <Text style={styles.billingText}>Un film de {director}</Text> : null}
          {cast ? <Text style={styles.billingBig}>avec {cast}</Text> : null}
          {facts.length > 0 ? <Text style={styles.billingText}>{facts.join(' · ')}</Text> : null}
        </View>
      ) : null}

      <View style={styles.specs}>
        <CertBadge certification={film.certification} />
        {film.runtime ? <Text style={styles.box}>{formatRuntime(film.runtime)}</Text> : null}
        {film.countries.length > 0 ? (
          <Text style={styles.box}>{film.countries.join(' · ')}</Text>
        ) : null}
        <Text style={styles.box}>VHS Secam</Text>
      </View>
    </>
  );
}

const c = theme.colors;
const PAPER = '#F1E8D4';
const LINE = '#C9BCA3';
const styles = StyleSheet.create({
  veil: { flex: 1, backgroundColor: c.mur },
  scroll: { padding: 14, paddingTop: 24, gap: 12, alignItems: 'center' },
  back: {
    alignSelf: 'stretch',
    backgroundColor: PAPER,
    borderRadius: 3,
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
  closeText: { fontFamily: theme.fonts.feutre, fontSize: 20, color: c.etiquette },
  state: { gap: 12, paddingTop: 24 },
  loading: {
    paddingVertical: 32,
    textAlign: 'center',
    fontFamily: theme.fonts.main,
    fontSize: 22,
    color: '#6B5E50',
  },
  titles: { paddingRight: 34, gap: 2 },
  title: {
    fontFamily: theme.fonts.imprime,
    fontSize: 30,
    lineHeight: 36,
    textTransform: 'uppercase',
    color: '#1A1612',
  },
  original: { fontFamily: theme.fonts.texte, fontStyle: 'italic', fontSize: 13, color: '#6B5E50' },
  frames: { flexDirection: 'row', gap: 6 },
  frame: { borderWidth: 2, borderColor: LINE },
  still: { flex: 2, aspectRatio: 16 / 9, backgroundColor: '#111111' },
  trailer: {
    flex: 1,
    aspectRatio: undefined,
    minHeight: theme.touche.zoneMin,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  play: { fontSize: 18, color: c.etiquette },
  trailerText: { fontFamily: theme.fonts.main, fontSize: 16, color: c.etiquette },
  synopsis: { fontFamily: theme.fonts.texte, fontSize: 15, lineHeight: 22, color: '#1A1612' },
  billing: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: LINE,
    paddingVertical: 8,
    gap: 3,
  },
  billingText: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 11,
    textTransform: 'uppercase',
    textAlign: 'center',
    color: '#3A3128',
  },
  billingBig: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 15,
    textTransform: 'uppercase',
    textAlign: 'center',
    color: '#3A3128',
  },
  specs: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  box: {
    borderWidth: 1.5,
    borderColor: '#1A1612',
    paddingHorizontal: 6,
    paddingVertical: 3,
    fontFamily: theme.fonts.texteFort,
    fontSize: 11,
    textTransform: 'uppercase',
    color: '#1A1612',
  },
  actions: { gap: 14 },
  stamp: {
    alignSelf: 'flex-start',
    minHeight: theme.touche.zoneMin,
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#B2362A',
    borderRadius: 4,
    paddingHorizontal: 14,
    transform: [{ rotate: '-2deg' }],
  },
  stampOn: { backgroundColor: '#B2362A' },
  stampText: {
    fontFamily: theme.fonts.imprime,
    fontSize: 19,
    textTransform: 'uppercase',
    color: '#B2362A',
  },
  stampTextOn: { color: PAPER },
  bins: { gap: 8 },
  binsTitle: { fontFamily: theme.fonts.main, fontSize: 20, color: '#4A443C' },
  tickets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ticket: {
    minHeight: theme.touche.zoneMin,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 3,
    backgroundColor: '#E7DCC2',
    borderBottomWidth: 2,
    borderBottomColor: '#B9AB8A',
  },
  ticketOn: { backgroundColor: c.carton, borderBottomColor: '#7A5C38' },
  ticketText: { fontFamily: theme.fonts.feutre, fontSize: 15, color: c.feutre },
  ticketNew: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#B9AB8A',
  },
  ticketNewText: { fontFamily: theme.fonts.main, fontSize: 18, color: '#4A443C' },
});
