import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import { Logo } from './Logo';

/**
 * The video club wall behind the forms: logo and scrollable content. The field being filled
 * always scrolls above the keyboard.
 */
export function Wall({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.wall}>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        <Logo />
        {children}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  wall: { flex: 1, backgroundColor: c.mur },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    paddingHorizontal: 16,
    paddingVertical: 24,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
});
