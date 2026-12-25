import { StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { theme } from '@spinema/shared';
import { Key } from '../components/Key';
import { ShopFront } from '../components/ShopFront';
import { Text } from '../components/Text';
import { Wall } from '../components/Wall';

/** Where one stands signed out: in front of the video club, Bobine waving from its window. */
export default function Entrance() {
  return (
    <Wall
      foot={
        <>
          <Key label="Créer un compte" tall onPress={() => router.push('/inscription')} />
          <Key
            label="J’ai déjà un compte"
            tall
            tone="dark"
            onPress={() => router.push('/connexion')}
          />
        </>
      }
    >
      <ShopFront />
      <Text style={styles.text}>
        Tu ne sais pas quoi regarder&nbsp;? Bobine pioche un film pour toi.
      </Text>
    </Wall>
  );
}

const styles = StyleSheet.create({
  text: {
    marginVertical: 'auto',
    paddingHorizontal: 12,
    paddingVertical: 6,
    textAlign: 'center',
    fontFamily: theme.fonts.texte,
    fontSize: 19,
    lineHeight: 27,
    color: theme.colors.etiquette,
  },
});
