import { AccessibilityInfo, BackHandler } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { authClient } from '../../lib/auth';
import Entrance from '../../app/entree';
import SignIn from '../../app/connexion';
import SignUp from '../../app/inscription';
import CheckInbox from '../../app/verifie-ta-boite';
import ForgotPassword from '../../app/mot-de-passe-oublie';

jest.mock('../../lib/auth', () => ({
  scheme: 'spinema-test',
  authClient: {
    signIn: { email: jest.fn(), username: jest.fn() },
    signUp: { email: jest.fn() },
    isUsernameAvailable: jest.fn(),
    sendVerificationEmail: jest.fn(),
    requestPasswordReset: jest.fn(),
  },
}));
jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    dismissTo: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

const auth = authClient as unknown as {
  signIn: { email: jest.Mock; username: jest.Mock };
  signUp: { email: jest.Mock };
  isUsernameAvailable: jest.Mock;
  sendVerificationEmail: jest.Mock;
  requestPasswordReset: jest.Mock;
};
const params = useLocalSearchParams as jest.Mock;
const canGoBack = router.canGoBack as jest.Mock;
const phrase = 'une phrase assez longue';
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const leave = (label: string) => fireEvent(screen.getByLabelText(label), 'blur');
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const follow = (name: string) => fireEvent.press(screen.getByRole('link', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  params.mockReturnValue({});
  canGoBack.mockReturnValue(true);
  auth.isUsernameAvailable.mockResolvedValue({ data: { available: true }, error: null });
});

describe('Entrée', () => {
  it('is the front of the video club, with its two ways in', async () => {
    await render(<Entrance />);
    expect(screen.getByRole('header', { name: 'SPINEMA' })).toBeTruthy();
    await fireEvent(screen.getByTestId('shop-front'), 'layout', {
      nativeEvent: { layout: { width: 358, height: 420 } },
    });
    expect(screen.getByTestId('bobine-salut', { includeHiddenElements: true })).toBeTruthy();
    await press('Créer un compte');
    expect(router.push).toHaveBeenLastCalledWith('/inscription');
    await press('J’ai déjà un compte');
    expect(router.push).toHaveBeenLastCalledWith('/connexion');
  });
});

describe('Connexion', () => {
  it('signs in with an e-mail, or with a pseudo', async () => {
    auth.signIn.email.mockResolvedValue({ data: {}, error: null });
    auth.signIn.username.mockResolvedValue({ data: {}, error: null });
    await render(<SignIn />);
    await type('Ton e-mail ou ton pseudo', ' lou@example.fr ');
    await type('Ton mot de passe', phrase);
    await press('Entrer');
    expect(auth.signIn.email).toHaveBeenCalledWith({ email: 'lou@example.fr', password: phrase });
    await type('Ton e-mail ou ton pseudo', 'Lou_42');
    await press('Entrer');
    expect(auth.signIn.username).toHaveBeenCalledWith({ username: 'Lou_42', password: phrase });
  });

  it('gives one message for any wrong sign-in, and asks for both fields', async () => {
    auth.signIn.email.mockResolvedValue({
      error: { code: 'INVALID_EMAIL_OR_PASSWORD', status: 401 },
    });
    await render(<SignIn />);
    await press('Entrer');
    expect(
      screen.getByText('Remplis ton e-mail (ou ton pseudo) et ton mot de passe.'),
    ).toBeTruthy();
    await type('Ton e-mail ou ton pseudo', 'lou@example.fr');
    await type('Ton mot de passe', 'une autre phrase');
    await press('Entrer');
    expect(
      await screen.findByText(
        'Ça ne correspond pas. Vérifie ton e-mail ou ton pseudo, et ton mot de passe.',
      ),
    ).toBeTruthy();
    // The field says it too, for TalkBack.
    expect(screen.getByLabelText('Ton mot de passe').props.accessibilityHint).toMatch(
      /ne correspond pas/,
    );
  });

  it('confirms a verified e-mail and links to the other screens', async () => {
    params.mockReturnValue({ verifie: '1' });
    await render(<SignIn />);
    expect(screen.getByText('Ton e-mail est confirmé, tu peux te connecter.')).toBeTruthy();
    await follow('Mot de passe oublié ?');
    expect(router.push).toHaveBeenCalledWith('/mot-de-passe-oublie');
    await follow('En créer un');
    expect(router.replace).toHaveBeenCalledWith('/inscription');
  });

  it('goes back to the entrance, also when the app opened here', async () => {
    await render(<SignIn />);
    await press('Retour');
    expect(router.back).toHaveBeenCalled();
    canGoBack.mockReturnValue(false);
    await press('Retour');
    expect(router.replace).toHaveBeenCalledWith('/entree');
  });

  it('shows the password on demand', async () => {
    await render(<SignIn />);
    await press('Voir le mot de passe');
    expect(screen.getByRole('button', { name: 'Cacher le mot de passe' })).toBeTruthy();
  });
});

