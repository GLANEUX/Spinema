import { useState } from 'react';
import { Image, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { theme, tmdbImage, type WatchKind, type WatchOffer } from '@spinema/shared';
import { longestWord } from '../lib/fit';
import { listOf } from '../lib/format';
import { useLargeText } from '../lib/useLargeText';
import { Text } from './Text';

const KINDS: Record<WatchKind, string> = {
  abonnement: 'abonnement',
  gratuit: 'gratuit',
  pub: 'gratuit avec pub',
  location: 'location',
  achat: 'achat',
};
const kindsOf = (offer: WatchOffer) => {
  const text = listOf(offer.kinds.map((k) => KINDS[k])).replace(' et ', ' ou ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Shown at once: two rows of two. */
const FIRST = 4;

/** « Où le regarder »: the platforms of a film in France. JustWatch must always be named. */
export function WatchList({ offers }: { offers: WatchOffer[] }) {
  const [all, setAll] = useState(false);
  const large = useLargeText();
  const { fontScale } = useWindowDimensions();
  // One more is shown rather than a key to see one more.
  const shown = all || offers.length <= FIRST + 1 ? offers : offers.slice(0, FIRST);
  // Two in a row while their longest word fits there.
  const word = Math.max(...shown.map((o) => longestWord(`${o.name} ${kindsOf(o)}`, 15)));
  const minWidth = Math.ceil(word * fontScale) + LOGO + LOGO_GAP;
  return (
    <>
      {offers.length === 0 ? (
        <Text style={styles.none}>Sur aucune plateforme en France pour l’instant.</Text>
      ) : (
        <View style={styles.offers}>
          {shown.map((offer) => (
            <View
              key={offer.id}
              style={[styles.offer, large ? styles.alone : { minWidth }]}
              accessible
            >
              <View style={styles.logo}>
                {offer.logoPath ? (
                  <Image
                    source={{ uri: tmdbImage(offer.logoPath, 'w92') }}
                    style={StyleSheet.absoluteFill}
                    accessibilityIgnoresInvertColors
                  />
                ) : (
                  <Text style={styles.initial}>{offer.name.charAt(0)}</Text>
                )}
              </View>
              <View style={styles.words}>
                <Text style={styles.name}>{offer.name}</Text>
                <Text style={styles.kinds}>{kindsOf(offer)}</Text>
              </View>
            </View>
          ))}
        </View>
      )}
      {shown.length < offers.length ? (
        <Pressable accessibilityRole="button" onPress={() => setAll(true)} style={styles.more}>
          <Text style={styles.moreText}>
            Voir les {offers.length - shown.length} autres plateformes
          </Text>
        </Pressable>
      ) : null}
      <Text style={styles.source}>Source : JustWatch</Text>
    </>
  );
}

const SOFT = '#4A443C';
const LOGO = 42;
const LOGO_GAP = 9;
const styles = StyleSheet.create({
  none: { fontFamily: theme.fonts.texte, fontSize: 16, lineHeight: 22, color: theme.colors.feutre },
  offers: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 12 },
  offer: {
    flexGrow: 1,
    flexBasis: '46%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: LOGO_GAP,
  },
  alone: { flexBasis: '100%' },
  logo: {
    width: LOGO,
    height: LOGO,
    borderRadius: 9,
    overflow: 'hidden',
    backgroundColor: '#2F5F5C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontFamily: theme.fonts.imprime, fontSize: 18, color: '#FFFFFF' },
  words: { flex: 1 },
  name: { fontFamily: theme.fonts.texteFort, fontSize: 15, color: theme.colors.feutre },
  kinds: { fontFamily: theme.fonts.texte, fontSize: 14, color: SOFT },
  more: { alignSelf: 'flex-start', minHeight: theme.touche.zoneMin, justifyContent: 'center' },
  moreText: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 16,
    color: theme.colors.feutre,
    textDecorationLine: 'underline',
  },
  source: { fontFamily: theme.fonts.texte, fontSize: 14, color: SOFT },
});
