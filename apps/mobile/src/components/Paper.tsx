import { Children, Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from '@spinema/shared';
import { Text } from './Text';

/** A cream sheet to read, its parts apart from each other. */
export function Paper({ children }: { children: ReactNode }) {
  return (
    <View style={styles.sheet}>
      {Children.toArray(children).map((part, i) => (
        <Fragment key={i}>
          {i > 0 ? <View style={styles.rule} /> : null}
          <View style={styles.part}>{part}</View>
        </Fragment>
      ))}
    </View>
  );
}

export const PaperTitle = ({ children }: { children: string }) => (
  <Text style={styles.title} accessibilityRole="header">
    {children}
  </Text>
);
export const PaperText = ({ children }: { children: ReactNode }) => (
  <Text style={styles.text}>{children}</Text>
);
/** « Ton pseudo », then the pseudo. */
export const PaperFact = ({ label, value }: { label: string; value: string }) => (
  <View accessible>
    <Text style={styles.label}>{label}</Text>
    <Text style={styles.value}>{value}</Text>
  </View>
);
export const PaperList = ({ items }: { items: string[] }) =>
  items.map((item) => (
    <View key={item} style={styles.item}>
      <View style={styles.dot} />
      <Text style={[styles.text, styles.grow]}>{item}</Text>
    </View>
  ));

const INK = theme.colors.feutre;
const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: 18,
    paddingVertical: 3,
    borderRadius: 5,
    backgroundColor: theme.colors.etiquette,
    backgroundImage: 'linear-gradient(#fbf6e6, #efe3c4)',
    boxShadow: '0 7px 11px rgba(0, 0, 0, 0.5)',
  },
  rule: { height: 2, backgroundColor: 'rgba(29, 27, 46, 0.22)' },
  part: { paddingVertical: 13, gap: 8 },
  title: { fontFamily: theme.fonts.imprime, fontSize: 19, lineHeight: 24, color: INK },
  text: { fontFamily: theme.fonts.texte, fontSize: 16, lineHeight: 23, color: INK },
  label: { fontFamily: theme.fonts.texte, fontSize: 15, lineHeight: 20, color: '#4A443C' },
  value: { fontFamily: theme.fonts.texteFort, fontSize: 18, lineHeight: 24, color: INK },
  item: { flexDirection: 'row', gap: 11 },
  dot: { width: 9, height: 9, marginTop: 7, borderRadius: 5, backgroundColor: '#A8362A' },
  grow: { flex: 1 },
});
