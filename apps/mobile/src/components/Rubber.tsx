import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { theme } from '@spinema/shared';
import { longestWord } from '../lib/fit';
import { useLargeText } from '../lib/useLargeText';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { Text } from './Text';

/** The keys of the remotes and of the machine: black rubber, or the big golden one. */

export type PerRow = 1 | 2 | 3 | 4 | 5;
/** Their share of the row, the rest going to the gaps. */
const BASIS = { 1: '100%', 2: '40%', 3: '26%', 4: '19%', 5: '14%' } as const;
/** With large text, fewer in a row. */
const LARGE = { 1: 1, 2: 2, 3: 2, 4: 2, 5: 3 } as const;
/** Past this, their words would not fit any more. */
const MAX_SCALE = 1.5;
/** Left and right of the words of a key. */
const SIDES = 4;

/** A set of rubber keys; its name shows above when it is not said elsewhere. */
export function RubberKeys({
  label,
  shown = false,
  choice = true,
  children,
}: {
  label: string;
  shown?: boolean;
  /** One key down at a time. */
  choice?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={styles.group}>
      {shown ? (
        <Text style={styles.print} accessibilityRole="header">
          {label}
        </Text>
      ) : null}
      <View
        style={[styles.keys, shown && styles.close]}
        accessibilityRole={choice ? 'radiogroup' : undefined}
        accessibilityLabel={choice ? label : undefined}
      >
        {children}
      </View>
    </View>
  );
}

export function RubberKey({
  label,
  spoken = label,
  hint,
  icon,
  perRow = 3,
  kind = 'radio',
  on = false,
  lit = false,
  disabled = false,
  locked = false,
  onPress,
}: {
  label: string;
  /** For TalkBack, when the key only has room for a sign or two. */
  spoken?: string;
  hint?: string;
  icon?: IconName;
  perRow?: PerRow;
  /** One among several, several at once, on and off, or a simple press. */
  kind?: 'radio' | 'checkbox' | 'togglebutton' | 'button';
  on?: boolean;
  /** A small lamp: something behind this key is set. */
  lit?: boolean;
  disabled?: boolean;
  /** Never to be pressed, and struck through. */
  locked?: boolean;
  onPress?: () => void;
}) {
  const large = useLargeText();
  const { fontScale } = useWindowDimensions();
  const size = perRow > 3 ? 15 : 16;
  const ink = on ? theme.colors.feutre : RUBBER_INK;
  const off = disabled || locked;
  return (
    <Pressable
      accessibilityRole={kind}
      accessibilityState={kind === 'button' ? { disabled: off } : { checked: on, disabled: off }}
      accessibilityLabel={spoken}
      accessibilityHint={hint}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.key,
        icon ? styles.tall : styles.short,
        {
          flexBasis: BASIS[large ? LARGE[perRow] : perRow],
          // Its longest word is never cut in two: the other keys of the row leave it their room.
          minWidth:
            Math.ceil(longestWord(label, size) * Math.min(fontScale, MAX_SCALE)) + SIDES * 2,
        },
        on ? styles.keyOn : styles.keyOff,
        pressed && styles.sunk,
        off && !on && styles.off,
      ]}
    >
      {icon ? <Icon name={icon} size={28} color={ink} /> : null}
      <Text
        style={[styles.keyText, { fontSize: size, color: ink }, locked && styles.struck]}
        maxFontSizeMultiplier={MAX_SCALE}
      >
        {label}
      </Text>
      {lit ? <View style={[styles.lamp, styles.lampOn, styles.corner]} /> : null}
    </Pressable>
  );
}

/** A long key opening another set of keys, or coming back from it. */
export function RubberBar({
  label,
  icon,
  opens = false,
  lit = false,
  onPress,
}: {
  label: string;
  icon: IconName;
  opens?: boolean;
  lit?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.key, styles.keyOff, styles.bar, pressed && styles.sunk]}
    >
      <Icon name={icon} size={26} color={RUBBER_INK} />
      <Text style={styles.barText}>{label}</Text>
      {lit ? <View style={[styles.lamp, styles.lampOn]} /> : null}
      {opens ? (
        <View style={styles.onwards}>
          <Icon name="retour" size={20} color={RUBBER_INK} />
        </View>
      ) : null}
    </Pressable>
  );
}

export interface Gold {
  label: string;
  icon?: IconName;
  hint?: string;
  disabled?: boolean;
  smaller?: boolean;
  onPress: () => void;
}
const GOLD = { icon: 30, gap: 8, sides: 8 } as const;
const goldSize = (smaller?: boolean) => (smaller ? 20 : 22);
/** The narrowest a golden key can be without cutting one of its words in two. */
export const goldRoom = ({ label, icon, smaller }: Gold, fontScale: number) =>
  Math.ceil(
    longestWord(label, goldSize(smaller), theme.fonts.imprime) * Math.min(fontScale, MAX_SCALE),
  ) +
  (icon ? GOLD.icon + GOLD.gap : 0) +
  GOLD.sides * 2;

