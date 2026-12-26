import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import { longestWord } from '../lib/fit';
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

/**
 * The top of a remote: its green screen between two round keys, or below them with large text.
 * TalkBack reads the screen again when it changes.
 */
export function RemoteTop({
  left,
  right,
  big,
  small,
}: {
  left?: ReactNode;
  right: ReactNode;
  /** The two lines of the screen. */
  big: string;
  small: string;
}) {
  const large = useLargeText();
  const { width, fontScale } = useWindowDimensions();
  const beside = large ? 0 : (left ? 2 : 1) * (ROUND + GAP);
  const room = Math.min(width * SHARE, MAX_WIDTH) - SIDES * 2 - beside - LCD_SIDES * 2;
  // On a narrow phone, a long word is written smaller rather than cut in two.
  const line = (text: string, size: number) => {
    const word = longestWord(text, size, theme.fonts.led) * fontScale;
    return (
      <Text style={[styles.lcdText, { fontSize: size * Math.min(1, room / word) }]}>{text}</Text>
    );
  };
  const screen = (
    <View style={[styles.lcd, LCD_GLASS]} accessible accessibilityLiveRegion="polite">
      {line(big, 18)}
      {line(small, 14)}
    </View>
  );
  return (
    <>
      <View style={[styles.top, large && styles.apart]}>
        {left}
        {large ? null : screen}
        {right}
      </View>
      {large ? <View style={styles.top}>{screen}</View> : null}
    </>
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
  const large = useLargeText();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.roundWrap, !large && { width: ROUND }]}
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

/** The remote: its share of the screen, and what is left and right of its keys. */
const SHARE = 0.84;
const MAX_WIDTH = 360;
const SIDES = 20;
/** Its top: the round keys, and the edges of the green screen. */
const ROUND = 64;
const GAP = 12;
const LCD_SIDES = 6;
/** Every light and shadow below also has a plain colour, for the phones that cannot draw them. */
const styles = StyleSheet.create({
  veil: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.4)', justifyContent: 'flex-end' },
  remote: {
    alignSelf: 'center',
    width: `${SHARE * 100}%`,
    maxWidth: MAX_WIDTH,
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
  inner: { paddingHorizontal: SIDES, paddingTop: 16, gap: 18 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: GAP },
  apart: { justifyContent: 'space-between' },
  roundWrap: { minWidth: ROUND, alignItems: 'center', gap: 6, paddingTop: 3 },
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
  roundText: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 14,
    textAlign: 'center',
    color: theme.colors.etiquette,
  },
  lcd: {
    flex: 1,
    minHeight: 58,
    paddingHorizontal: LCD_SIDES,
    paddingVertical: 6,
    gap: 2,
  },
  lcdText: {
    fontFamily: theme.fonts.led,
    textTransform: 'uppercase',
    textAlign: 'center',
    color: theme.colors.led,
  },
  brand: { alignItems: 'center', paddingTop: 2 },
});
