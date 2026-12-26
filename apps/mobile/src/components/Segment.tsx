import { Pressable, StyleSheet, View } from 'react-native';
import { theme } from '@spinema/shared';
import { useLargeText } from '../lib/useLargeText';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { Text } from './Text';

/** My boxes, or those made by themselves. */
export const BOX_SIDES = [
  { key: 'mes-cartons', label: 'Mes cartons', icon: 'categories' },
  { key: 'automatiques', label: 'Automatiques', icon: 'baguette' },
] as const;

/** Two sides of a page, one shown at a time. */
export function Segment<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { key: K; label: string; icon: IconName }[];
  value: K;
  onChange: (key: K) => void;
}) {
  const large = useLargeText();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.box, large && styles.stacked]}
    >
      {options.map((option) => {
        const on = option.key === value;
        const ink = on ? c.feutre : c.etiquette;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.key)}
            style={[styles.side, !large && styles.half, on && styles.on]}
          >
            <Icon name={option.icon} size={22} color={ink} />
            <Text style={[styles.text, { color: ink }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    padding: 4,
    borderRadius: 9,
    backgroundColor: '#14110F',
  },
  stacked: { flexDirection: 'column', flexWrap: 'nowrap' },
  side: {
    minHeight: theme.touche.zoneMin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: 6,
    borderRadius: 6,
  },
  // Half of the row each; a long name takes the whole of it instead of going past its edge.
  half: { flexGrow: 1, minWidth: '48%' },
  on: { backgroundColor: c.etiquette },
  text: { flexShrink: 1, fontFamily: theme.fonts.texteFort, fontSize: 16 },
});
