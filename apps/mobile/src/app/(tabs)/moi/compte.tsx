import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { theme } from '@spinema/shared';
import { Note } from '../../../components/Memo';
import { Page } from '../../../components/Page';
import { Paper, PaperFact } from '../../../components/Paper';
import { RowKey } from '../../../components/RowKey';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import { authClient } from '../../../lib/auth';
import { attempt } from '../../../lib/authErrors';
import { useAccount } from '../../../lib/useAccount';

/** « Mon compte »: who I am here, my password, and the ways out. */
export default function Account() {
  const { name, email } = useAccount();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    // The route guard goes back to the sign-in screen once the session is gone.
    setError(await attempt(() => authClient.signOut()));
    setBusy(false);
  }

  return (
    <TabScreen
      help="moi"
      title="Mon compte"
      back={{ label: 'Moi', onPress: () => router.dismissTo('/moi') }}
    >
      <Page>
        <Paper>
          <PaperFact label="Ton pseudo" value={name} />
          <PaperFact label="Ton e-mail" value={email} />
        </Paper>
        {error ? (
          <Note tone="error" on="wall">
            {error}
          </Note>
        ) : null}
        <RowKey
          icon="cadenas"
          label="Changer mon mot de passe"
          onPress={() => router.navigate('/moi/mot-de-passe')}
        />
        <RowKey icon="partir" label="Me déconnecter" busy={busy} onPress={() => void signOut()} />
        <View style={styles.leave}>
          <Text style={styles.text}>Tu veux partir pour de bon&nbsp;?</Text>
          <RowKey
            icon="jeter"
            label="Supprimer mon compte"
            tone="outline"
            onPress={() => router.navigate('/moi/supprimer')}
          />
        </View>
      </Page>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  leave: { marginTop: 26, gap: 10 },
  text: {
    fontFamily: theme.fonts.texte,
    fontSize: 17,
    lineHeight: 24,
    color: theme.colors.etiquette,
  },
});
