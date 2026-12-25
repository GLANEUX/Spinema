import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { Sign } from './Sign';
import { Text } from './Text';

/** A tab on the video club wall: logo, handwritten page title and its line under it. */
export function TabScreen({
  title,
  subtitle,
  sign = false,
  back,
  children,
}: {
  title: string;
  /** An open shelf of the video club: its title is its lit sign. */
  sign?: boolean;
  subtitle?: string;
  /** A page opened from a tab: the way back replaces the logo. */
  back?: { label: string; spoken?: string; onPress: () => void };
  children: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.wall} edges={['top', 'left', 'right']}>
      <View style={styles.head}>
        {back ? <BackKey {...back} /> : <Logo size={18} />}
        {sign ? (
          <View style={styles.sign}>
            <Sign page>{title}</Sign>
          </View>
        ) : (
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
        )}
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {children}
    </SafeAreaView>
  );
}

/** The way back of a page opened from another. */
export function BackKey({
  label,
  spoken = `Retour à ${label}`,
  onPress,
}: {
  label: string;
  /** For TalkBack, when the label is not the page one goes back to. */
  spoken?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
      style={styles.back}
    >
      <Icon name="retour" size={20} />
      <Text style={styles.backText}>{label}</Text>
    </Pressable>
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
  sign: { marginTop: 6 },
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
