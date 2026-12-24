import { Pressable, StyleSheet, Text } from 'react-native';
import { theme } from '@spinema/shared';

/** Handwritten link under a memo (« Mot de passe oublié ? », « Créer un compte »). */
export function TextLink({
  label,
  onPress,
  light = false,
  ink = false,
}: {
  label: string;
  onPress: () => void;
  /** On the dark wall. */
  light?: boolean;
  /** On cardboard, where the brown of the links would not read. */
  ink?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.hit}
    >
      <Text style={[styles.text, light && styles.light, ink && styles.ink]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { minHeight: theme.touche.zoneMin, justifyContent: 'center', paddingHorizontal: 4 },
  text: {
    fontFamily: theme.fonts.main,
    fontSize: 21,
    color: '#7A4A00',
    textDecorationLine: 'underline',
  },
  light: { color: theme.colors.etiquette },
  ink: { color: theme.colors.feutre },
});
