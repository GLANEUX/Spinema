import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import { useReduceMotion } from '../lib/useReduceMotion';
import { Icon } from './Icon';
import { Text } from './Text';

/** A sheet coming up over the page: its title, then what it asks. */
export function Sheet({
  visible,
  title,
  cross = false,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  /** A cross beside the title, when nothing below closes the sheet without choosing. */
  cross?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  return (
    <Modal
      visible={visible}
      transparent
      animationType={still ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.veil}
        onPress={onClose}
        accessible={false}
        importantForAccessibility="no"
      >
        <KeyboardAvoidingView behavior="padding" style={styles.lift}>
          <View
            style={styles.sheet}
            onStartShouldSetResponder={() => true}
            accessibilityViewIsModal
          >
            <ScrollView
              contentContainerStyle={[styles.inner, { paddingBottom: 24 + insets.bottom }]}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.head}>
                <Text style={styles.title} accessibilityRole="header">
                  {title}
                </Text>
                {cross ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Fermer"
                    onPress={onClose}
                    style={styles.cross}
                  >
                    <Icon name="fermer" />
                  </Pressable>
                ) : null}
              </View>
              {children}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

export const SheetText = ({ children }: { children: ReactNode }) => (
  <Text style={styles.text}>{children}</Text>
);

const c = theme.colors;
const styles = StyleSheet.create({
  veil: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  lift: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '88%',
    backgroundColor: '#2A2522',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    overflow: 'hidden',
  },
  inner: { padding: 16, paddingTop: 20, gap: 9 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 5 },
  title: {
    flex: 1,
    fontFamily: theme.fonts.feutre,
    fontSize: 26,
    lineHeight: 32,
    color: c.etiquette,
  },
  cross: {
    width: theme.touche.zoneMin,
    height: theme.touche.zoneMin,
    borderRadius: theme.touche.zoneMin / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4A3A2F',
  },
  text: { fontFamily: theme.fonts.texte, fontSize: 17, lineHeight: 24, color: c.etiquette },
});
