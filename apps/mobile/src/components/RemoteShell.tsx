import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import { useLargeText } from '../lib/useLargeText';
import { useReduceMotion } from '../lib/useReduceMotion';
import { Icon } from './Icon';
import { Logo } from './Logo';
import type { IconName } from './icons';
import { Text } from './Text';

/** The black plastic of every remote: it comes up over the page, which still shows above it. */
export function RemoteShell({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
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
      {/* Touching outside puts the remote down; TalkBack uses its « Fermer » key instead. */}
      <Pressable
        style={styles.veil}
        onPress={onClose}
        accessible={false}
        importantForAccessibility="no"
      >
        <View style={styles.remote} onStartShouldSetResponder={() => true} accessibilityViewIsModal>
          <View style={styles.infrared} />
          <ScrollView
            contentContainerStyle={[styles.inner, { paddingBottom: 20 + insets.bottom }]}
            alwaysBounceVertical={false}
          >
            {children}
            <View style={styles.brand} importantForAccessibility="no-hide-descendants">
              <Logo size={15} />
            </View>
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

/** The top of a remote: its LCD between two round keys, or below them with large text. */
export function RemoteTop({
  left,
  right,
  children,
}: {
  left?: ReactNode;
  right: ReactNode;
  children: ReactNode;
}) {
  const large = useLargeText();
  return (
    <>
      <View style={[styles.top, large && styles.apart]}>
        {left}
        {large ? null : children}
        {right}
      </View>
      {large ? <View style={styles.top}>{children}</View> : null}
    </>
  );
}

/** The green screen: TalkBack reads it again when it changes. */
export function Lcd({ big, small }: { big: string; small: string }) {
  return (
    <View style={[styles.lcd, LCD_GLASS]} accessible accessibilityLiveRegion="polite">
      <Text style={styles.lcdBig}>{big}</Text>
      <Text style={styles.lcdSmall}>{small}</Text>
    </View>
  );
}

export function RoundKey({
  label,
  icon,
  red = false,
  onPress,
}: {
  label: string;
  icon: IconName;
  red?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.roundWrap}
    >
      {({ pressed }): ReactNode => (
        <>
          <View style={[styles.round, red ? styles.red : styles.grey, pressed && styles.sunk]}>
            <Icon name={icon} size={24} color={red ? '#FFFFFF' : theme.colors.etiquette} />
          </View>
          <Text style={styles.roundText}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

/** The dark glass over green letters, on the remotes and the machine. */
export const LCD_GLASS = {
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 5,
  backgroundColor: theme.colors.ledFond,
  boxShadow: 'inset 0 3px 6px rgba(0, 0, 0, 0.65), 0 1px 0 rgba(255, 255, 255, 0.22)',
} as const;

/** Every light and shadow below also has a plain colour, for the phones that cannot draw them. */
const styles = StyleSheet.create({
  veil: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.4)', justifyContent: 'flex-end' },
  remote: {
    alignSelf: 'center',
    width: '84%',
    maxWidth: 360,
    maxHeight: '90%',
    overflow: 'hidden',
    borderTopLeftRadius: 46,
    borderTopRightRadius: 46,
    backgroundColor: '#2C2C30',
    backgroundImage:
      'linear-gradient(90deg, #030303 0%, #1d1d20 5%, #3b3b40 22%, #333337 55%, #28282b 82%, #121214 95%, #020202 100%)',
    boxShadow: '0 -12px 44px rgba(0, 0, 0, 0.85), inset 0 4px 4px rgba(255, 255, 255, 0.3)',
  },
  infrared: {
    alignSelf: 'center',
    width: 96,
    height: 13,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    backgroundColor: '#5A130E',
    backgroundImage: 'radial-gradient(60% 120% at 50% 0%, #a31f18, #3a0705 70%)',
  },
  inner: { paddingHorizontal: 20, paddingTop: 16, gap: 18 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  apart: { justifyContent: 'space-between' },
  roundWrap: { minWidth: 58, alignItems: 'center', gap: 6, paddingTop: 3 },
  round: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow:
      '0 0 0 3px #0c0c0d, 0 5px 6px 1px rgba(0, 0, 0, 0.7), inset 0 2px 1px rgba(255, 255, 255, 0.45), inset 0 -4px 5px rgba(0, 0, 0, 0.5)',
  },
  red: {
    backgroundColor: '#B93426',
    backgroundImage: 'radial-gradient(90% 80% at 45% 22%, #ff9a86, #d8402e 42%, #8a1b11)',
  },
  grey: {
    backgroundColor: '#3F3F44',
    backgroundImage: 'radial-gradient(90% 80% at 45% 22%, #77777d, #3f3f44 45%, #1f1f22)',
  },
  sunk: { transform: [{ translateY: 3 }] },
  roundText: { fontFamily: theme.fonts.texteFort, fontSize: 14, color: theme.colors.etiquette },
  lcd: {
    flex: 1,
    minHeight: 58,
    paddingHorizontal: 6,
    paddingVertical: 6,
    gap: 2,
  },
  lcdBig: {
    fontFamily: theme.fonts.led,
    fontSize: 18,
    textTransform: 'uppercase',
    textAlign: 'center',
    color: theme.colors.led,
  },
  lcdSmall: {
    fontFamily: theme.fonts.led,
    fontSize: 14,
    textTransform: 'uppercase',
    textAlign: 'center',
    color: theme.colors.led,
  },
  brand: { alignItems: 'center', paddingTop: 2 },
});
