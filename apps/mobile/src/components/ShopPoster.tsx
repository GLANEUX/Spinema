import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { theme, type FilmSummary } from '@spinema/shared';
import type { Tag } from '../lib/sort';
import type { Place } from '../lib/useMyFilms';
import { Icon } from './Icon';
import { Poster } from './Poster';

/** Corner of a film already seen, wherever it stands. */
export const SEEN_TAG: Tag = { text: 'Vu', icon: 'vu', spoken: 'déjà vu' };

/** A film of the video club: its poster opens its page, the « + » in its corner puts it aside. */
export const ShopPoster = memo(function ShopPoster({
  film,
  width,
  place,
  moving,
  still,
  onOpen,
  onToggle,
}: {
  film: FilmSummary;
  width: number;
  place: Place;
  moving?: boolean;
  still?: boolean;
  /** Without it, the whole poster does what its « + » does. */
  onOpen?: (tmdbId: number) => void;
  /** Stable, or every film is drawn again. */
  onToggle: (film: FilmSummary) => void;
}) {
  const on = place === 'a-voir';
  const poster = (
    <Poster
      film={film}
      width={width}
      tag={place === 'vu' ? SEEN_TAG : null}
      moving={moving}
      still={still}
      onOpen={onOpen ?? (() => onToggle(film))}
    />
  );
  return (
    <View style={{ width }}>
      {/* The same thing twice would only slow TalkBack down: it reads the « + ». */}
      {onOpen ? poster : <View importantForAccessibility="no-hide-descendants">{poster}</View>}
      {place === 'vu' ? null : (
        <Pressable
          accessibilityRole="togglebutton"
          accessibilityState={{ checked: on }}
          accessibilityLabel={`${film.title}, à voir`}
          onPress={() => onToggle(film)}
          style={styles.corner}
        >
          {({ pressed }) => (
            <View style={[styles.key, on && styles.on, pressed && styles.down]}>
              <Icon name={on ? 'ok' : 'plus'} size={23} color={theme.colors.feutre} />
            </View>
          )}
        </Pressable>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  /** Easier to hit than it looks. */
  corner: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: theme.touche.zoneMin,
    height: theme.touche.zoneMin,
    alignItems: 'flex-end',
    paddingTop: 4,
    paddingRight: 4,
  },
  key: {
    width: 40,
    height: 40,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.moutarde,
    boxShadow: '-2px 2px 4px rgba(0, 0, 0, 0.45)',
  },
  on: { backgroundColor: theme.colors.etiquette },
  down: { opacity: 0.8 },
});
