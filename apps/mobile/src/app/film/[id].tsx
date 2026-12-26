import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type TextInstance,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme, tmdbImage, type Film, type FilmSummary } from '@spinema/shared';
import { BoxSheet } from '../../components/BoxSheet';
import { CertPlate } from '../../components/CertBadge';
import { Icon } from '../../components/Icon';
import { Key } from '../../components/Key';
import { Note } from '../../components/Memo';
import { Opinion } from '../../components/Opinion';
import { PosterArt } from '../../components/Poster';
import { ShelfRow } from '../../components/ShelfRow';
import { Ticket } from '../../components/Ticket';
import { WatchList } from '../../components/WatchList';
import type { IconName } from '../../components/icons';
import { knownFilm } from '../../lib/films';
import { longestWord } from '../../lib/fit';
import { formatDay, formatNote, formatRuntime, listOf, sinceDate } from '../../lib/format';
import { useFilmPage } from '../../lib/useFilmPage';
import { useMyFilms } from '../../lib/useMyFilms';
import { useReadFirst } from '../../lib/useReadFirst';
import { useReduceMotion } from '../../lib/useReduceMotion';
import { Text } from '../../components/Text';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
/** Over this one: closing it comes back here. */
const openFilm = (tmdbId: number) => router.push(`/film/${tmdbId}`);

/**
 * Film page: the back of the VHS box, coming up over the list. Its keys never close it: the cross,
 * the dark around it and the phone's back key do.
 */
export default function FilmPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tmdbId = Number(id);
  const page = useFilmPage(tmdbId);
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const mine = useMyFilms();
  const [filing, setFiling] = useState(false);
  const boxesBefore = useRef<string[]>([]);
  const rise = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(rise, {
      toValue: 0,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [rise]);

  const { film, closeFilms } = page;
  // What the list already showed, while the rest is on its way.
  const cover: FilmSummary | undefined = film ?? knownFilm(tmdbId);
  const title = useReadFirst<TextInstance>(cover ? tmdbId : null);

  function openBoxes() {
    boxesBefore.current = film?.collectionIds ?? [];
    page.dropTicket();
    if (!page.boxes) void page.loadBoxes();
    setFiling(true);
  }
  function closeBoxes() {
    setFiling(false);
    page.tellBoxes(boxesBefore.current);
  }

  return (
    <View style={styles.page}>
      <Animated.View
        style={[
          styles.fill,
          !still && {
            transform: [
              { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [0, 220] }) },
            ],
          },
        ]}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            {
              paddingTop: insets.top + 20,
              // The last lines can always be read above the ticket.
              paddingBottom: page.ticket ? insets.bottom + (page.ticket.onOpinion ? 210 : 100) : 0,
            },
          ]}
        >
          {/* The dark around the box. */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={close}
            accessible={false}
            importantForAccessibility="no"
          />
          <View style={[styles.case, closeFilms.length > 0 ? styles.closed : styles.grow]}>
            <View style={styles.paper}>
              <View style={styles.stripes}>
                {[c.rouge, c.orange, c.moutarde, c.bleuVert].map((color) => (
                  <View key={color} style={[styles.fill, { backgroundColor: color }]} />
                ))}
              </View>
              <View style={[styles.printed, { paddingBottom: insets.bottom + 28 }]}>
                {cover ? (
                  // Already large: past this, long words would be cut in two.
                  <Text
                    ref={title}
                    style={styles.title}
                    accessibilityRole="header"
                    maxFontSizeMultiplier={1.25}
                  >
                    {cover.title}
                  </Text>
                ) : null}
                {film ? (
                  <Content film={film}>
                    <View style={styles.acts}>
                      <Act
                        label="À voir"
                        icon="avoir"
                        on={film.inMyList && !film.seen}
                        onPress={page.toggleList}
                      />
                      <Act label="Je l’ai vu" icon="vu" on={film.seen} onPress={page.toggleSeen} />
                      <Act
                        label="Dans un carton"
                        icon="carton"
                        on={film.collectionIds.length > 0}
                        opens
                        onPress={openBoxes}
                      />
                    </View>
                    {/* Asked on the ticket first; then it stays here, to be changed at any time. */}
                    {film.seen && !page.ticket?.onOpinion ? (
                      <Opinion liked={film.liked} onPick={page.rate} />
                    ) : null}
                    {page.actionError ? <Note tone="error">{page.actionError}</Note> : null}
                  </Content>
                ) : (
                  <>
                    {cover ? (
                      <View style={styles.poster} importantForAccessibility="no-hide-descendants">
                        <PosterArt film={cover} still />
                      </View>
                    ) : null}
                    {page.error ? (
                      <>
                        <Note tone="error">{page.error}</Note>
                        <Key label="Réessayer" tone="dark" onPress={page.retry} />
                      </>
                    ) : (
                      <Text style={styles.body}>Je cherche la cassette…</Text>
                    )}
                  </>
                )}
              </View>
            </View>
          </View>
          {closeFilms.length > 0 ? (
            <View style={[styles.closeFilms, { paddingBottom: insets.bottom + 18 }]}>
              <ShelfRow
                name="Dans le même esprit"
                films={closeFilms}
                mine={mine}
                // Three, and the edge of a fourth: there are more.
                width={Math.min(120, (width - 65) / 3.2)}
                moving={focused}
                onOpen={openFilm}
              />
            </View>
          ) : null}
        </ScrollView>
        {/* TalkBack goes through what overlaps from the left: a hair before the page, this key
            comes first instead of after the last film. */}
        <View
          style={[styles.first, { top: insets.top + 54 }]}
          pointerEvents="box-none"
          collapsable={false}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fermer la fiche"
            onPress={close}
            style={styles.close}
          >
            <Icon name="fermer" />
          </Pressable>
        </View>
      </Animated.View>
      {page.ticket ? (
        <View style={[styles.ticket, { bottom: insets.bottom + 18 }]}>
          <Ticket message={page.ticket} onGone={page.dropTicket} />
        </View>
      ) : mine.error ? (
        <View style={[styles.ticket, { bottom: insets.bottom + 18 }]}>
          <Ticket message={{ ...mine.error, icon: 'alerte' }} onGone={mine.dropError} />
        </View>
      ) : null}
      <BoxSheet
        visible={filing}
        boxes={page.boxes}
        inside={film?.collectionIds ?? []}
        error={page.boxError ?? page.actionError}
        onToggle={page.toggleBox}
        onCreate={page.createBox}
        onClose={closeBoxes}
      />
    </View>
  );
}

