import { useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View, type TextInputInstance } from 'react-native';
import { router } from 'expo-router';
import { PASSWORD_MIN_LENGTH, theme } from '@spinema/shared';
import { BirthDateField } from '../components/BirthDateField';
import { Cassette } from '../components/Cassette';
import { Field } from '../components/Field';
import { Key } from '../components/Key';
import { Note } from '../components/Memo';
import { Text } from '../components/Text';
import { Wall } from '../components/Wall';
import { checkSignUp, toIsoDate, type BirthDate, type SignUpErrors } from '../lib/accountRules';
import { authClient, scheme } from '../lib/auth';
import { attempt } from '../lib/authErrors';
import { expectWelcome, welcomeSeen } from '../lib/guide';

type Name = keyof SignUpErrors;
type Pseudo = 'idle' | 'checking' | 'free' | 'taken';

/** Time without typing before the pseudo is checked with the API. */
const PSEUDO_CHECK_DELAY = 500;

const leavePage = () => (router.canGoBack() ? router.back() : router.replace('/entree'));

/**
 * Sign-up in two steps: pseudo and birth date (15 years minimum), then e-mail and password (12
 * characters or more). The pseudo writes itself on the cassette that will be « Moi ».
 * A field shows its error once left, never while it is being typed, and the error goes away as
 * soon as it is fixed. The pseudo is checked with the API after a pause: it must be unique.
 */
export default function SignUp() {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [birth, setBirth] = useState<BirthDate>({ day: '', month: '', year: '' });
  const [left, setLeft] = useState<Partial<Record<Name, boolean>>>({});
  const [pseudo, setPseudo] = useState<Pseudo>('idle');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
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
    // Late, it does not take back what the sign-up itself just answered.
    const tell = (answer: Pseudo) => {
      if (current) setPseudo((known) => (known === 'taken' ? known : answer));
    };
    const timer = setTimeout(() => {
      authClient
        .isUsernameAvailable({ username: wanted })
        .then((res) => tell(res.data?.available === false ? 'taken' : res.data ? 'free' : 'idle'))
        // Offline or limited: say nothing now, the sign-up itself will tell.
        .catch(() => tell('idle'));
    }, PSEUDO_CHECK_DELAY);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [username, pseudoFormatError]);

  // The phone's back key goes back one step before it leaves the page.
  useEffect(() => {
    if (step === 1) return;
    const key = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep(1);
      return true;
    });
    return () => key.remove();
  }, [step]);

  function goOn() {
    setLeft((l) => ({ ...l, username: true, birth: true }));
    setError(null);
    if (!errors.username && !errors.birth) setStep(2);
  }

  async function submit() {
    setLeft({ email: true, username: true, password: true, birth: true });
    setError(null);
    // The pseudo may have turned out to be taken since the first step.
    if (errors.username || errors.birth) return setStep(1);
    if (Object.keys(errors).length > 0) return;
    setBusy(true);
    let signedIn = false;
    let taken = false;
    // Before the call: with its answer, the app may open at once.
    void expectWelcome(email);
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
      taken = result?.error?.code === 'USERNAME_IS_ALREADY_TAKEN';
      return result;
    });
    setBusy(false);
    if (message) {
      void welcomeSeen();
      if (taken) {
        setPseudo('taken');
        setStep(1);
      } else setError(message);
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

  const steps = <Text style={styles.step}>Étape {step} sur 2</Text>;
  const alert = error ? (
    <Note tone="error" on="wall">
      {error}
    </Note>
  ) : null;

  if (step === 1)
    return (
      <Wall
        key="1"
        back={{ onPress: leavePage }}
        aside={steps}
        title={'On fait connaissance\u00a0?'}
        spoken="Étape 1 sur 2, on fait connaissance ?"
        foot={<Key label="Continuer" tall onPress={goOn} />}
      >
        {/* A drawing of what is typed below: TalkBack reads the field. */}
        <View importantForAccessibility="no-hide-descendants">
          <Cassette
            name={username.trim() || 'Ton pseudo ici'}
            line={username.trim() ? 'Ta cassette est à ton nom' : 'Cette cassette sera à toi'}
            moving
          />
        </View>
        <Field
          on="wall"
          label="Ton pseudo"
          value={username}
          onChangeText={setUsername}
          onBlur={() => leave('username')}
          error={pseudo === 'taken' ? errors.username : shown('username')}
          ok={pseudo === 'free' && !errors.username}
          hint={pseudoHint}
          autoCapitalize="none"
          autoComplete="username-new"
          textContentType="username"
          returnKeyType="done"
        />
        <BirthDateField
          value={birth}
          onChange={setBirth}
          onDone={() => leave('birth')}
          error={shown('birth')}
          ok={!errors.birth}
          hint="Elle sert à cacher les films interdits à ton âge. Personne d’autre ne la voit."
        />
        {alert}
      </Wall>
    );

  return (
    <Wall
      key="2"
      back={{ spoken: 'Retour à l’étape 1', onPress: () => setStep(1) }}
      aside={steps}
      title="Pour te reconnecter"
      spoken="Étape 2 sur 2, pour te reconnecter"
      foot={<Key label="Créer mon compte" tall busy={busy} onPress={() => void submit()} />}
    >
      <Field
        on="wall"
        label="Ton e-mail"
        value={email}
        onChangeText={setEmail}
        onBlur={() => leave('email')}
        error={shown('email')}
        ok={!errors.email}
        hint="Il sert à confirmer ton compte et à changer de mot de passe."
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <Field
        ref={passwordRef}
        on="wall"
        label="Ton mot de passe"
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
      {alert}
    </Wall>
  );
}

const styles = StyleSheet.create({
  step: { fontFamily: theme.fonts.texteFort, fontSize: 16, color: theme.colors.etiquette },
});
