import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import { variantLabel } from '../lib/variant';
import { Text } from './Text';

/**
 * Diagonal band in the top right corner on non-production builds (like Flutter's debug banner),
 * so préprod is never mistaken for the real app. It lets touches through.
 */
export function VariantRibbon() {
  const insets = useSafeAreaInsets();
  if (!variantLabel) return null;
  return (
    <View pointerEvents="none" style={[styles.corner, { top: insets.top }]}>
      <Text style={styles.band} accessibilityLabel={`Version ${variantLabel}`}>
        {variantLabel.toUpperCase()}
      </Text>
    </View>
  );
}

const SIZE = 84;
const styles = StyleSheet.create({
  corner: { position: 'absolute', right: 0, width: SIZE, height: SIZE, overflow: 'hidden' },
  band: {
    position: 'absolute',
    top: 16,
    right: -30,
    width: 120,
    paddingVertical: 3,
    transform: [{ rotate: '45deg' }],
    backgroundColor: theme.colors.rouge,
    color: theme.colors.etiquette,
    textAlign: 'center',
    fontFamily: theme.fonts.led,
    fontSize: 11,
    letterSpacing: 1,
  },
});
