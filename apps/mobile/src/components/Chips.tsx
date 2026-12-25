import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { theme } from '@spinema/shared';
import { useLargeText } from '../lib/useLargeText';
import { Text } from './Text';

/** A line of short choices, sliding sideways; with large text, one under the other. */
export function Chips<K extends string>({
  label,
  options,
  value,
  kind = 'radio',
  hint,
  onChange,
}: {
  label: string;
  options: readonly { key: K; label: string }[];
  value?: K;
  /** One of them is always chosen, or each only fills something else in. */
  kind?: 'radio' | 'button';
  hint?: string;
  onChange: (key: K) => void;
}) {
  const large = useLargeText();
  const chips = options.map((option) => {
    const on = option.key === value;
    return (
      <Pressable
        key={option.key}
        accessibilityRole={kind}
        accessibilityState={kind === 'radio' ? { checked: on } : { selected: on }}
        accessibilityLabel={option.label}
        accessibilityHint={hint}
        onPress={() => onChange(option.key)}
        style={[styles.chip, on && styles.on]}
      >
        <Text style={[styles.text, on && styles.textOn]}>{option.label}</Text>
      </Pressable>
    );
  });
  if (large)
    return (
      <View
        style={[styles.row, styles.wrap]}
        accessibilityRole={kind === 'radio' ? 'radiogroup' : undefined}
        accessibilityLabel={label}
      >
        {chips}
      </View>
    );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.row}
      accessibilityRole={kind === 'radio' ? 'radiogroup' : undefined}
      accessibilityLabel={label}
    >
      {chips}
    </ScrollView>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  wrap: { flexWrap: 'wrap' },
  chip: {
    minHeight: theme.touche.zoneMin,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: '#A9927D',
    borderRadius: theme.touche.zoneMin / 2,
  },
  on: { borderColor: c.etiquette, backgroundColor: c.etiquette },
  text: { fontFamily: theme.fonts.texteFort, fontSize: 15, color: c.etiquette },
  textOn: { color: c.feutre },
});
