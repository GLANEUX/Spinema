import type { ReactNode } from 'react';
import { StyleSheet, View, type TextInstance } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import { useReadFirst } from '../lib/useReadFirst';
import { BackKey, TITLE_SCALE } from './TabScreen';
import { Text } from './Text';

/**
 * A page of its own on the video club wall, without the tabs. The field being filled always
 * scrolls above the keyboard; `foot` stays at the bottom when there is room.
 */
export function Wall({
  head,
  back,
  aside,
  title,
  spoken,
  children,
  foot,
}: {
  /** At the top left, when there is no way back. */
  head?: ReactNode;
  back?: { label?: string; spoken?: string; onPress: () => void };
  /** At the top right. */
  aside?: ReactNode;
  title?: string;
  /** What TalkBack reads for the title, first of all, when it says more. */
  spoken?: string;
  children: ReactNode;
  foot?: ReactNode;
}) {
  const name = useReadFirst<TextInstance>(title ?? null);
  return (
    <SafeAreaView style={styles.wall}>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        {head || back || aside ? (
          <View style={styles.head}>
            {back ? <BackKey label="Retour" spoken="Retour" {...back} /> : (head ?? <View />)}
            {aside}
          </View>
        ) : null}
        {title ? (
          <Text
            ref={name}
            style={styles.title}
            accessibilityRole="header"
            accessibilityLabel={spoken}
            maxFontSizeMultiplier={TITLE_SCALE}
          >
            {title}
          </Text>
        ) : null}
        {children}
        {foot ? <View style={styles.foot}>{foot}</View> : null}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wall: { flex: 1, backgroundColor: theme.colors.mur },
  page: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    gap: 15,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 22,
  },
  head: {
    minHeight: theme.touche.zoneMin,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    fontFamily: theme.fonts.feutre,
    fontSize: 28,
    lineHeight: 33,
    color: theme.colors.etiquette,
  },
  foot: { marginTop: 'auto', paddingTop: 6, gap: 12 },
});
