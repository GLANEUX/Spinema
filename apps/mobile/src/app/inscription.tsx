import { useEffect, useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';
import { router } from 'expo-router';
import { PASSWORD_MIN_LENGTH } from '@spinema/shared';
import { Key } from '../components/Key';
import { Field } from '../components/Field';
import { BirthDateField } from '../components/BirthDateField';
import { Memo, Note } from '../components/Memo';
import { TextLink } from '../components/TextLink';
import { Wall } from '../components/Wall';
import { authClient, scheme } from '../lib/auth';
import { attempt } from '../lib/authErrors';
import { checkSignUp, toIsoDate, type BirthDate, type SignUpErrors } from '../lib/accountRules';

type Name = keyof SignUpErrors;
type Pseudo = 'idle' | 'checking' | 'free' | 'taken';

/** Time without typing before the pseudo is checked with the API. */
const PSEUDO_CHECK_DELAY = 500;

/**
 * Sign-up: e-mail, pseudo, birth date (15 years minimum), password of 12 characters or more.
 * A field shows its error once left, never while it is being typed, and the error goes away as
 * soon as it is fixed. The pseudo is checked with the API after a pause: it must be unique.
 */
export default function SignUp() {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [birth, setBirth] = useState<BirthDate>({ day: '', month: '', year: '' });
  const [left, setLeft] = useState<Partial<Record<Name, boolean>>>({});
  const [pseudo, setPseudo] = useState<Pseudo>('idle');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const usernameRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const values = { email, username, password, birth };
  const checked = checkSignUp(values);
  const errors: SignUpErrors = { ...checked };
  if (pseudo === 'taken' && !errors.username) errors.username = 'Ce pseudo est déjà pris.';
  const shown = (name: Name) => (left[name] ? errors[name] : undefined);
  const leave = (name: Name) => setLeft((l) => (l[name] ? l : { ...l, [name]: true }));

  // Pseudo availability, after a pause in typing and only for a well-formed pseudo.
  const pseudoFormatError = checked.username;
  useEffect(() => {
    const wanted = username.trim();
    if (!wanted || pseudoFormatError) {
      setPseudo('idle');
      return;
    }
    setPseudo('checking');
    let current = true;
    const timer = setTimeout(() => {
      authClient
        .isUsernameAvailable({ username: wanted })
        .then((res) => {
          if (current)
            setPseudo(res.data?.available === false ? 'taken' : res.data ? 'free' : 'idle');
        })
        // Offline or limited: say nothing now, the sign-up itself will tell.
        .catch(() => current && setPseudo('idle'));
    }, PSEUDO_CHECK_DELAY);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [username, pseudoFormatError]);

  async function submit() {
    setLeft({ email: true, username: true, password: true, birth: true });
    setError(null);
    if (Object.keys(errors).length > 0) return;
    setBusy(true);
    let signedIn = false;
    const message = await attempt(async () => {
      const result = await authClient.signUp.email({
        email: email.trim(),
        password,
        name: username.trim(),
        username: username.trim(),
        birthDate: toIsoDate(birth) as string,
        callbackURL: `${scheme}://connexion?verifie=1`,
      });
      signedIn = Boolean(result?.data && 'token' in result.data && result.data.token);
      return result;
    });
    setBusy(false);
    if (message) {
      setError(message);
      return;
    }
    // Without e-mail verification (staging), the session is already open: the guard takes over.
    if (!signedIn) {
      router.replace({ pathname: '/verifie-ta-boite', params: { email: email.trim() } });
    }
  }

  const missing = Math.max(0, PASSWORD_MIN_LENGTH - password.length);
  const pseudoHint =
    pseudo === 'checking'
      ? 'Je regarde s’il est libre…'
      : pseudo === 'free'
        ? 'Il est libre, et il ne sera qu’à toi.'
        : 'Il est unique : 3 à 20 lettres, chiffres, _ . ou -.';

  return (
    <Wall>
      <TextLink
        label="Déjà un compte ? Je me connecte"
        light
        onPress={() => router.replace('/connexion')}
      />
      <Memo title="Carte de membre">
        <Field
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          onBlur={() => leave('email')}
          error={shown('email')}
          ok={!errors.email}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => usernameRef.current?.focus()}
        />
        <Field
          ref={usernameRef}
          label="Pseudo"
          value={username}
          onChangeText={setUsername}
          onBlur={() => leave('username')}
          error={pseudo === 'taken' ? errors.username : shown('username')}
          ok={pseudo === 'free' && !errors.username}
          hint={pseudoHint}
          autoCapitalize="none"
          autoComplete="username-new"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <BirthDateField
          value={birth}
          onChange={setBirth}
          onDone={() => leave('birth')}
          error={shown('birth')}
          ok={!errors.birth}
          hint="Sert à masquer les films interdits à ton âge. Elle reste privée : personne d’autre ne la voit."
        />
        <Field
          ref={passwordRef}
          label="Mot de passe"
          value={password}
          onChangeText={setPassword}
          onBlur={() => leave('password')}
          error={shown('password')}
          ok={!errors.password}
          hint={
            missing > 0
              ? `Encore ${missing} caractère${missing > 1 ? 's' : ''}. Une petite phrase, c’est le plus simple à retenir.`
              : 'C’est assez long.'
          }
          secret
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
        />
        {error && <Note tone="error">{error}</Note>}
      </Memo>
      <Key label="Créer mon compte" onPress={() => void submit()} busy={busy} />
    </Wall>
  );
}
