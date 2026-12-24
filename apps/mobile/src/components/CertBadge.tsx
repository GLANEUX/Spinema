import { StyleSheet, Text, View } from 'react-native';
import { theme, type Certification } from '@spinema/shared';

/** Colours of the visa stickers, each with an ink that reads on it (4.5:1 at least). */
const COLOR: Record<Certification, { face: string; ink: string }> = {
  TP: { face: '#26785B', ink: '#FFFFFF' },
  '10': { face: '#4F6D9A', ink: '#FFFFFF' },
  '12': { face: '#D9A441', ink: theme.colors.feutre },
  '16': { face: '#B34A3D', ink: '#FFFFFF' },
  '18': { face: '#1A1612', ink: '#FFFFFF' },
};
const UNRATED = { face: '#6B6358', ink: '#FFFFFF' };

export const certificationLabel = (c: Certification | null) =>
  c === null ? 'Non classé' : c === 'TP' ? 'Tous publics' : `Interdit aux moins de ${c} ans`;

/** The visa sticker of the box: TP, -10, -12, -16, -18, or NC. It widens with bigger text. */
export function CertBadge({
  certification,
  size = 34,
}: {
  certification: Certification | null;
  size?: number;
}) {
  const text = certification === null ? 'NC' : certification === 'TP' ? 'TP' : `-${certification}`;
  const { face, ink } = certification ? COLOR[certification] : UNRATED;
  return (
    <View
      accessible
      accessibilityLabel={certificationLabel(certification)}
      style={[
        styles.disc,
        { minWidth: size, minHeight: size, borderRadius: size / 2, backgroundColor: face },
      ]}
    >
      <Text style={[styles.text, { fontSize: Math.max(13, size * 0.38), color: ink }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  text: { fontFamily: theme.fonts.imprime },
});
