import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from '@spinema/shared';

/** What Bobine says, on cream paper. `foot` stays in sight when large text makes it scroll. */
export function Bubble({
  tail,
  tailAt = 0,
  foot,
  style,
  children,
}: {
  /** Which side its point is on. */
  tail?: 'left' | 'below';
  /** For a point below: how far from the left. */
  tailAt?: number;
  foot?: ReactNode;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <View style={[styles.bubble, style]}>
      {tail ? (
        <View
          style={
            tail === 'left' ? styles.left : [styles.below, { left: Math.max(14, tailAt - 11) }]
          }
        />
      ) : null}
      <ScrollView style={styles.words} alwaysBounceVertical={false}>
        {children}
      </ScrollView>
      {foot}
    </View>
  );
}

const PAPER = theme.colors.papier;
const styles = StyleSheet.create({
  bubble: {
    flexShrink: 1,
    paddingHorizontal: 17,
    paddingVertical: 15,
    borderRadius: 14,
    backgroundColor: PAPER,
    boxShadow: '0 8px 16px rgba(0, 0, 0, 0.5)',
  },
  words: { flexGrow: 0, flexShrink: 1 },
  left: {
    position: 'absolute',
    left: -12,
    bottom: 26,
    borderTopWidth: 9,
    borderBottomWidth: 9,
    borderRightWidth: 13,
    borderColor: 'transparent',
    borderRightColor: PAPER,
  },
  below: {
    position: 'absolute',
    bottom: -13,
    borderLeftWidth: 11,
    borderRightWidth: 11,
    borderTopWidth: 14,
    borderColor: 'transparent',
    borderTopColor: PAPER,
  },
});
