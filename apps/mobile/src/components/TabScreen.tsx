import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import { Icon } from './Icon';
import { Logo } from './Logo';

/** A tab on the video club wall: logo, handwritten page title and its line under it. */
export function TabScreen({
  title,
  subtitle,
  back,
  children,
}: {
  title: string;
  subtitle?: string;
  /** A page opened from a tab: the way back replaces the logo. */
  back?: { label: string; onPress: () => void };
  children: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.wall} edges={['top', 'left', 'right']}>
      <View style={styles.head}>
        {back ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Retour à ${back.label}`}
            onPress={back.onPress}
            style={styles.back}
          >
            <Icon name="retour" size={20} />
            <Text style={styles.backText}>{back.label}</Text>
          </Pressable>
        ) : (
          <Logo size={18} />
        )}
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
  subtitle: { fontFamily: theme.fonts.texte, fontSize: 16, lineHeight: 22, color: '#C9BEB0' },
  back: {
    alignSelf: 'flex-start',
    minHeight: theme.touche.zoneMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 10,
    paddingRight: 16,
    borderRadius: theme.touche.zoneMin / 2,
    backgroundColor: '#4A3A2F',
  },
  backText: { fontFamily: theme.fonts.texteFort, fontSize: 16, color: c.etiquette },
});
