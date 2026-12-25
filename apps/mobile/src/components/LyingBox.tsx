import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { theme, type FilmSummary } from '@spinema/shared';
import type { Mark, Tag } from '../lib/sort';
import { GlideLine } from './Glide';
import { Icon } from './Icon';
import { labelColor, MiniPoster, spokenFilm } from './Poster';
import { Text } from './Text';

/** Boxes piled by hand are never quite straight. */
const LEFT = [4, 0, 8, 2];
const RIGHT = [0, 6, 2, 9];

/** A film lying on the pile: its spine, with a small picture and a title read to its end. */
export const LyingBox = memo(function LyingBox({
  film,
  tag,
  mark,
  moving = false,
  still = false,
  large = false,
  onOpen,
}: {
  film: FilmSummary;
  tag?: Tag | null;
  mark?: Mark | null;
  /** A title too long slides, or is cut short with the phone's animations turned off. */
  moving?: boolean;
  still?: boolean;
  /** Large text: what the pile is sorted by goes under the title, which needs the room. */
  large?: boolean;
  onOpen: (tmdbId: number) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spokenFilm(film, mark, tag)}
      accessibilityHint="Ouvre sa fiche"
      onPress={() => onOpen(film.tmdbId)}
      style={({ pressed }) => [
        styles.box,
        { marginLeft: LEFT[film.tmdbId % 4], marginRight: RIGHT[film.tmdbId % 4] },
        pressed && styles.pulled,
      ]}
    >
      <View style={[styles.label, { backgroundColor: labelColor(film.tmdbId) }]}>
        <MiniPoster film={film} />
        <View style={[styles.words, large && styles.stacked]}>
          {still ? (
            <Text style={[styles.title, styles.twoLines]} numberOfLines={2}>
              {film.title}
            </Text>
          ) : (
            <GlideLine style={styles.title} moving={moving}>
              {film.title}
            </GlideLine>
          )}
          {tag ? <Text style={styles.tag}>{tag.text}</Text> : null}
        </View>
        {mark ? <Icon name={mark.icon} size={22} color={theme.colors.feutre} /> : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  box: {
    minHeight: 62,
    paddingVertical: 4,
    paddingLeft: 6,
    paddingRight: 12,
    borderRadius: 3,
    backgroundColor: '#14110F',
  },
  pulled: { transform: [{ translateX: 8 }] },
  label: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 2,
    paddingLeft: 3,
    paddingRight: 12,
  },
  words: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 4, paddingVertical: 4 },
  title: {
    fontFamily: theme.fonts.imprime,
    fontSize: 19,
    lineHeight: 24,
    color: theme.colors.feutre,
  },
  twoLines: { flex: 1, fontSize: 17, lineHeight: 20 },
  tag: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    backgroundColor: theme.colors.papier,
    fontFamily: theme.fonts.texteFort,
    fontSize: 14,
    color: theme.colors.feutre,
  },
});