const TRAILER = 'Bande-annonce';
/** Everything printed on the back of the box; `children` are the keys, in the middle. */
function Content({ film, children }: { film: Film; children: ReactNode }) {
  const { fontScale } = useWindowDimensions();
  const origin = [
    film.countryNames.join(', '),
    film.releaseDate ? formatDay(film.releaseDate) : null,
  ].filter(Boolean);
  const genres = listOf(film.genres.map((g) => g.toLocaleLowerCase('fr')));
  const directors = listOf(film.directors.map((d) => d.name));
  const cast = film.cast.slice(0, 4).map((p) => p.name);
  return (
    <>
      <View style={styles.pictures}>
        {/* Its title, drawn when there is no poster, is already read above. */}
        <View style={styles.poster} importantForAccessibility="no-hide-descendants">
          <PosterArt film={film} still />
        </View>
        {film.backdropPath || film.trailerYoutubeKey ? (
          // With large text, under the poster rather than « annonce » cut in two.
          <View
            style={[
              styles.side,
              film.trailerYoutubeKey
                ? { minWidth: Math.ceil(longestWord(TRAILER, 16) * fontScale) + 50 }
                : null,
            ]}
          >
            {film.backdropPath ? (
              <View style={styles.backdrop}>
                <Image
                  source={{ uri: tmdbImage(film.backdropPath, 'w500') }}
                  style={StyleSheet.absoluteFill}
                  accessibilityIgnoresInvertColors
                />
              </View>
            ) : null}
            {film.trailerYoutubeKey ? (
              <Key
                label={TRAILER}
                icon="lecture"
                compact
                accessibilityHint="S’ouvre dans YouTube"
                onPress={() =>
                  void Linking.openURL(
                    `https://www.youtube.com/watch?v=${encodeURIComponent(film.trailerYoutubeKey ?? '')}`,
                  )
                }
              />
            ) : null}
          </View>
        ) : null}
      </View>

      <Text style={styles.synopsis}>{film.overview || 'Pas encore de résumé en français.'}</Text>

      <View style={styles.facts}>
        <CertPlate certification={film.certification} />
        {film.runtime ? (
          <Fact icon="duree" text={formatRuntime(film.runtime)} spoken="Durée" />
        ) : null}
        {film.voteAverage ? (
          <Fact icon="note" text={`${formatNote(film.voteAverage)} sur 10`} spoken="Note" />
        ) : null}
        {film.year ? <Fact icon="sortie" text={String(film.year)} spoken="Sorti en" /> : null}
      </View>

      {children}

      {film.watch ? (
        <View style={styles.section}>
          <Text style={styles.heading} accessibilityRole="header">
            Où le regarder
          </Text>
          <WatchList offers={film.watch} />
        </View>
      ) : null}

      {directors || cast.length > 0 || genres ? (
        <View style={[styles.section, styles.credits]}>
          {directors ? <Text style={styles.director}>Un film de {directors}</Text> : null}
          {cast.length > 0 ? <Text style={styles.cast}>avec {cast.join(', ')}</Text> : null}
          {genres ? (
            <Text style={styles.genres}>{genres.charAt(0).toUpperCase() + genres.slice(1)}</Text>
          ) : null}
        </View>
      ) : null}

      <View style={styles.small}>
        <View style={styles.smallWords}>
          {film.originalTitle !== film.title ? (
            <Text style={styles.smallText}>Titre original : {film.originalTitle}</Text>
          ) : null}
          {origin.length > 0 ? <Text style={styles.smallText}>{origin.join(', ')}</Text> : null}
          {film.addedAt && !film.seen ? (
            <Text style={styles.smallText}>Ajouté {sinceDate(film.addedAt)}</Text>
          ) : null}
          <Text style={styles.smallText}>Fiche : TMDB</Text>
        </View>
        <Barcode />
      </View>
    </>
  );
}

