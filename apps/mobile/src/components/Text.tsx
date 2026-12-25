import type { Ref } from 'react';
import {
  StyleSheet,
  Text as NativeText,
  type StyleProp,
  type TextInstance,
  type TextProps,
  type TextStyle,
} from 'react-native';
import { theme } from '@spinema/shared';
import { useComfort } from '../lib/comfort';

/** The fonts of the charte that ask for an effort, and the size of the plain one beside them. */
const DRAWN: Partial<Record<string, number>> = {
  [theme.fonts.feutre]: 1,
  [theme.fonts.imprime]: 1,
  // Tall and thin: the same size in print would be much bigger.
  [theme.fonts.main]: 0.85,
};

/** The style with « Écriture simple » on: print instead of handwriting and heavy italics. */
export function inPrint(style: StyleProp<TextStyle>): TextStyle | undefined {
  const flat = StyleSheet.flatten(style) as TextStyle | undefined;
  const scale = flat?.fontFamily ? DRAWN[flat.fontFamily] : undefined;
  if (!flat || !scale) return flat;
  return {
    ...flat,
    fontFamily: theme.fonts.texteFort,
    ...(flat.fontSize ? { fontSize: Math.round(flat.fontSize * scale) } : null),
  };
}

/** Every text of the app goes through here, so that « Écriture simple » changes them all. */
export function Text({ style, ...props }: TextProps & { ref?: Ref<TextInstance> }) {
  const plain = useComfort('plain');
  return <NativeText {...props} style={plain ? inPrint(style) : style} />;
}
