import { Pressable, StyleSheet, View } from 'react-native';
import { theme } from '@spinema/shared';
import { Icon } from './Icon';
import { Text } from './Text';
import type { IconName } from './icons';

const CREAM = theme.colors.etiquette;
const TONES = {
  dark: { face: '#4A423D', edge: '#120F0D', ink: CREAM },
  main: {
    face: theme.colors.moutarde,
    edge: theme.colors.moutardeOmbre,
    ink: theme.colors.feutre,
  },
  red: { face: '#A8362A', edge: '#5E1912', ink: '#FFFFFF' },
  /** Something grave, but not what one came for. */
  outline: { face: 'transparent', edge: '#C96A5B', ink: CREAM },
} as const;

/** A wide key read like a line: its icon, what it does, and a word about it. */
export function RowKey({
  icon,
  label,
  text,
  tone = 'dark',
  opens = false,
  busy = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  text?: string;
  tone?: keyof typeof TONES;
  /** Another page: an arrow says so. */
  opens?: boolean;
  busy?: boolean;
  onPress: () => void;
}) {
  const { face, edge, ink } = TONES[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text ? `${label}, ${text}` : label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.key,
        text ? styles.tall : null,
        { backgroundColor: face, borderColor: edge },
        tone === 'outline' && styles.outline,
        pressed && styles.down,
        busy && styles.busy,
      ]}
    >
      <Icon name={icon} size={text ? 29 : 25} color={ink} />
      <View style={styles.words}>
        <Text style={[styles.label, { color: ink }]}>{label}</Text>
        {text ? <Text style={styles.text}>{text}</Text> : null}
      </View>
      {opens ? (
        <View style={styles.onwards}>
          <Icon name="retour" size={22} color={ink} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  key: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 8,
    borderBottomWidth: 4,
  },
  tall: { minHeight: 72 },
  outline: { borderWidth: 3, borderBottomWidth: 3 },
  down: { transform: [{ translateY: 2 }] },
  busy: { opacity: 0.6 },
  words: { flex: 1, gap: 2 },
  label: { fontFamily: theme.fonts.texteFort, fontSize: 18, lineHeight: 23 },
  text: { fontFamily: theme.fonts.texte, fontSize: 15, lineHeight: 20, color: '#D3C7B8' },
  onwards: { transform: [{ scaleX: -1 }] },
});
