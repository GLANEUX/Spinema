import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { theme } from '@spinema/shared';

/** A row of grey keys, one pressed (mockup « sorter »); it scrolls sideways when too long. */
export function Sorter<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [K, string])[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={label}
      accessibilityRole="radiogroup"
      contentContainerStyle={styles.row}
    >
      {options.map(([key, text]) => {
        const on = key === value;
        return (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(key)}
            style={[styles.key, on && styles.on]}
          >
            <Text style={[styles.text, on && styles.onText]}>{text}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  row: { gap: 6, paddingBottom: 6, paddingRight: 8 },
  key: {
    minHeight: theme.touche.zoneMin - 4,
    justifyContent: 'center',
    paddingHorizontal: 13,
    borderRadius: 6,
    backgroundColor: c.plastiqueClair,
    borderBottomWidth: 3,
    borderBottomColor: '#0E0C0B',
  },
  on: { backgroundColor: c.etiquette, borderBottomColor: '#9C8F72' },
  text: { fontFamily: theme.fonts.main, fontSize: 19, color: c.poussiere },
  onText: { color: c.feutre },
});
