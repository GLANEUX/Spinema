import { StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { theme } from '@spinema/shared';
import { Page } from '../../../components/Page';
import { SwitchLine, SwitchPanel } from '../../../components/Switches';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import { setComfort, useComfort } from '../../../lib/comfort';
import { buzz, play } from '../../../lib/sound';

/** « Réglages »: four switches, each one heard, felt or seen as soon as it is turned on. */
export default function Settings() {
  const sound = useComfort('sound');
  const vibration = useComfort('vibration');
  const plain = useComfort('plain');
  const calm = useComfort('calm');
  return (
    <TabScreen
      help="moi"
      title="Réglages"
      back={{ label: 'Moi', onPress: () => router.dismissTo('/moi') }}
    >
      <Page>
        <SwitchPanel>
          <SwitchLine
            icon="son"
            label="Sons"
            text="Les clics et la fanfare de la machine"
            on={sound}
            onChange={(on) => {
              void setComfort('sound', on);
              play('clunk');
            }}
          />
          <SwitchLine
            icon="vibration"
            label="Vibrations"
            text="Quand la machine s’arrête"
            on={vibration}
            onChange={(on) => {
              void setComfort('vibration', on);
              buzz('stop');
            }}
          />
          <SwitchLine
            icon="ecriture"
            label="Écriture simple"
            text="Remplace l’écriture à la main"
            on={plain}
            onChange={(on) => void setComfort('plain', on)}
          />
          <SwitchLine
            icon="calme"
            label="Moins d’animations"
            text="Rien ne défile, le film sort tout de suite"
            on={calm}
            onChange={(on) => void setComfort('calm', on)}
          />
        </SwitchPanel>
        <Text style={styles.note}>
          Pour agrandir les textes, change la taille du texte dans les réglages de ton téléphone :
          l’app suit.
        </Text>
      </Page>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  note: {
    marginTop: 8,
    fontFamily: theme.fonts.texte,
    fontSize: 16,
    lineHeight: 23,
    color: theme.colors.etiquette,
  },
});
