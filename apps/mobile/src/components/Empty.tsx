import type { ReactNode, Ref } from 'react';
import { StyleSheet, View, useWindowDimensions, type TextInstance } from 'react-native';
import { theme } from '@spinema/shared';
import { Bobine, type Mood } from './Bobine';
import { Text } from './Text';

/** A page with nothing on it yet: Bobine says what will come here, and how to start. */
export function Empty({
  mood,
  title,
  text,
  big = false,
  titleRef,
  children,
}: {
  mood: Mood;
  title: string;
  text: ReactNode;
  /** The only thing on its page. */
  big?: boolean;
  titleRef?: Ref<TextInstance>;
  /** The keys that get things started. */
  children?: ReactNode;
}) {
  const { height } = useWindowDimensions();
  return (
    <View style={[styles.wrap, big && styles.whole]}>
      <Bobine mood={mood} size={big ? Math.min(230, Math.round(height * 0.27)) : 170} />
      <Text
        ref={titleRef}
        style={[styles.title, big && styles.bigTitle]}
        accessibilityRole="header"
      >
        {title}
      </Text>
      <Text style={[styles.text, big && styles.bigText]}>{text}</Text>
      {children}
    </View>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 16, paddingVertical: 24 },
  whole: { flexGrow: 1, justifyContent: 'center' },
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
  bigTitle: { fontSize: 29, lineHeight: 35 },
  bigText: { fontSize: 19, lineHeight: 27 },
});