describe('Inscription', () => {
  async function first(username = 'Lou_42', day = '5', year = '2000') {
    await type('Ton pseudo', username);
    await type('Ta date de naissance, jour', day);
    await type('Ta date de naissance, mois', '3');
    await type('Ta date de naissance, année', year);
    await press('Continuer');
  }
  async function second(email = 'lou@example.fr', secret = phrase) {
    await type('Ton e-mail', email);
    await type('Ton mot de passe', secret);
    await press('Créer mon compte');
  }

  it('checks each step before the next one, and before calling the API', async () => {
    await render(<SignUp />);
    expect(screen.getByText('Étape 1 sur 2')).toBeTruthy();
    await first('a', '1', String(new Date().getFullYear() - 10));
    expect(screen.getByText(/3 à 20 caractères/)).toBeTruthy();
    expect(screen.getByText('Il faut avoir au moins 15 ans pour créer un compte.')).toBeTruthy();
    expect(screen.queryByText('Étape 2 sur 2')).toBeNull();
    await first();
    expect(screen.getByText('Étape 2 sur 2')).toBeTruthy();
    await second('nope', 'court');
    expect(screen.getByText('Cette adresse e-mail ne semble pas valide.')).toBeTruthy();
    expect(screen.getByText('Au moins 12 caractères.')).toBeTruthy();
    expect(auth.signUp.email).not.toHaveBeenCalled();
  });

  it('creates the account, then asks to check the inbox', async () => {
    auth.signUp.email.mockResolvedValue({ data: { token: null, user: {} }, error: null });
    await render(<SignUp />);
    await first();
    await second();
    expect(auth.signUp.email).toHaveBeenCalledWith({
      email: 'lou@example.fr',
      password: phrase,
      name: 'Lou_42',
      username: 'Lou_42',
      birthDate: '2000-03-05',
      callbackURL: 'spinema-test://connexion?verifie=1',
    });
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/verifie-ta-boite',
      params: { email: 'lou@example.fr' },
    });
    // Bobine will say hello to this account when it opens.
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('spinema_accueil', 'lou@example.fr');
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('lets the route guard take over when the session is already open', async () => {
    auth.signUp.email.mockResolvedValue({ data: { token: 'abc', user: {} }, error: null });
    await render(<SignUp />);
    await first();
    await second();
    expect(auth.signUp.email).toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('shows the API answer (leaked password)', async () => {
    auth.signUp.email.mockResolvedValue({ error: { code: 'PASSWORD_COMPROMISED', status: 400 } });
    await render(<SignUp />);
    await first();
    await second();
    expect(await screen.findByText(/a déjà fuité sur internet/)).toBeTruthy();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('spinema_accueil');
  });

  it('comes back to the pseudo when someone took it meanwhile', async () => {
    auth.signUp.email.mockResolvedValue({
      error: { code: 'USERNAME_IS_ALREADY_TAKEN', status: 400 },
    });
    await render(<SignUp />);
    await first();
    await second();
    expect(await screen.findByText('Étape 1 sur 2')).toBeTruthy();
    expect(screen.getByText('Ce pseudo est déjà pris.')).toBeTruthy();
    // Nothing goes on until it is changed.
    await press('Continuer');
    expect(screen.getByText('Étape 1 sur 2')).toBeTruthy();
  });

  it('keeps it so when the check made before answers late', async () => {
    let answer = (_: { data: { available: boolean } }) => {};
    auth.isUsernameAvailable.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    auth.signUp.email.mockResolvedValue({
      error: { code: 'USERNAME_IS_ALREADY_TAKEN', status: 400 },
    });
    await render(<SignUp />);
    await first();
    await waitFor(() => expect(auth.isUsernameAvailable).toHaveBeenCalled());
    await second();
    expect(await screen.findByText('Ce pseudo est déjà pris.')).toBeTruthy();
    await act(async () => answer({ data: { available: true } }));
    expect(screen.getByText('Ce pseudo est déjà pris.')).toBeTruthy();
  });

  it('says each step first, and each field once', async () => {
    const read = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation();
    await render(<SignUp />);
    await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText('Étape 1 sur 2, on fait connaissance ?')).toBeTruthy();
    // The words above a field are its name: TalkBack does not stop on them too.
    expect(screen.getByText('Ton pseudo').props.importantForAccessibility).toBe('no');
    expect(screen.getByText('Ta date de naissance').props.importantForAccessibility).toBe('no');
    await first();
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    expect(screen.getByLabelText('Étape 2 sur 2, pour te reconnecter')).toBeTruthy();
    read.mockRestore();
  });

  it('goes back one step with its key or the phone’s, then out', async () => {
    const listen = jest.spyOn(BackHandler, 'addEventListener');
    await render(<SignUp />);
    expect(listen).not.toHaveBeenCalled();
    await first();
    await press('Retour à l’étape 1');
    expect(screen.getByLabelText('Ton pseudo').props.value).toBe('Lou_42');
    await press('Continuer');
    const onBack = listen.mock.lastCall?.[1] as () => boolean;
    await act(async () => expect(onBack()).toBe(true));
    expect(screen.getByText('Étape 1 sur 2')).toBeTruthy();
    await press('Retour');
    expect(router.back).toHaveBeenCalled();
    listen.mockRestore();
  });

  it('writes the pseudo on the cassette while it is typed', async () => {
    await render(<SignUp />);
    const hidden = { includeHiddenElements: true };
    expect(screen.getByText('Ton pseudo ici', hidden)).toBeTruthy();
    await type('Ton pseudo', 'Lou_42');
    expect(screen.getByText('Lou_42', hidden)).toBeTruthy();
    expect(screen.getByText('Ta cassette est à ton nom', hidden)).toBeTruthy();
  });

  it('shows an error only once the field is left, and drops it as soon as it is fixed', async () => {
    await render(<SignUp />);
    await first();
    await type('Ton e-mail', 'lou@');
    expect(screen.queryByText('Cette adresse e-mail ne semble pas valide.')).toBeNull();
    await leave('Ton e-mail');
    expect(screen.getByText('Cette adresse e-mail ne semble pas valide.')).toBeTruthy();
    await type('Ton e-mail', 'lou@example.fr');
    expect(screen.queryByText('Cette adresse e-mail ne semble pas valide.')).toBeNull();
  });

  it('counts the missing password characters', async () => {
    await render(<SignUp />);
    await first();
    await type('Ton mot de passe', 'abcdefghij');
    expect(screen.getByText(/Encore 2 caractères/)).toBeTruthy();
    await type('Ton mot de passe', 'abcdefghijk');
    expect(screen.getByText(/Encore 1 caractère\./)).toBeTruthy();
    await type('Ton mot de passe', 'abcdefghijkl');
    expect(screen.getByText('C’est assez long.')).toBeTruthy();
  });

  it('checks with the API that the pseudo is free, after a pause', async () => {
    jest.useFakeTimers();
    try {
      await render(<SignUp />);
      auth.isUsernameAvailable.mockResolvedValue({ data: { available: false }, error: null });
      await type('Ton pseudo', 'Lou_42');
      expect(screen.getByText('Je regarde s’il est libre…')).toBeTruthy();
      expect(auth.isUsernameAvailable).not.toHaveBeenCalled();
      await act(() => jest.advanceTimersByTimeAsync(600));
      expect(auth.isUsernameAvailable).toHaveBeenCalledWith({ username: 'Lou_42' });
      expect(screen.getByText('Ce pseudo est déjà pris.')).toBeTruthy();
      auth.isUsernameAvailable.mockResolvedValue({ data: { available: true }, error: null });
      await type('Ton pseudo', 'Lou_43');
      await act(() => jest.advanceTimersByTimeAsync(600));
      expect(screen.getByText('Il est libre, et il ne sera qu’à toi.')).toBeTruthy();
      // A malformed pseudo is not sent; a network error says nothing.
      await type('Ton pseudo', 'a');
      await act(() => jest.advanceTimersByTimeAsync(600));
      expect(auth.isUsernameAvailable).toHaveBeenCalledTimes(2);
      auth.isUsernameAvailable.mockRejectedValue(new Error('offline'));
      await type('Ton pseudo', 'Lou_44');
      await act(() => jest.advanceTimersByTimeAsync(600));
      expect(screen.getByText(/Il est unique/)).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it('fills the three birth date boxes from one typed or pasted date', async () => {
    await render(<SignUp />);
    await type('Ta date de naissance, jour', '05032002');
    expect(screen.getByLabelText('Ta date de naissance, jour').props.value).toBe('05');
    expect(screen.getByLabelText('Ta date de naissance, mois').props.value).toBe('03');
    expect(screen.getByLabelText('Ta date de naissance, année').props.value).toBe('2002');
    await type('Ta date de naissance, jour', '7');
    expect(screen.getByLabelText('Ta date de naissance, jour').props.value).toBe('07');
    await type('Ta date de naissance, mois', '0412');
    expect(screen.getByLabelText('Ta date de naissance, mois').props.value).toBe('04');
    expect(screen.getByLabelText('Ta date de naissance, année').props.value).toBe('12');
    await type('Ta date de naissance, jour', '1/2/2003');
    expect(screen.getByLabelText('Ta date de naissance, année').props.value).toBe('2003');
  });

  it('opens the calendar and takes the picked date', async () => {
    const { DateTimePickerAndroid } = jest.requireMock('@react-native-community/datetimepicker');
    await render(<SignUp />);
    await press('Choisir dans le calendrier');
    const options = DateTimePickerAndroid.open.mock.calls[0][0];
    await act(() => options.onChange({ type: 'dismissed' }, undefined));
    expect(screen.getByLabelText('Ta date de naissance, année').props.value).toBe('');
    await act(() => options.onChange({ type: 'set' }, new Date(2001, 1, 9)));
    expect(screen.getByLabelText('Ta date de naissance, jour').props.value).toBe('09');
    expect(screen.getByLabelText('Ta date de naissance, mois').props.value).toBe('02');
    expect(screen.getByLabelText('Ta date de naissance, année').props.value).toBe('2001');
  });
});

describe('Vérifie ta boîte mail', () => {
  it('can send the e-mail again', async () => {
    params.mockReturnValue({ email: 'lou@example.fr' });
    auth.sendVerificationEmail.mockResolvedValue({ error: null });
    await render(<CheckInbox />);
    expect(screen.getByText('lou@example.fr')).toBeTruthy();
    await press('Renvoyer l’e-mail');
    expect(auth.sendVerificationEmail).toHaveBeenCalledWith({
      email: 'lou@example.fr',
      callbackURL: 'spinema-test://connexion?verifie=1',
    });
    expect(await screen.findByText('C’est reparti, regarde tes e-mails.')).toBeTruthy();
    auth.sendVerificationEmail.mockResolvedValue({ error: { status: 429 } });
    await press('Renvoyer l’e-mail');
    expect(await screen.findByText('Trop d’essais, réessaie dans un moment.')).toBeTruthy();
    await press('C’est fait, je me connecte');
    expect(router.replace).toHaveBeenCalledWith('/connexion');
  });

  it('works without the address too', async () => {
    await render(<CheckInbox />);
    expect(screen.queryByRole('button', { name: 'Renvoyer l’e-mail' })).toBeNull();
  });
});

describe('Mot de passe oublié', () => {
  it('always gives the same answer once the link is requested', async () => {
    auth.requestPasswordReset.mockResolvedValue({ data: { status: true }, error: null });
    await render(<ForgotPassword />);
    await press('Envoyer le lien');
    expect(screen.getByText('Indique l’adresse e-mail de ton compte.')).toBeTruthy();
    await type('Ton e-mail', 'lou@example.fr');
    await press('Envoyer le lien');
    expect(auth.requestPasswordReset).toHaveBeenCalledWith({
      email: 'lou@example.fr',
      redirectTo: 'spinema-test://reinitialiser',
    });
    expect(await screen.findByText(/Si tu as un compte avec cette adresse/)).toBeTruthy();
    await press('Retour à la connexion');
    expect(router.dismissTo).toHaveBeenCalledWith('/connexion');
  });

  it('reports a network failure', async () => {
    auth.requestPasswordReset.mockRejectedValue(new TypeError('Network request failed'));
    await render(<ForgotPassword />);
    await type('Ton e-mail', 'lou@example.fr');
    await press('Envoyer le lien');
    expect(await screen.findByText('Pas de connexion au serveur.')).toBeTruthy();
  });
});
