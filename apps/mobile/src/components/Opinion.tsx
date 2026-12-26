import { Pressable, StyleSheet, View } from 'react-native';
import { theme } from '@spinema/shared';
import { useLargeText } from '../lib/useLargeText';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { Text } from './Text';

export const QUESTION = 'Tu l’as aimé\u00a0?';
const ANSWERS: readonly { liked: boolean; label: string; icon: IconName }[] = [
  { liked: true, label: 'J’ai aimé', icon: 'aime' },
  { liked: false, label: 'Pas pour moi', icon: 'pasaime' },
];

/** « Tu l'as aimé ? », on the ticket of a film just seen and on its page: « Pour toi » listens. */
export function Opinion({
  liked = null,
  onPick,
}: {
  /** What was said already. */
  liked?: boolean | null;
  onPick: (liked: boolean) => void;
}) {
  const large = useLargeText();
  return (
    <View style={styles.opinion}>
      <Text style={styles.question}>{QUESTION}</Text>
      <View style={[styles.answers, large && styles.stacked]}>
        {ANSWERS.map((answer) => {
          const on = liked === answer.liked;
          return (
            <Pressable
              key={answer.label}
              accessibilityRole="togglebutton"
              accessibilityState={{ checked: on }}
              accessibilityLabel={answer.label}
              onPress={() => onPick(answer.liked)}
              style={({ pressed }) => [
                styles.answer,
                !large && styles.half,
                on && styles.on,
                pressed && styles.down,
              ]}
            >
              <Icon name={answer.icon} size={22} color={theme.colors.feutre} />
              <Text style={styles.label}>{answer.label}</Text>
              {on ? (
                <View style={styles.tick}>
                  <Icon name="ok" size={16} color={theme.colors.etiquette} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  opinion: { gap: 8 },
  question: { fontFamily: theme.fonts.imprime, fontSize: 19, color: theme.colors.feutre },
  answers: { flexDirection: 'row', gap: 10 },
  stacked: { flexDirection: 'column' },
  answer: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 3,
    borderWidth: 3,
    borderColor: theme.colors.feutre,
    borderRadius: 8,
  },
  half: { flex: 1 },
  on: { backgroundColor: theme.colors.bleuVert },
  down: { transform: [{ translateY: 2 }] },
  // « Pas pour moi » goes on a second line rather than over the edge of its key.
  label: {
    flexShrink: 1,
    fontFamily: theme.fonts.texteFort,
    fontSize: 15,
    textAlign: 'center',
    color: theme.colors.feutre,
  },
  tick: {
    position: 'absolute',
    top: -9,
    right: -7,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: theme.colors.feutre,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
