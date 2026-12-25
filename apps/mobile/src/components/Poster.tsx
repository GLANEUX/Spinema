import { memo, useState } from 'react';
import { Image, PixelRatio, Pressable, StyleSheet, View } from 'react-native';
import { theme, tmdbImage, type FilmSummary } from '@spinema/shared';
import type { Mark, Tag } from '../lib/sort';
import { certificationLabel } from './CertBadge';
import { GlideBlock } from './Glide';
import { Icon } from './Icon';
import { Text } from './Text';

/** Label colour of a film, always the same for the same film. */
export const labelColor = (tmdbId: number) =>
  theme.colors.etiquettes[tmdbId % theme.colors.etiquettes.length] as string;

type Pictured = Pick<FilmSummary, 'tmdbId' | 'title' | 'posterPath'>;

/** The small picture of a film, on a lying box or in a list of boxes: no title of its own. */
export function MiniPoster({
  film,
  width = 34,
}: {
  film: Omit<Pictured, 'title'>;
  width?: number;
}) {
  return (
    <View
      style={[styles.mini, { width, height: width * 1.47 }]}
      importantForAccessibility="no-hide-descendants"
    >
      {film.posterPath ? (
        <Image
          source={{ uri: tmdbImage(film.posterPath, width > 40 ? 'w185' : 'w92') }}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <Icon name="cassette" size={width * 0.65} color={theme.colors.etiquette} />
      )}
    </View>
  );
}

/** Lines of title a poster without a picture shows at once. */
const LINES = 5;
/** The label does not grow with the text: its title may, a little, or words would be cut. */
const MAX_SCALE = 1.2;

/**
 * The front of the box, filling its parent: the poster, or a paper label with the title when
 * there is none (or no network to fetch it).
 */
export function PosterArt({
  film,
  moving = false,
  still = false,
}: {
  film: Pictured;
  /** A title too long for the label slides… */
  moving?: boolean;
  /** …or is cut short, with the phone's animations turned off. */
  still?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  if (film.posterPath && !broken)
    return (
      <Image
        source={{ uri: tmdbImage(film.posterPath, 'w342') }}
        style={StyleSheet.absoluteFill}
        onError={() => setBroken(true)}
        accessibilityIgnoresInvertColors
      />
    );
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.label, { backgroundColor: labelColor(film.tmdbId) }]}
    >
      {/* The space above the title is kept: it never slides over the cassette. */}
      <Icon name="cassette" size={38} color={theme.colors.feutre} />
      {still ? (
        <Text style={styles.title} numberOfLines={LINES} maxFontSizeMultiplier={MAX_SCALE}>
          {film.title}
        </Text>
      ) : (
        <GlideBlock
          style={styles.title}
          moving={moving}
          maxHeight={LINES * TITLE_LINE * Math.min(PixelRatio.getFontScale(), MAX_SCALE)}
          maxFontSizeMultiplier={MAX_SCALE}
        >
          {film.title}
        </GlideBlock>
      )}
    </View>
  );
}

/** A film on the shelf, seen from the front, with what it is sorted by in its corner. */
export const Poster = memo(function Poster({
  film,
  width,
  tag,
  mark,
  moving,
  still,
  onOpen,
}: {
  film: FilmSummary;
  width: number;
  tag?: Tag | null;
  mark?: Mark | null;
  moving?: boolean;
  still?: boolean;
  onOpen: (tmdbId: number) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spokenFilm(film, mark, tag)}
      accessibilityHint="Ouvre sa fiche"
      onPress={() => onOpen(film.tmdbId)}
      style={({ pressed }) => [styles.case, { width, height: width * 1.5 }, pressed && styles.up]}
    >
      <PosterArt film={film} moving={moving} still={still} />
      {mark ? (
        // Side by side, they would not fit on the narrowest poster.
        <View style={[styles.mark, tag ? styles.under : styles.over]}>
          <Icon name={mark.icon} size={22} color={theme.colors.feutre} />
        </View>
      ) : null}
      {tag ? (
        <View style={styles.tag}>
          {tag.icon ? <Icon name={tag.icon} size={15} color={theme.colors.feutre} /> : null}
          <Text style={styles.tagText}>{tag.text}</Text>
        </View>
      ) : null}
    </Pressable>
  );
});

/** A film in a list, as TalkBack says it. */
export const spokenFilm = (film: FilmSummary, ...said: (Mark | Tag | null | undefined)[]) =>
  [film.title, ...said.map((s) => s?.spoken), certificationLabel(film.certification)]
    .filter(Boolean)
    .join(', ');

const TITLE_LINE = 16;
const styles = StyleSheet.create({
  mini: {
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: '#3A2F28',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { paddingLeft: 7, paddingRight: 5, paddingTop: 12, paddingBottom: 7 },
  title: {
    marginTop: 'auto',
    fontFamily: theme.fonts.imprime,
    fontSize: 14,
    lineHeight: TITLE_LINE,
    color: theme.colors.feutre,
  },
  case: {
    borderWidth: 4,
    borderColor: '#171311',
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#3A2F28',
  },
  up: { transform: [{ translateY: -5 }] },
  mark: {
    position: 'absolute',
    right: 0,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.etiquette,
    boxShadow: '-2px 2px 4px rgba(0, 0, 0, 0.45)',
  },
  over: { top: 0, borderBottomLeftRadius: 12 },
  under: { bottom: 0, borderTopLeftRadius: 12 },
  tag: {
    position: 'absolute',
    top: 0,
    left: 0,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: theme.colors.scotch,
  },
  tagText: {
    flexShrink: 1,
    fontFamily: theme.fonts.texteFort,
    fontSize: 14,
    color: theme.colors.feutre,
  },
});
