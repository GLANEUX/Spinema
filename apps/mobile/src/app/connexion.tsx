import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { theme } from '@spinema/shared';
import { Field } from '../components/Field';
import { Key } from '../components/Key';
import { Note } from '../components/Memo';
import { Text } from '../components/Text';
import { TextLink } from '../components/TextLink';
import { Wall } from '../components/Wall';
import { authClient } from '../lib/auth';
import { WRONG_CREDENTIALS, attempt } from '../lib/authErrors';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/entree'));

/** Sign-in with e-mail or pseudo (docs/comptes.md). The route guard opens the app once signed in. */
export default function SignIn() {
  const { verifie } = useLocalSearchParams<{ verifie?: string }>();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const id = identifier.trim();
    if (!id || !password) {
      setError('Remplis ton e-mail (ou ton pseudo) et ton mot de passe.');
      return;
    }
    setBusy(true);
    setError(
      await attempt(() =>
        id.includes('@')
          ? authClient.signIn.email({ email: id, password })
          : authClient.signIn.username({ username: id, password }),
      ),
    );
    setBusy(false);
  }

  const wrong = error === WRONG_CREDENTIALS;
  return (
    <Wall
      back={{ onPress: leave }}
      title={'Te revoilà\u00a0!'}
      foot={
        <View style={styles.newcomer}>
          <Text style={styles.text}>Pas encore de compte&nbsp;?</Text>
          <TextLink label="En créer un" light onPress={() => router.replace('/inscription')} />
        </View>
      }
    >
      {verifie === '1' ? (
        <Note tone="ok" on="wall">
          Ton e-mail est confirmé, tu peux te connecter.
        </Note>
      ) : null}
      <Field
        on="wall"
        label="Ton e-mail ou ton pseudo"
        value={identifier}
        onChangeText={setIdentifier}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="username"
        textContentType="username"
      />
      <Field
        on="wall"
        label="Ton mot de passe"
        value={password}
        onChangeText={setPassword}
        error={wrong ? error : undefined}
        secret
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={() => void submit()}
      />
      <TextLink
        label="Mot de passe oublié ?"
        light
        tight
        onPress={() => router.push('/mot-de-passe-oublie')}
      />
      {error && !wrong ? (
        <Note tone="error" on="wall">
          {error}
        </Note>
      ) : null}
      <Key label="Entrer" tall busy={busy} onPress={() => void submit()} />
    </Wall>
  );
}

const styles = StyleSheet.create({
  newcomer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 6,
  },
  text: { fontFamily: theme.fonts.texte, fontSize: 17, color: theme.colors.etiquette },
});
