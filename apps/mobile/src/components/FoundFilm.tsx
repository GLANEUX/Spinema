import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { theme, type FilmSummary } from '@spinema/shared';
import { useLargeText } from '../lib/useLargeText';
import type { Place } from '../lib/useMyFilms';
import { Icon } from './Icon';
import { MiniPoster, spokenFilm } from './Poster';
import { Text } from './Text';

/** One film of a search: same titles are told apart by their picture and year. */
export const FoundFilm = memo(function FoundFilm({
  film,
  place,
  onOpen,
  onToggle,
}: {
  film: FilmSummary;
  place: Place;
  onOpen: (tmdbId: number) => void;
  onToggle: (film: FilmSummary) => void;
}) {
  const large = useLargeText();
  const on = place === 'a-voir';
  const year = film.year ? String(film.year) : 'Date inconnue';
  return (
    <View style={[styles.row, large && styles.stacked]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${spokenFilm(film)}, ${year}${place === 'vu' ? ', déjà vu' : ''}`}
        accessibilityHint="Ouvre sa fiche"
        onPress={() => onOpen(film.tmdbId)}
        style={[styles.film, !large && styles.fill]}
      >
        <View style={styles.poster}>
          <MiniPoster film={film} width={60} />
        </View>
        <View style={styles.words}>
          <Text style={styles.title}>{film.title}</Text>
          <Text style={styles.year}>{year}</Text>
        </View>
      </Pressable>
      {place === 'vu' ? (
        <View style={[styles.key, styles.seen]} importantForAccessibility="no-hide-descendants">
          <Icon name="vu" size={20} />
          <Text style={[styles.keyText, styles.seenText]}>Vu</Text>
        </View>
      ) : (
        <Pressable
          accessibilityRole="togglebutton"
          accessibilityState={{ checked: on }}
          accessibilityLabel={`${film.title}, à voir`}
          onPress={() => onToggle(film)}
          style={({ pressed }) => [styles.key, on ? styles.on : styles.off, pressed && styles.down]}
        >
          <Icon name={on ? 'ok' : 'plus'} size={20} color={theme.colors.feutre} />
          <Text style={styles.keyText}>À voir</Text>
        </Pressable>
      )}
    </View>
  );
});

const c = theme.colors;
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 9,
    borderBottomWidth: 2,
    borderBottomColor: '#453931',
  },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  film: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  fill: { flex: 1 },
  poster: {
    borderWidth: 4,
    borderColor: '#171311',
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#3A2F28',
  },
  words: { flex: 1, gap: 4 },
  title: { fontFamily: theme.fonts.imprime, fontSize: 18, lineHeight: 21, color: c.etiquette },
  year: { fontFamily: theme.fonts.texte, fontSize: 16, color: '#C9BEB0' },
  key: {
    minWidth: 92,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderBottomWidth: 3,
  },
  off: { backgroundColor: c.moutarde, borderBottomColor: c.moutardeOmbre },
  on: { backgroundColor: c.etiquette, borderBottomColor: '#9C8F72' },
  seen: { borderBottomWidth: 0 },
  down: { transform: [{ translateY: 2 }] },
  keyText: { fontFamily: theme.fonts.texteFort, fontSize: 15, color: c.feutre },
  seenText: { color: c.etiquette },
});
