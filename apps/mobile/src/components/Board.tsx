import { StyleSheet, View } from 'react-native';
import { theme } from '@spinema/shared';

/** The wooden board under a row of films. */
export const Board = () => <View style={styles.board} />;

const styles = StyleSheet.create({
  board: {
    height: 14,
    backgroundColor: theme.colors.boisClair,
    borderBottomWidth: 6,
    borderBottomColor: '#1F1712',
  },
});