/** The golden key: what one came to do. */
export function GoldKey({ label, icon, hint, disabled = false, smaller, onPress }: Gold) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.key,
        styles.gold,
        disabled ? styles.goldOff : styles.goldOn,
        pressed && styles.sunk,
      ]}
    >
      {icon ? (
        <Icon name={icon} size={GOLD.icon} color={disabled ? GOLD_OFF_INK : theme.colors.feutre} />
      ) : null}
      <Text
        style={[styles.goldText, { fontSize: goldSize(smaller) }, disabled && styles.goldOffText]}
        maxFontSizeMultiplier={MAX_SCALE}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** A key that tips to one side or the other, with a lamp on the side that is down. */
export function Rocker({
  label,
  shown = false,
  sides,
  second,
  onChange,
}: {
  label: string;
  shown?: boolean;
  sides: readonly [string, string];
  second: boolean;
  onChange: (second: boolean) => void;
}) {
  return (
    <View style={styles.group}>
      {shown ? (
        <Text style={styles.print} accessibilityRole="header">
          {label}
        </Text>
      ) : null}
      <View style={styles.rocker} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {sides.map((side, i) => {
          const on = second === (i === 1);
          return (
            <Pressable
              key={side}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={side}
              onPress={() => onChange(i === 1)}
              style={[styles.side, on ? styles.sideDown : styles.sideUp]}
            >
              <View style={[styles.lamp, on && styles.lampOn]} />
              <Text
                style={[styles.sideText, on && styles.sideTextOn]}
                maxFontSizeMultiplier={MAX_SCALE}
              >
                {side}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const RUBBER_INK = '#F4EBD3';
const GOLD_OFF_INK = '#B9B0A5';
/** Every light and shadow below also has a plain colour, for the phones that cannot draw them. */
const styles = StyleSheet.create({
  group: { gap: 10 },
  print: { fontFamily: theme.fonts.texteFort, fontSize: 16, color: RUBBER_INK },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: 15 },
  close: { rowGap: 12, columnGap: 10 },
  key: {
    flexGrow: 1,
    paddingHorizontal: SIDES,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tall: { minHeight: 74, borderRadius: 18 },
  short: { minHeight: 52, borderRadius: 14 },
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
  off: { opacity: 0.5 },
  sunk: { transform: [{ translateY: 3 }] },
  keyText: { fontFamily: theme.fonts.texteFort, textAlign: 'center' },
  struck: { textDecorationLine: 'line-through' },
  bar: {
    minHeight: 56,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
  },
  barText: { flex: 1, fontFamily: theme.fonts.texteFort, fontSize: 16, color: RUBBER_INK },
  onwards: { transform: [{ scaleX: -1 }] },
  gold: {
    minHeight: 74,
    borderRadius: 18,
    flexDirection: 'row',
    gap: GOLD.gap,
    paddingHorizontal: GOLD.sides,
  },
  goldOn: {
    backgroundColor: '#DDA947',
    backgroundImage: 'radial-gradient(120% 95% at 50% 8%, #ffe3a8, #e2ac48 46%, #a97b26)',
    boxShadow:
      '0 0 0 3px #0d0d0e, 0 6px 7px 2px rgba(0, 0, 0, 0.7), 0 0 24px rgba(217, 164, 65, 0.32), inset 0 2px 1px rgba(255, 255, 255, 0.8), inset 0 -5px 6px rgba(110, 70, 0, 0.5)',
  },
  goldOff: {
    backgroundColor: '#312E2B',
    backgroundImage: 'radial-gradient(120% 95% at 50% 8%, #4b4742, #312e2b 46%, #1f1d1b)',
    boxShadow: '0 0 0 3px #0d0d0e, 0 3px 4px rgba(0, 0, 0, 0.6)',
  },
  goldText: {
    flexShrink: 1,
    fontFamily: theme.fonts.imprime,
    textAlign: 'center',
    color: theme.colors.feutre,
  },
  goldOffText: { color: GOLD_OFF_INK },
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
  sideDown: { backgroundColor: '#19191B', boxShadow: 'inset 0 4px 10px rgba(0, 0, 0, 0.8)' },
  sideUp: {
    backgroundColor: '#4B4B51',
    boxShadow: 'inset 0 2px 1px rgba(255, 255, 255, 0.22), inset 0 -4px 5px rgba(0, 0, 0, 0.35)',
  },
  lamp: { width: 22, height: 5, borderRadius: 3, backgroundColor: '#17171A' },
  lampOn: { backgroundColor: '#FFB52E', boxShadow: '0 0 9px 1px #ffb52e' },
  corner: { position: 'absolute', top: 8, right: 9, width: 14 },
  sideText: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 16,
    textAlign: 'center',
    color: RUBBER_INK,
  },
  sideTextOn: { color: '#FFC95E' },
});
