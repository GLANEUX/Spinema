import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type TextInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import type { HelpTopic } from '../lib/help';
import { useReadFirst } from '../lib/useReadFirst';
import { HelpKey } from './HelpKey';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { Sign } from './Sign';
import { Text } from './Text';

/**
 * A tab on the video club wall: logo, Bobine who explains the page, handwritten title and its line
 * under it.
 */
export function TabScreen({
  title,
  subtitle,
  sign = false,
  back,
  help,
  children,
}: {
  title: string;
  /** An open shelf of the video club: its title is its lit sign. */
  sign?: boolean;
  subtitle?: string;
  /** A page opened from a tab: the way back replaces the logo. */
  back?: { label: string; spoken?: string; onPress: () => void };
  /** What Bobine explains here, if anything. */
  help?: HelpTopic;
  children: ReactNode;
}) {
  // A page says its name once, when it opens: later, the machine tells of its film instead. A tab
  // is already named by its key.
  const [opened] = useState(Boolean(back));
  const name = useReadFirst<TextInstance>(opened ? 'opened' : null);
  return (
    <SafeAreaView style={styles.wall} edges={['top', 'left', 'right']}>
      <View style={styles.head}>
        <View style={styles.top}>
          {back ? <BackKey {...back} /> : <Logo size={18} />}
          {help ? <HelpKey topic={help} /> : null}
        </View>
        {sign ? (
          <Sign page ref={name}>
            {title}
          </Sign>
        ) : (
          <Text
            ref={name}
            style={styles.title}
            accessibilityRole="header"
            maxFontSizeMultiplier={TITLE_SCALE}
          >
            {title}
          </Text>
        )}
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {children}
    </SafeAreaView>
  );
}

/** Titles are already large: past this, their long words would be cut in two. */
export const TITLE_SCALE = 1.6;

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
  },
  top: {
    minHeight: theme.touche.zoneMin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  subtitle: { fontFamily: theme.fonts.texte, fontSize: 16, lineHeight: 22, color: '#C9BEB0' },
  back: {
    flexShrink: 1,
    minHeight: theme.touche.zoneMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 10,
    paddingRight: 16,
    borderRadius: theme.touche.zoneMin / 2,
    backgroundColor: '#4A3A2F',
  },
  backText: { flexShrink: 1, fontFamily: theme.fonts.texteFort, fontSize: 16, color: c.etiquette },
});
