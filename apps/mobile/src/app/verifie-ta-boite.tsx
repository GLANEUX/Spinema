import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { theme } from '@spinema/shared';
import { Empty } from '../components/Empty';
import { Key } from '../components/Key';
import { Logo } from '../components/Logo';
import { Note } from '../components/Memo';
import { Text } from '../components/Text';
import { Wall } from '../components/Wall';
import { authClient, scheme } from '../lib/auth';
import { attempt } from '../lib/authErrors';

/** After sign-up: the account opens once the e-mail address is confirmed. */
export default function CheckInbox() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [sending, setSending] = useState(false);

  async function resend() {
    setSending(true);
    setMessage(null);
    const error = await attempt(() =>
      authClient.sendVerificationEmail({
        email: email as string,
        callbackURL: `${scheme}://connexion?verifie=1`,
      }),
    );
    setMessage(
      error
        ? { text: error, ok: false }
        : { text: 'C’est reparti, regarde tes e-mails.', ok: true },
    );
    setSending(false);
  }

  return (
    <Wall
      head={<Logo size={18} />}
      foot={
        <>
          {message ? (
            <Note tone={message.ok ? 'ok' : 'error'} on="wall">
              {message.text}
            </Note>
          ) : null}
          <Key
            label="C’est fait, je me connecte"
            tall
            onPress={() => router.replace('/connexion')}
          />
          {email ? (
            <Key
              label="Renvoyer l’e-mail"
              tall
              tone="dark"
              busy={sending}
              onPress={() => void resend()}
            />
          ) : null}
        </>
      }
    >
      <Empty
        big
        mood="pointe"
        title="Regarde tes e-mails"
        text={
          <>
            Je viens d’écrire{' '}
            {email ? (
              <>
                à <Text style={styles.strong}>{email}</Text>
              </>
            ) : (
              'à ton adresse'
            )}
            . Touche le lien dans l’e-mail pour confirmer ton adresse.
          </>
        }
      >
        <Text style={styles.small}>Rien reçu&nbsp;? Regarde dans les indésirables.</Text>
      </Empty>
    </Wall>
  );
}

const styles = StyleSheet.create({
  strong: { fontFamily: theme.fonts.texteFort },
  small: {
    textAlign: 'center',
    fontFamily: theme.fonts.texte,
    fontSize: 17,
    lineHeight: 24,
    color: theme.colors.etiquette,
  },
});
