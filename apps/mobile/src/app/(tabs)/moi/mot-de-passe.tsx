import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { PASSWORD_MIN_LENGTH, theme } from '@spinema/shared';
import { Empty } from '../../../components/Empty';
import { Field } from '../../../components/Field';
import { Key } from '../../../components/Key';
import { Note } from '../../../components/Memo';
import { Page } from '../../../components/Page';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import { TextLink } from '../../../components/TextLink';
import { checkPassword } from '../../../lib/accountRules';
import { authClient, scheme } from '../../../lib/auth';
import { attempt } from '../../../lib/authErrors';
import { useAccount } from '../../../lib/useAccount';

const toAccount = () => router.dismissTo('/moi/compte');

/** « Changer mon mot de passe »: the current one, then the new one twice. */
export default function ChangePassword() {
  const { email } = useAccount();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<'changed' | 'sent' | null>(null);

  const long = checkPassword(next) === null;
  const same = long && next === again;

  async function run(what: 'changed' | 'sent', call: Parameters<typeof attempt>[0]) {
    setBusy(true);
    const message = await attempt(call);
    setBusy(false);
    setError(message);
    if (!message) setDone(what);
  }

  function submit() {
    if (!current) return setError('Tape d’abord ton mot de passe actuel.');
    const invalid = checkPassword(next);
    if (invalid) return setError(`Ton nouveau mot de passe : ${invalid.toLowerCase()}`);
    if (next !== again) return setError('Les deux nouveaux mots de passe ne sont pas pareils.');
    if (next === current) return setError('C’est déjà ton mot de passe : choisis-en un autre.');
    void run('changed', () =>
      // The API signs the other phones out whatever is asked; this one keeps its session.
      authClient.changePassword({
        currentPassword: current,
        newPassword: next,
        revokeOtherSessions: true,
      }),
    );
  }

  const forgotten = () =>
    void run('sent', () =>
      authClient.requestPasswordReset({ email, redirectTo: `${scheme}://reinitialiser` }),
    );

  return (
    <TabScreen
      help="moi"
      title="Mon mot de passe"
      back={{ label: 'Mon compte', onPress: toAccount }}
    >
      <Page>
        {done ? (
          <Empty
            mood="content"
            title={done === 'changed' ? 'C’est changé' : 'Regarde tes e-mails'}
            text={
              done === 'changed'
                ? 'Tes autres appareils ont été déconnectés. Tu vas recevoir un e-mail qui le confirme.'
                : 'Un lien t’attend pour choisir un nouveau mot de passe. Il marche pendant 1 heure, une seule fois.'
            }
          >
            <Key label="Revenir à mon compte" onPress={toAccount} />
          </Empty>
        ) : (
          <>
            <Field
              on="wall"
              label="Ton mot de passe actuel"
              value={current}
              onChangeText={setCurrent}
              secret
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
            />
            <TextLink
              label="Oublié ? Recevoir un lien par e-mail"
              light
              tight
              onPress={forgotten}
            />
            <Field
              on="wall"
              label="Ton nouveau mot de passe"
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
              onSubmitEditing={submit}
            />
            <Text style={styles.text}>Par sécurité, tes autres appareils seront déconnectés.</Text>
            {error ? (
              <Note tone="error" on="wall">
                {error}
              </Note>
            ) : null}
            <Key label="Enregistrer" busy={busy} onPress={submit} />
          </>
        )}
      </Page>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  text: {
    fontFamily: theme.fonts.texte,
    fontSize: 16,
    lineHeight: 23,
    color: theme.colors.etiquette,
  },
});
