import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@spinema/shared';
import { labelColor } from './Jaquette';

/**
 * A storage box (mockup « box »): a handwritten label, the tops of a few cassettes peeking out,
 * the number of films.
 */
export function Carton({
  label,
  tmdbIds = [],
  tilt = -2,
  onPress,
}: {
  label: string;
  tmdbIds?: number[];
  tilt?: number;
  onPress: () => void;
}) {
  const count = tmdbIds.length;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${count} film${count > 1 ? 's' : ''}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.box,
        styles.cardboard,
        { transform: [{ rotate: `${tilt}deg` }, { translateY: pressed ? 2 : 0 }] },
      ]}
    >
      <View style={styles.peek}>
        {tmdbIds.slice(0, 4).map((id) => (
          <View key={id} style={[styles.cassette, { backgroundColor: labelColor(id) }]} />
        ))}
      </View>
      <View style={styles.lid} />
      <View style={styles.tape} />
      <Text style={styles.label} numberOfLines={3}>
        {label}
      </Text>
      <Text style={styles.count}>{`${count} film${count > 1 ? 's' : ''}`}</Text>
    </Pressable>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  box: {
    minHeight: 100,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingTop: 22,
    paddingBottom: 8,
  },
  cardboard: {
    backgroundColor: c.carton,
    elevation: 7,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 8 },
  },
  lid: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 15,
    backgroundColor: '#C9A172',
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(0, 0, 0, 0.15)',
  },
  tape: {
    position: 'absolute',
    left: '44%',
    width: '12%',
    top: 0,
    height: 38,
    backgroundColor: c.scotch,
    opacity: 0.85,
  },
  peek: { position: 'absolute', left: 10, top: -14, flexDirection: 'row', gap: 3 },
  cassette: {
    width: 13,
    height: 28,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    borderWidth: 2,
    borderColor: '#1F1C1B',
  },
  label: {
    fontFamily: theme.fonts.feutre,
    fontSize: 16,
    lineHeight: 18,
    color: c.feutre,
    textAlign: 'center',
    zIndex: 1,
  },
  count: { fontFamily: theme.fonts.texte, fontSize: 15, color: c.feutre },
});
