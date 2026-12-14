import { StyleSheet, Text, View } from 'react-native';
import type { Certification } from '@spinema/shared';

/** Colours of the visa discs (mockup, CERT_COLOR); grey for an unrated film. */
const COLOR: Record<Certification, string> = {
  TP: '#2E8A6A',
  '10': '#4F6D9A',
  '12': '#D9A441',
  '16': '#C4574A',
  '18': '#1A1612',
};

export const certificationLabel = (c: Certification | null) =>
  c === null ? 'Non classé' : c === 'TP' ? 'Tous publics' : `Interdit aux moins de ${c} ans`;

/** The round visa sticker of the box: TP, -10, -12, -16, -18, or NC. */
export function CertBadge({
  certification,
  size = 34,
}: {
  certification: Certification | null;
  size?: number;
}) {
  const text = certification === null ? 'NC' : certification === 'TP' ? 'TP' : `-${certification}`;
  return (
    <View
      accessible
      accessibilityLabel={certificationLabel(certification)}
      style={[
        styles.disc,
        { width: size, height: size, borderRadius: size / 2 },
        { backgroundColor: certification ? COLOR[certification] : '#8A8174' },
      ]}
    >
      <Text style={[styles.text, { fontSize: size * 0.36 }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: 'Archivo_900Black_Italic', color: '#FFFFFF' },
});
