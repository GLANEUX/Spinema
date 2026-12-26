import type { Ref } from 'react';
import { StyleSheet, View, type TextInstance } from 'react-native';
import { theme } from '@spinema/shared';
import { Text } from './Text';

/** A lit sign of the video club, hung over its shelf; `page` for the title of an open shelf. */
export function Sign({
  children,
  page = false,
  ref,
}: {
  children: string;
  page?: boolean;
  /** Its words. */
  ref?: Ref<TextInstance>;
}) {
  return (
    <View style={styles.hung}>
      <View style={[styles.rod, { left: 24 }]} />
      <View style={[styles.rod, { right: 24 }]} />
      <View style={styles.sign}>
        <Text
          ref={ref}
          style={[styles.name, page && styles.page]}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.6}
        >
          {children}
        </Text>
      </View>
    </View>
  );
}

/** Lights and shadows also have a plain colour, for the phones that cannot draw them. */
const styles = StyleSheet.create({
  hung: { flexShrink: 1, alignSelf: 'flex-start', paddingTop: 11 },
  rod: {
    position: 'absolute',
    top: 0,
    width: 5,
    height: 14,
    borderRadius: 2,
    backgroundColor: '#A39C91',
    backgroundImage: 'linear-gradient(90deg, #6b655c, #e4dfd6 45%, #6b655c)',
  },
  sign: {
    minHeight: 46,
    justifyContent: 'center',
    paddingHorizontal: 17,
    paddingVertical: 5,
    borderWidth: 3,
    borderColor: '#8B8178',
    borderRadius: 6,
    backgroundColor: '#FBEDC6',
    backgroundImage: 'radial-gradient(120% 140% at 50% 40%, #fffef7, #fbedc6 70%, #ecd49a)',
    boxShadow: '0 0 26px rgba(255, 236, 180, 0.42), 0 5px 8px rgba(0, 0, 0, 0.5)',
  },
  name: { fontFamily: theme.fonts.imprime, fontSize: 19, color: theme.colors.feutre },
  page: { fontSize: 23 },
});
