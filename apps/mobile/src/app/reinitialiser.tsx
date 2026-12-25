import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { PASSWORD_MIN_LENGTH, theme } from '@spinema/shared';
import { Empty } from '../components/Empty';
import { Field } from '../components/Field';
import { Key } from '../components/Key';
import { Logo } from '../components/Logo';
import { Note } from '../components/Memo';
import { Text } from '../components/Text';
import { Wall } from '../components/Wall';
import { checkPassword } from '../lib/accountRules';
import { authClient } from '../lib/auth';
import { attempt, authErrorMessage } from '../lib/authErrors';

const EXPIRED = authErrorMessage({ code: 'INVALID_TOKEN', status: 400 });

/**
 * Opened from the reset e-mail (`<scheme>://reinitialiser?token=…`). Outside the sign-in guard:
 * the link must work whether or not a session is open on the phone.
 */
export default function ResetPassword() {
  const params = useLocalSearchParams<{ token?: string; error?: string }>();
  const { data: session, refetch } = authClient.useSession();
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [usable, setUsable] = useState(Boolean(params.token) && !params.error);

  const long = checkPassword(next) === null;
  const same = long && next === again;

  async function submit() {
    const invalid = checkPassword(next);
    if (invalid) return setError(`Ton nouveau mot de passe : ${invalid.toLowerCase()}`);
    if (next !== again) return setError('Les deux mots de passe ne sont pas pareils.');
    setBusy(true);
    const message = await attempt(() =>
      authClient.resetPassword({ newPassword: next, token: params.token as string }),
    );
    // Every session has just been closed, this phone's too if it had one.
    if (!message && session) await refetch();
    setBusy(false);
    if (message === EXPIRED) return setUsable(false);
    setError(message);
    setDone(!message);
  }

  // Still signed in, the sign-in pages are out of reach: the app itself is behind.
  const goOn = session
    ? { label: 'Revenir à l’app', onPress: () => router.replace('/') }
    : { label: 'Me connecter', onPress: () => router.replace('/connexion') };

  if (done || !usable)
    return (
      <Wall
        head={<Logo size={18} />}
        foot={
          <>
            {!done && !session ? (
              <Key
                label="Recevoir un autre lien"
                tall
                onPress={() => router.replace('/mot-de-passe-oublie')}
              />
            ) : null}
            <Key {...goOn} tall tone={done || session ? 'big' : 'dark'} />
          </>
        }
      >
        <Empty
          big
          mood={done ? 'content' : 'cherche'}
          title={done ? 'C’est changé' : 'Ce lien ne marche plus'}
          text={
            done
              ? 'Par sécurité, tes autres appareils ont été déconnectés.'
              : 'Il a expiré, ou il a déjà servi. Demande un autre e-mail, et c’est reparti.'
          }
        />
      </Wall>
    );
  return (
    <Wall back={{ onPress: () => router.replace('/') }} title="Ton nouveau mot de passe">
      <Field
        on="wall"
        label="Nouveau mot de passe"
        value={next}
        onChangeText={setNext}
        secret
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        ok={long}
        hint={long ? 'C’est assez long.' : `${PASSWORD_MIN_LENGTH} caractères au moins.`}
      />
      <Field
        on="wall"
        label="Encore une fois"
        value={again}
        onChangeText={setAgain}
        secret
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        ok={same}
        hint={same ? 'Les deux sont pareils.' : undefined}
        onSubmitEditing={() => void submit()}
      />
      <Text style={styles.text}>Par sécurité, tes autres appareils seront déconnectés.</Text>
      {error ? (
        <Note tone="error" on="wall">
          {error}
        </Note>
      ) : null}
      <Key label="Enregistrer" tall busy={busy} onPress={() => void submit()} />
    </Wall>
  );
}

const styles = StyleSheet.create({
  text: {
    fontFamily: theme.fonts.texte,
    fontSize: 17,
    lineHeight: 24,
    color: theme.colors.etiquette,
  },
});
