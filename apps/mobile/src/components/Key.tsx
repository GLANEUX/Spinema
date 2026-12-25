import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { theme } from '@spinema/shared';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { Text } from './Text';

type Tone = 'big' | 'dark' | 'red' | 'green' | 'ink' | 'cream';

const TONES: Record<Tone, { face: string; edge: string; ink: string }> = {
  big: { face: theme.colors.moutarde, edge: theme.colors.moutardeOmbre, ink: theme.colors.feutre },
  dark: { face: '#34302D', edge: '#0E0C0B', ink: theme.colors.etiquette },
  red: { face: theme.colors.rouge, edge: '#6E2C25', ink: theme.colors.etiquette },
  green: { face: theme.colors.bleuVert, edge: '#3E6764', ink: theme.colors.etagere },
  // Only a line around it, on paper or on the wall: beside a key that matters more.
  ink: { face: 'transparent', edge: theme.colors.feutre, ink: theme.colors.feutre },
  cream: { face: 'transparent', edge: theme.colors.etiquette, ink: theme.colors.etiquette },
};

/** Physical key of the charte: a block with relief that sinks when pressed. */
export function Key({
  label,
  icon,
  onPress,
  tone = 'big',
  disabled = false,
  busy = false,
  compact = false,
  tall = false,
  accessibilityHint,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  tone?: Tone;
  disabled?: boolean;
  busy?: boolean;
  /** In a narrow place, next to a picture. */
  compact?: boolean;
  /** What a whole page leads to. */
  tall?: boolean;
  accessibilityHint?: string;
}) {
  const [down, setDown] = useState(false);
  const t = TONES[tone];
  const relief = down ? 2 : theme.touche.relief;
  const off = disabled || busy;
  const outlined = t.face === 'transparent';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      style={[
        styles.key,
        compact && styles.compact,
        tall && styles.tall,
        {
          backgroundColor: t.face,
          borderBottomColor: t.edge,
          borderBottomWidth: relief,
          marginTop: theme.touche.relief - relief,
          opacity: off ? 0.6 : 1,
        },
        outlined && [styles.outlined, { borderColor: t.edge }],
      ]}
    >
      {icon && !busy ? <Icon name={icon} size={26} color={t.ink} /> : null}
      <Text
        style={[
          styles.label,
          compact && styles.compactLabel,
          tall && styles.tallLabel,
          { color: t.ink },
        ]}
      >
        {busy ? '…' : label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  key: {
    minHeight: theme.touche.zoneMin,
    borderRadius: theme.touche.rayon,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
  },
  outlined: { marginTop: 0, borderWidth: 3, borderBottomWidth: 3 },
  compact: { paddingHorizontal: 8, gap: 8 },
  tall: { minHeight: 62 },
  tallLabel: { fontSize: 20, lineHeight: 25 },
  compactLabel: { fontFamily: theme.fonts.texteFort, fontSize: 16 },
  label: { fontFamily: theme.fonts.imprime, fontSize: 17, textAlign: 'center', flexShrink: 1 },
});
