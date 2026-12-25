import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from '@spinema/shared';
import { Bobine, type Mood } from './Bobine';
import { Text } from './Text';

/** A page with nothing on it yet: Bobine says what will come here, and how to start. */
export function Empty({
  mood,
  title,
  text,
  children,
}: {
  mood: Mood;
  title: string;
  text: string;
  /** The keys that get things started. */
  children?: ReactNode;
}) {
  return (
    <View style={styles.wrap}>
      <Bobine mood={mood} size={170} />
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.text}>{text}</Text>
      {children}
    </View>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 16, paddingVertical: 24 },
  title: {
    fontFamily: theme.fonts.feutre,
    fontSize: 26,
    lineHeight: 32,
    color: c.etiquette,
    textAlign: 'center',
  },
  text: {
    fontFamily: theme.fonts.texte,
    fontSize: 18,
    lineHeight: 25,
    color: c.etiquette,
    textAlign: 'center',
  },
});
