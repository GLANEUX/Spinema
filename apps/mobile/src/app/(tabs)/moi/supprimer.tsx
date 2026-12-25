import { useState } from 'react';
import { router } from 'expo-router';
import { Field } from '../../../components/Field';
import { Page } from '../../../components/Page';
import { Paper, PaperList, PaperTitle } from '../../../components/Paper';
import { RowKey } from '../../../components/RowKey';
import { TabScreen } from '../../../components/TabScreen';
import { authClient } from '../../../lib/auth';
import { attempt } from '../../../lib/authErrors';

const toAccount = () => router.dismissTo('/moi/compte');

/** « Supprimer mon compte »: what goes away, then the password to confirm. */
export default function DeleteAccount() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (!password) return setError('Tape ton mot de passe pour confirmer.');
    setBusy(true);
    // The route guard goes back to the sign-in screen once the account is gone.
    setError(await attempt(() => authClient.deleteUser({ password })));
    setBusy(false);
  }

  return (
    <TabScreen
      help="moi"
      title="Supprimer mon compte"
      back={{ label: 'Mon compte', onPress: toAccount }}
    >
      <Page>
        <Paper>
          <>
            <PaperTitle>C’est définitif. On efface :</PaperTitle>
            <PaperList
              items={[
                'Ton pseudo, ton e-mail, ton mot de passe et ta date de naissance',
                'Tes films à voir, déjà vus et aimés',
                'Tes cartons',
              ]}
            />
          </>
        </Paper>
        <Field
          on="wall"
          label="Ton mot de passe, pour confirmer"
          value={password}
          onChangeText={setPassword}
          error={error ?? undefined}
          secret
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
        />
        <RowKey
          icon="jeter"
          label="Supprimer définitivement"
          tone="red"
          busy={busy}
          onPress={() => void remove()}
        />
        <RowKey icon="retour" label="Garder mon compte" tone="main" onPress={toAccount} />
      </Page>
    </TabScreen>
  );
}
