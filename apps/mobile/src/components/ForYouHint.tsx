import { StyleSheet, View } from 'react-native';
import { theme } from '@spinema/shared';
import { useLargeText } from '../lib/useLargeText';
import { Bobine } from './Bobine';
import { Text } from './Text';

const NUMBERS = ['', 'un film', 'deux films', 'trois films'];
/** What « Pour toi » is waiting for. */
export const forYouText = (missing: number) =>
  missing === 0
    ? 'Rien à te conseiller pour l’instant. Ajoute d’autres films à voir, et je chercherai encore.'
    : missing >= 3
      ? 'Touche le + sur trois films qui te tentent, et je remplis ce rayon.'
      : `Encore ${NUMBERS[missing]} à ajouter, et je remplis ce rayon.`;

/** « Pour toi » before it knows my tastes: Bobine stands on its board and says how to start. */
export function ForYouHint({ missing }: { missing: number }) {
  const large = useLargeText();
  return (
    <View style={[styles.board, large && styles.stacked]}>
      {large ? null : <Bobine mood="pointe" size={146} />}
      <View style={[styles.bubble, !large && styles.beside]}>
        {large ? null : <View style={styles.tail} />}
        <Text style={styles.text}>{forYouText(missing)}</Text>
      </View>
      {large ? <Bobine mood="pointe" size={146} /> : null}
    </View>
  );
}

const PAPER = '#F7F2E6';
const styles = StyleSheet.create({
  board: {
    minHeight: 146,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    paddingLeft: 12,
    paddingRight: 18,
  },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  bubble: {
    paddingHorizontal: 15,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: PAPER,
  },
  beside: { flex: 1, marginBottom: 22 },
  tail: {
    position: 'absolute',
    left: -10,
    bottom: 24,
    borderTopWidth: 8,
    borderBottomWidth: 8,
    borderRightWidth: 12,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderRightColor: PAPER,
  },
  text: {
    fontFamily: theme.fonts.texte,
    fontSize: 17,
    lineHeight: 23,
    color: theme.colors.feutre,
  },
});
