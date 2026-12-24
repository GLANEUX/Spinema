import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The keys of a page, always in reach at the bottom, however long the list above is. */
export function BottomBar({ children, paper = false }: { children: ReactNode; paper?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.bar,
        paper ? styles.paper : styles.wood,
        { paddingBottom: 14 + insets.bottom },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  wood: {
    borderTopWidth: 3,
    borderTopColor: '#5E4938',
    backgroundColor: '#3C2F27',
    boxShadow: '0 -6px 14px rgba(0, 0, 0, 0.4)',
  },
  /** The bottom of an open box. */
  paper: {
    backgroundColor: '#E8D8B3',
    boxShadow: '0 -6px 12px rgba(80, 50, 10, 0.28)',
  },
});
