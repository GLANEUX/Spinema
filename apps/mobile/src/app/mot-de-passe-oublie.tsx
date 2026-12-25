import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { theme } from '@spinema/shared';
import { Empty } from '../components/Empty';
import { Field } from '../components/Field';
import { Key } from '../components/Key';
import { Logo } from '../components/Logo';
import { Note } from '../components/Memo';
import { Text } from '../components/Text';
import { Wall } from '../components/Wall';
import { authClient, scheme } from '../lib/auth';
import { attempt } from '../lib/authErrors';

const toSignIn = () => router.dismissTo('/connexion');

/**
 * Asks for a reset link. The answer is the same whether the address has an account or not,
 * so nobody can find out who is registered (PLAN.md §8).
 */
export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim().includes('@')) {
      setError('Indique l’adresse e-mail de ton compte.');
      return;
    }
    setBusy(true);
    const message = await attempt(() =>
      authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: `${scheme}://reinitialiser`,
      }),
    );
    setBusy(false);
    setError(message);
    setSent(!message);
  }

  if (sent)
    return (
      <Wall
        head={<Logo size={18} />}
        foot={<Key label="Retour à la connexion" tall onPress={toSignIn} />}
      >
        <Empty
          big
          mood="salut"
          title="C’est parti"
          text="Si tu as un compte avec cette adresse, un e-mail arrive. Le lien marche pendant 1&nbsp;heure, et une seule fois."
        />
      </Wall>
    );
  return (
    <Wall
      back={{ spoken: 'Retour à la connexion', onPress: toSignIn }}
      title={'Mot de passe oublié\u00a0?'}
    >
      <Text style={styles.text}>
        Ça arrive. Donne ton e-mail, tu recevras un lien pour en choisir un autre.
      </Text>
      <Field
        on="wall"
        label="Ton e-mail"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        onSubmitEditing={() => void submit()}
      />
      {error ? (
        <Note tone="error" on="wall">
          {error}
        </Note>
      ) : null}
      <Key label="Envoyer le lien" tall busy={busy} onPress={() => void submit()} />
    </Wall>
  );
}

const styles = StyleSheet.create({
  text: {
    fontFamily: theme.fonts.texte,
    fontSize: 18,
    lineHeight: 26,
    color: theme.colors.etiquette,
  },
});
