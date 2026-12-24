import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import { useLargeText } from '../lib/useLargeText';
import { Icon } from './Icon';
import { Logo } from './Logo';
import type { IconName } from './icons';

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
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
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

/** The top of a remote: its LCD, between round keys. */
export function RemoteTop({ children }: { children: ReactNode }) {
  return <View style={styles.top}>{children}</View>;
}

/** The green screen: TalkBack reads it again when it changes. */
export function Lcd({ big, small }: { big: string; small: string }) {
  return (
    <View style={styles.lcd} accessible accessibilityLiveRegion="polite">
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

/** Rubber keys, one of them down. */
export function RubberKeys({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.keys} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {children}
    </View>
  );
}

export function RubberKey({
  label,
  icon,
  wide,
  on,
  onPress,
}: {
  label: string;
  icon: IconName;
  /** Two in a row rather than three; with large text they all are. */
  wide: boolean;
  on: boolean;
  onPress: () => void;
}) {
  const large = useLargeText();
  const ink = on ? theme.colors.feutre : RUBBER_INK;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.key,
        wide || large ? styles.keyWide : styles.keyThird,
        on ? styles.keyOn : styles.keyOff,
        pressed && styles.sunk,
      ]}
    >
      <Icon name={icon} size={28} color={ink} />
      <Text style={[styles.keyText, { color: ink }]} maxFontSizeMultiplier={1.5}>
        {label}
      </Text>
    </Pressable>
  );
}

export const RUBBER_INK = '#F4EBD3';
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
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    backgroundColor: theme.colors.ledFond,
    boxShadow: 'inset 0 3px 6px rgba(0, 0, 0, 0.65), 0 1px 0 rgba(255, 255, 255, 0.22)',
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
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: 15 },
  key: {
    minHeight: 74,
    paddingHorizontal: 4,
    paddingVertical: 8,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  keyThird: { flexGrow: 1, flexBasis: '26%' },
  keyWide: { flexGrow: 1, flexBasis: '40%' },
  keyOff: {
    backgroundColor: '#3D3D42',
    backgroundImage: 'radial-gradient(120% 95% at 50% 8%, #66666d, #3d3d42 46%, #232326)',
    boxShadow:
      '0 0 0 3px #0d0d0e, 0 6px 6px 2px rgba(0, 0, 0, 0.7), inset 0 2px 1px rgba(255, 255, 255, 0.36), inset 0 -5px 6px rgba(0, 0, 0, 0.55)',
  },
  keyOn: {
    transform: [{ translateY: 3 }],
    backgroundColor: theme.colors.etiquette,
    backgroundImage: 'radial-gradient(120% 95% at 50% 20%, #fffbe9, #efe3c4 55%, #c9ba90)',
    boxShadow:
      '0 0 0 3px #0d0d0e, 0 0 18px 3px rgba(239, 227, 196, 0.42), inset 0 3px 5px rgba(90, 70, 20, 0.45)',
  },
  keyText: { fontFamily: theme.fonts.texteFort, fontSize: 16, textAlign: 'center' },
  brand: { alignItems: 'center', paddingTop: 2 },
});
