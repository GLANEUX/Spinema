import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { theme } from '@spinema/shared';
import { useLargeText } from '../lib/useLargeText';
import { Icon } from './Icon';
import { Text } from './Text';
import type { IconName } from './icons';

/** The black front of an amplifier, with a switch on each line. */
export function SwitchPanel({ children }: { children: ReactNode }) {
  return (
    <View style={styles.panel}>
      {Children.toArray(children).map((line, i) => (
        <Fragment key={i}>
          {i > 0 ? <View style={styles.groove} /> : null}
          {line}
        </Fragment>
      ))}
    </View>
  );
}

/** A setting: the whole line is the switch, its lamp says on which side it is. */
export function SwitchLine({
  icon,
  label,
  text,
  on,
  onChange,
}: {
  icon: IconName;
  label: string;
  text: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const large = useLargeText();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={text}
      accessibilityState={{ checked: on }}
      onPress={() => onChange(!on)}
      style={[styles.line, large && styles.stacked]}
    >
      <View style={[styles.what, !large && styles.beside]}>
        <Icon name={icon} size={27} color={INK} />
        <View style={styles.words}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.text}>{text}</Text>
        </View>
      </View>
      <View style={styles.rocker}>
        <Side text="Non" lit={!on} />
        <Side text="Oui" lit={on} />
      </View>
    </Pressable>
  );
}

function Side({ text, lit }: { text: string; lit: boolean }) {
  return (
    <View style={[styles.side, lit ? styles.down : styles.up]}>
      <View style={[styles.lamp, lit && styles.lampOn]} />
      <Text style={[styles.sideText, lit && styles.sideOn]} maxFontSizeMultiplier={1.4}>
        {text}
      </Text>
    </View>
  );
}

const INK = '#F4EBD3';
/** Every light and shadow below also has a plain colour, for the phones that cannot draw them. */
const styles = StyleSheet.create({
  panel: {
    marginHorizontal: -4,
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: '#303034',
    backgroundImage:
      'linear-gradient(90deg, #060606 0%, #232326 4%, #38383d 22%, #303034 60%, #232326 92%, #080808 100%)',
    boxShadow:
      '0 16px 26px rgba(0, 0, 0, 0.7), inset 0 3px 3px rgba(255, 255, 255, 0.26), inset 0 -5px 8px rgba(0, 0, 0, 0.7)',
  },
  groove: {
    height: 2,
    backgroundColor: '#0B0B0C',
    boxShadow: '0 1px 0 rgba(255, 255, 255, 0.13)',
  },
  line: {
    minHeight: 86,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  what: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  beside: { flex: 1 },
  words: { flex: 1, gap: 3 },
  label: { fontFamily: theme.fonts.texteFort, fontSize: 17, lineHeight: 21, color: INK },
  text: { fontFamily: theme.fonts.texte, fontSize: 15, lineHeight: 20, color: '#D8D2C4' },
  rocker: {
    width: 118,
    minHeight: 58,
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#0D0D0E',
    boxShadow: '0 5px 6px 2px rgba(0, 0, 0, 0.65)',
  },
  side: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 4 },
  down: { backgroundColor: '#19191B', boxShadow: 'inset 0 4px 10px rgba(0, 0, 0, 0.8)' },
  up: {
    backgroundColor: '#4B4B51',
    boxShadow: 'inset 0 2px 1px rgba(255, 255, 255, 0.22), inset 0 -4px 5px rgba(0, 0, 0, 0.35)',
  },
  lamp: { width: 20, height: 5, borderRadius: 3, backgroundColor: '#17171A' },
  lampOn: { backgroundColor: '#FFB52E', boxShadow: '0 0 9px 1px #ffb52e' },
  sideText: { fontFamily: theme.fonts.texteFort, fontSize: 15, color: '#D8D2C4' },
  sideOn: { color: '#FFC95E' },
});
