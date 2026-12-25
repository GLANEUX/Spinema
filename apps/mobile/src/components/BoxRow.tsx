import { Pressable, StyleSheet, View } from 'react-native';
import { theme, type BoxPreview } from '@spinema/shared';
import { filmCount } from '../lib/format';
import { Icon } from './Icon';
import { MiniPoster } from './Poster';
import { Text } from './Text';

/** A box in a list to choose from: one of them (round tick), or several (square ones). */
export function BoxRow({
  kind,
  name,
  count,
  previews,
  on,
  onPress,
}: {
  kind: 'radio' | 'checkbox';
  name: string;
  count: number;
  previews: BoxPreview[];
  on: boolean;
  onPress: () => void;
}) {
  const ink = on ? c.feutre : c.etiquette;
  return (
    <Pressable
      accessibilityRole={kind}
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${name}, ${filmCount(count)}`}
      onPress={onPress}
      style={[styles.row, on && styles.rowOn]}
    >
      <View
        style={[
          styles.tick,
          kind === 'radio' && styles.round,
          { borderColor: ink },
          on && styles.tickOn,
        ]}
      >
        {on ? <Icon name="ok" size={22} color={c.feutre} /> : null}
      </View>
      <View style={styles.words}>
        <Text style={[styles.name, { color: ink }]}>{name}</Text>
        <Text style={[styles.count, on && styles.countOn]}>{filmCount(count)}</Text>
      </View>
      <View style={styles.minis}>
        {previews.slice(0, 3).map((film) => (
          <MiniPoster key={film.tmdbId} film={film} width={32} />
        ))}
      </View>
    </Pressable>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  row: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: '#4A423D',
  },
  rowOn: { backgroundColor: c.etiquette },
  tick: {
    width: 32,
    height: 32,
    borderRadius: 7,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  round: { borderRadius: 16 },
  tickOn: { backgroundColor: c.moutarde },
  words: { flex: 1, gap: 1 },
  name: { fontFamily: theme.fonts.texteFort, fontSize: 17 },
  count: { fontFamily: theme.fonts.texte, fontSize: 15, color: '#C9BEB0' },
  countOn: { color: '#4A443C' },
  minis: { flexDirection: 'row', gap: 5 },
});
