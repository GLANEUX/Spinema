import { useCallback, useEffect, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme, tmdbImage, type Film } from '@spinema/shared';
import { CertBadge } from '../../components/CertBadge';
import { Key } from '../../components/Key';
import { Note } from '../../components/Memo';
import { TextLink } from '../../components/TextLink';
import { addToMyList, getFilm, messageOf, removeFromMyList } from '../../lib/films';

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

  useEffect(() => {
    const ctrl = new AbortController();
    setError(null);
    getFilm(tmdbId, ctrl.signal)
      .then(setFilm)
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setError(messageOf(e));
      });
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
            source={{ uri: tmdbImage(film.backdropPath, 'w780') }}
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
              void Linking.openURL(`https://www.youtube.com/watch?v=${film.trailerYoutubeKey}`)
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
    lineHeight: 30,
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
  actions: { gap: 10 },
});
