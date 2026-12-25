import { StyleSheet, View } from 'react-native';
import { theme } from '@spinema/shared';
import { variantLabel } from '../lib/variant';
import { Text } from './Text';

/**
 * A red tab on the left edge of non-production builds, so that none is ever mistaken for the real
 * app. It stands in the margin of the pages, where it hides nothing, and lets touches through.
 */
export function VariantRibbon() {
  if (!variantLabel) return null;
  return (
    <View pointerEvents="none" style={styles.edge}>
      <Text
        style={styles.name}
        numberOfLines={1}
        maxFontSizeMultiplier={1}
        accessibilityLabel={`Version ${variantLabel}`}
      >
        {variantLabel.toUpperCase()}
      </Text>
    </View>
  );
}

const LENGTH = 82;
const WIDTH = 13;
const styles = StyleSheet.create({
  edge: {
    position: 'absolute',
    left: 0,
    top: '46%',
    width: WIDTH,
    height: LENGTH,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: theme.colors.rouge,
  },
  name: {
    width: LENGTH,
    transform: [{ rotate: '-90deg' }],
    color: theme.colors.etiquette,
    textAlign: 'center',
    fontFamily: theme.fonts.led,
    fontSize: 10,
    lineHeight: WIDTH,
    letterSpacing: 0.8,
  },
});
