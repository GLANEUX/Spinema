import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import { SORT_KEYS, SORTS, type Sort, type SortKey } from '../lib/sort';
import { Icon } from './Icon';
import { Logo } from './Logo';
import type { IconName } from './icons';

/**
 * The remote that sorts « À voir »: black plastic, rubber keys and a rocker for the order. Each
 * press sorts at once, the list shows above; the LCD says where things are.
 */
export function SortRemote({
  visible,
  sort,
  onChange,
  onClose,
}: {
  visible: boolean;
  sort: Sort | null;
  onChange: (sort: Sort | null) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  // Without a sort, the list runs from the last added: the LCD says so, no key is down.
  const current = SORTS[sort?.key ?? 'ajout'];
  const order = current.orders[sort?.reversed ? 1 : 0];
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
            <View style={styles.top}>
              <Round label="Sans tri" icon="arret" red onPress={() => onChange(null)} />
              <View style={styles.lcd} accessible accessibilityLiveRegion="polite">
                <Text style={styles.lcdBig}>{sort ? current.label : 'Sans tri'}</Text>
                <Text style={styles.lcdSmall}>{order}</Text>
              </View>
              <Round label="Fermer" icon="fermer" onPress={onClose} />
            </View>

            <View style={styles.keys} accessibilityRole="radiogroup" accessibilityLabel="Trier par">
              {SORT_KEYS.map((key, i) => (
                <SortButton
                  key={key}
                  name={key}
                  wide={i > 2}
                  on={sort?.key === key}
                  onPress={() => onChange({ key, reversed: false })}
                />
              ))}
            </View>

            <View
              style={styles.rocker}
              accessibilityRole="radiogroup"
              accessibilityLabel="Dans quel ordre"
            >
              {current.orders.map((label, i) => {
                const on = (sort?.reversed ?? false) === (i === 1);
                return (
                  <Pressable
                    key={label}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={label}
                    onPress={() => onChange({ key: sort?.key ?? 'ajout', reversed: i === 1 })}
                    style={[styles.side, on ? styles.sideDown : styles.sideUp]}
                  >
                    <View style={[styles.lamp, on && styles.lampOn]} />
                    <Text style={[styles.sideText, on && styles.sideTextOn]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.brand} importantForAccessibility="no-hide-descendants">
              <Logo size={15} />
            </View>
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

function Round({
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

function SortButton({
  name,
  wide,
  on,
  onPress,
}: {
  name: SortKey;
  wide: boolean;
  on: boolean;
  onPress: () => void;
}) {
  const { label, icon } = SORTS[name];
  const ink = on ? theme.colors.feutre : RUBBER_INK;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.key,
        wide ? styles.keyWide : styles.keyThird,
        on ? styles.keyOn : styles.keyOff,
        pressed && styles.sunk,
      ]}
    >
      <Icon name={icon} size={28} color={ink} />
      <Text style={[styles.keyText, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

const RUBBER_INK = '#F4EBD3';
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
  rocker: {
    flexDirection: 'row',
    minHeight: 72,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#0D0D0E',
    boxShadow: '0 6px 7px 2px rgba(0, 0, 0, 0.7)',
  },
  side: {
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sideDown: {
    backgroundColor: '#19191B',
    boxShadow: 'inset 0 4px 10px rgba(0, 0, 0, 0.8)',
  },
  sideUp: {
    backgroundColor: '#4B4B51',
    boxShadow: 'inset 0 2px 1px rgba(255, 255, 255, 0.22), inset 0 -4px 5px rgba(0, 0, 0, 0.35)',
  },
  lamp: { width: 22, height: 5, borderRadius: 3, backgroundColor: '#17171A' },
  lampOn: { backgroundColor: '#FFB52E', boxShadow: '0 0 9px 1px #ffb52e' },
  sideText: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 16,
    textAlign: 'center',
    color: RUBBER_INK,
  },
  sideTextOn: { color: '#FFC95E' },
  brand: { alignItems: 'center', paddingTop: 2 },
});
