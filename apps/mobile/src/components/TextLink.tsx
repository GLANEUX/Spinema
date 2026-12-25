import { Pressable, StyleSheet } from 'react-native';
import { theme } from '@spinema/shared';
import { Text } from './Text';

/** Underlined link under a memo (« Mot de passe oublié ? », « Créer un compte »). */
export function TextLink({
  label,
  onPress,
  light = false,
  ink = false,
  tight = false,
}: {
  label: string;
  onPress: () => void;
  /** On the dark wall. */
  light?: boolean;
  /** On cardboard, where the brown of the links would not read. */
  ink?: boolean;
  /** Close to what it is about, and flush with it: only its touch area goes past. */
  tight?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.hit, tight && styles.tight]}
    >
      <Text style={[styles.text, light && styles.light, ink && styles.ink]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { minHeight: theme.touche.zoneMin, justifyContent: 'center', paddingHorizontal: 4 },
  tight: { alignSelf: 'flex-start', marginVertical: -10, marginHorizontal: -4 },
  text: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 17,
    lineHeight: 24,
    color: '#7A4A00',
    textDecorationLine: 'underline',
  },
  light: { color: theme.colors.etiquette },
  ink: { color: theme.colors.feutre },
});
