import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

/** What a page holds under its title: it scrolls, and the field being filled stays in sight. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <KeyboardAwareScrollView
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
      bottomOffset={24}
    >
      {children}
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 48, gap: 15 },
});
