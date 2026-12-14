import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import { Logo } from './Logo';

/** A tab on the video club wall: logo, handwritten page title and its line under it. */
export function TabScreen({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.wall} edges={['top', 'left', 'right']}>
      <View style={styles.head}>
        <Logo size={18} />
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {children}
    </SafeAreaView>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  wall: { flex: 1, backgroundColor: c.mur },
  head: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, gap: 4 },
  title: {
    fontFamily: theme.fonts.feutre,
    fontSize: 28,
    lineHeight: 32,
    color: c.etiquette,
    marginTop: 8,
  },
  subtitle: { fontFamily: theme.fonts.main, fontSize: 19, lineHeight: 22, color: c.poussiere },
});