/** One of the three keys of the page. Down, it is coloured and ticked: never by colour alone. */
function Act({
  label,
  icon,
  on,
  opens = false,
  onPress,
}: {
  label: string;
  icon: IconName;
  on: boolean;
  /** Opens the sheet of boxes rather than switching on and off. */
  opens?: boolean;
  onPress: () => void;
}) {
  const { fontScale } = useWindowDimensions();
  // The longest of the three takes some room from the others.
  const minWidth = Math.ceil(longestWord(label, 14) * fontScale) + 12;
  return (
    <Pressable
      accessibilityRole={opens ? 'button' : 'togglebutton'}
      accessibilityState={opens ? undefined : { checked: on }}
      accessibilityLabel={opens && on ? `${label}, déjà rangé` : label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.act,
        { minWidth },
        on && styles.actOn,
        pressed && styles.actDown,
      ]}
    >
      <Icon name={icon} size={26} color={c.feutre} />
      <Text style={styles.actText}>{label}</Text>
      {on ? (
        <View style={styles.tick}>
          <Icon name="ok" size={16} color={c.etiquette} />
        </View>
      ) : null}
    </Pressable>
  );
}

function Fact({ icon, text, spoken }: { icon: IconName; text: string; spoken: string }) {
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${spoken} ${text}`}>
      <Icon name={icon} size={19} color={c.feutre} />
      <Text style={styles.factText}>{text}</Text>
    </View>
  );
}

/** Bars of the barcode: where each starts, and how wide it is. */
const BARS = [
  [0, 3],
  [6, 2],
  [11, 5],
  [19, 2],
  [24, 3],
  [31, 2],
  [36, 6],
  [45, 2],
  [50, 3],
  [57, 2],
  [62, 5],
  [70, 3],
  [77, 2],
  [82, 4],
  [90, 2],
  [95, 3],
] as const;
const Barcode = () => (
  <Svg width={98} height={44} importantForAccessibility="no-hide-descendants">
    <Path d={BARS.map(([x, w]) => `M${x} 0h${w}v44h-${w}z`).join('')} fill={theme.colors.feutre} />
  </Svg>
);

const c = theme.colors;
const SOFT = '#4A443C';
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.62)' },
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  /** Its lower edge shows, the wall being under it. */
  closed: { paddingBottom: 8 },
  scroll: { flexGrow: 1 },
  case: {
    marginHorizontal: 12,
    paddingTop: 8,
    paddingRight: 8,
    paddingLeft: 22,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    backgroundColor: '#14110F',
  },
  paper: { flexGrow: 1, backgroundColor: '#F1E8D4' },
  stripes: { height: 16 },
  // Over the edge of the box: it hides less of what scrolls under it.
  first: { position: 'absolute', left: -1, right: 6, alignItems: 'flex-end' },
  close: {
    width: theme.touche.zoneMin,
    height: theme.touche.zoneMin,
    borderRadius: theme.touche.zoneMin / 2,
    backgroundColor: '#14110F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  printed: { paddingHorizontal: 14, paddingTop: 16, gap: 14 },
  /** The wall of the video club, under the box. */
  closeFilms: { paddingTop: 22, backgroundColor: c.mur },
  title: {
    minHeight: 44,
    paddingRight: 32,
    fontFamily: theme.fonts.imprime,
    fontSize: 32,
    lineHeight: 35,
    color: c.feutre,
  },
  pictures: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  poster: {
    width: 106,
    height: 156,
    borderWidth: 3,
    borderColor: c.feutre,
    overflow: 'hidden',
    backgroundColor: '#3A2F28',
  },
  side: { flex: 1, gap: 10 },
  backdrop: {
    flex: 1,
    minHeight: 82,
    borderWidth: 3,
    borderColor: c.feutre,
    overflow: 'hidden',
    backgroundColor: '#3A2F28',
  },
  body: { fontFamily: theme.fonts.texte, fontSize: 17, lineHeight: 24, color: c.feutre },
  synopsis: { fontFamily: theme.fonts.texte, fontSize: 17, lineHeight: 24, color: c.feutre },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fact: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 9,
    borderWidth: 2,
    borderColor: c.feutre,
  },
  factText: { fontFamily: theme.fonts.texteFort, fontSize: 15, color: c.feutre },
  acts: { flexDirection: 'row', gap: 10 },
  act: {
    flex: 1,
    minHeight: 78,
    paddingHorizontal: 3,
    paddingVertical: 8,
    borderWidth: 3,
    borderColor: c.feutre,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  actOn: { backgroundColor: c.bleuVert },
  actDown: { transform: [{ translateY: 2 }] },
  actText: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 14,
    lineHeight: 17,
    textAlign: 'center',
    color: c.feutre,
  },
  tick: {
    position: 'absolute',
    top: -9,
    right: -7,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: c.feutre,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { borderTopWidth: 3, borderTopColor: c.feutre, paddingTop: 12, gap: 8 },
  heading: { fontFamily: theme.fonts.imprime, fontSize: 19, color: c.feutre },
  credits: { borderBottomWidth: 3, borderBottomColor: c.feutre, paddingBottom: 12, gap: 5 },
  director: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 17,
    textAlign: 'center',
    color: c.feutre,
  },
  cast: {
    fontFamily: theme.fonts.texte,
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
    color: c.feutre,
  },
  genres: { fontFamily: theme.fonts.texte, fontSize: 15, textAlign: 'center', color: SOFT },
  small: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  smallWords: { flex: 1, gap: 3 },
  smallText: { fontFamily: theme.fonts.texte, fontSize: 15, lineHeight: 21, color: c.feutre },
  ticket: { position: 'absolute', left: 14, right: 14 },
});
