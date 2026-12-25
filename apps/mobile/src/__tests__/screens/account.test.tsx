import { fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { authClient } from '../../lib/auth';
import ResetPassword from '../../app/reinitialiser';
import Account from '../../app/(tabs)/moi/compte';
import ChangePassword from '../../app/(tabs)/moi/mot-de-passe';
import DeleteAccount from '../../app/(tabs)/moi/supprimer';

jest.mock('../../lib/auth', () => ({
  scheme: 'spinema-test',
  authClient: {
    resetPassword: jest.fn(),
    requestPasswordReset: jest.fn(),
    changePassword: jest.fn(),
    signOut: jest.fn(),
    deleteUser: jest.fn(),
    useSession: jest.fn(),
  },
}));
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
}));

const auth = authClient as unknown as {
  resetPassword: jest.Mock;
  requestPasswordReset: jest.Mock;
  changePassword: jest.Mock;
  signOut: jest.Mock;
  deleteUser: jest.Mock;
  useSession: jest.Mock;
};
const params = useLocalSearchParams as jest.Mock;
const phrase = 'une phrase assez longue';
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  params.mockReturnValue({});
  auth.useSession.mockReturnValue({
    data: { user: { email: 'lou@example.fr', username: 'lou_42', displayUsername: 'Lou_42' } },
  });
});

describe('Nouveau mot de passe', () => {
  const refetch = jest.fn(async () => {});
  const signedOut = { data: null, refetch };
  const save = async (next: string, again = next) => {
    await type('Nouveau mot de passe', next);
    await type('Encore une fois', again);
    await press('Enregistrer');
  };

  it('needs a token from the e-mail, and offers another link', async () => {
    auth.useSession.mockReturnValue(signedOut);
    await render(<ResetPassword />);
    expect(screen.getByRole('header', { name: 'Ce lien ne marche plus' })).toBeTruthy();
    await press('Recevoir un autre lien');
    expect(router.replace).toHaveBeenLastCalledWith('/mot-de-passe-oublie');
    await press('Me connecter');
    expect(router.replace).toHaveBeenLastCalledWith('/connexion');
  });

  it('checks both passwords, then saves the new one', async () => {
    auth.useSession.mockReturnValue(signedOut);
    params.mockReturnValue({ token: 'tok' });
    auth.resetPassword.mockResolvedValue({ data: { status: true }, error: null });
    await render(<ResetPassword />);
    await save('court');
    expect(screen.getByText('Ton nouveau mot de passe : au moins 12 caractères.')).toBeTruthy();
    await save(phrase, 'une autre phrase longue');
    expect(screen.getByText('Les deux mots de passe ne sont pas pareils.')).toBeTruthy();
    await save(phrase);
    expect(auth.resetPassword).toHaveBeenCalledWith({
      newPassword: phrase,
      token: 'tok',
    });
    expect(await screen.findByText(/tes autres appareils ont été déconnectés/)).toBeTruthy();
    expect(refetch).not.toHaveBeenCalled();
    await press('Me connecter');
    expect(router.replace).toHaveBeenLastCalledWith('/connexion');
  });

  it('explains an expired link', async () => {
    auth.useSession.mockReturnValue(signedOut);
    params.mockReturnValue({ token: 'tok' });
    auth.resetPassword.mockResolvedValue({ error: { code: 'INVALID_TOKEN', status: 400 } });
    await render(<ResetPassword />);
    await save(phrase);
    expect(await screen.findByRole('header', { name: 'Ce lien ne marche plus' })).toBeTruthy();
  });

  it('leads back to the app when still signed in, the sign-in pages being out of reach', async () => {
    auth.useSession.mockReturnValue({ data: { user: {} }, refetch });
    params.mockReturnValue({ token: 'tok' });
    auth.resetPassword.mockResolvedValue({ data: { status: true }, error: null });
    await render(<ResetPassword />);
    await save(phrase);
    // Every session was closed: this phone asks whether its own still stands.
    expect(refetch).toHaveBeenCalled();
    await press('Revenir à l’app');
    expect(router.replace).toHaveBeenLastCalledWith('/');
  });
});

describe('Mon compte', () => {
  it('says who I am, and leads to the password and the deletion', async () => {
    await render(<Account />);
    expect(screen.getByText('Lou_42')).toBeTruthy();
    expect(screen.getByText('lou@example.fr')).toBeTruthy();
    await press('Changer mon mot de passe');
    expect(router.navigate).toHaveBeenLastCalledWith('/moi/mot-de-passe');
    await press('Supprimer mon compte');
    expect(router.navigate).toHaveBeenLastCalledWith('/moi/supprimer');
    await press('Retour à Moi');
    expect(router.dismissTo).toHaveBeenCalledWith('/moi');
  });

  it('signs out, or says why it cannot', async () => {
    auth.signOut.mockResolvedValueOnce({ error: { status: 0 } });
    auth.signOut.mockResolvedValueOnce({ data: { success: true }, error: null });
    await render(<Account />);
    await press('Me déconnecter');
    expect(await screen.findByRole('alert')).toBeTruthy();
    await press('Me déconnecter');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(auth.signOut).toHaveBeenCalledTimes(2);
  });
});

describe('Changer mon mot de passe', () => {
  const fill = async (current: string, next: string, again = next) => {
    await type('Ton mot de passe actuel', current);
    await type('Ton nouveau mot de passe', next);
    await type('Encore une fois', again);
    await press('Enregistrer');
  };

  it('checks what is typed before asking', async () => {
    await render(<ChangePassword />);
    await press('Enregistrer');
    expect(screen.getByText('Tape d’abord ton mot de passe actuel.')).toBeTruthy();
    await fill('ancien mot de passe', 'court');
    expect(screen.getByText('Ton nouveau mot de passe : au moins 12 caractères.')).toBeTruthy();
    await fill('ancien mot de passe', 'une phrase assez longue', 'une autre');
    expect(screen.getByText('C’est assez long.')).toBeTruthy();
    expect(screen.getByText('Les deux nouveaux mots de passe ne sont pas pareils.')).toBeTruthy();
    await fill('une phrase assez longue', 'une phrase assez longue');
    expect(screen.getByText('Les deux sont pareils.')).toBeTruthy();
    expect(screen.getByText(/C’est déjà ton mot de passe/)).toBeTruthy();
    expect(auth.changePassword).not.toHaveBeenCalled();
  });

  it('changes it and signs the other phones out', async () => {
    auth.changePassword.mockResolvedValueOnce({ error: { code: 'INVALID_PASSWORD', status: 400 } });
    auth.changePassword.mockResolvedValueOnce({ data: {}, error: null });
    await render(<ChangePassword />);
    await fill('mauvais', 'une phrase assez longue');
    expect(await screen.findByText('Ce n’est pas ton mot de passe actuel.')).toBeTruthy();
    await fill('ancien mot de passe', 'une phrase assez longue');
    expect(auth.changePassword).toHaveBeenLastCalledWith({
      currentPassword: 'ancien mot de passe',
      newPassword: 'une phrase assez longue',
      revokeOtherSessions: true,
    });
    expect(await screen.findByText('C’est changé')).toBeTruthy();
    await press('Revenir à mon compte');
    expect(router.dismissTo).toHaveBeenCalledWith('/moi/compte');
  });

  it('sends a link when the current one is forgotten', async () => {
    auth.requestPasswordReset.mockResolvedValue({ data: { status: true }, error: null });
    await render(<ChangePassword />);
    await fireEvent.press(
      screen.getByRole('link', { name: 'Oublié ? Recevoir un lien par e-mail' }),
    );
    expect(auth.requestPasswordReset).toHaveBeenCalledWith({
      email: 'lou@example.fr',
      redirectTo: 'spinema-test://reinitialiser',
    });
    expect(await screen.findByText('Regarde tes e-mails')).toBeTruthy();
  });
});

describe('Supprimer mon compte', () => {
  it('says what goes away, and asks for the password', async () => {
    auth.deleteUser.mockResolvedValueOnce({ error: { code: 'INVALID_PASSWORD', status: 400 } });
    auth.deleteUser.mockResolvedValueOnce({ data: { success: true }, error: null });
    await render(<DeleteAccount />);
    expect(screen.getByText('Tes films à voir, déjà vus et aimés')).toBeTruthy();
    await press('Supprimer définitivement');
    expect(screen.getByText('Tape ton mot de passe pour confirmer.')).toBeTruthy();
    expect(auth.deleteUser).not.toHaveBeenCalled();
    await type('Ton mot de passe, pour confirmer', 'mauvais');
    await press('Supprimer définitivement');
    expect(await screen.findByText('Ce n’est pas ton mot de passe actuel.')).toBeTruthy();
    await type('Ton mot de passe, pour confirmer', 'une phrase assez longue');
    await press('Supprimer définitivement');
    expect(auth.deleteUser).toHaveBeenLastCalledWith({ password: 'une phrase assez longue' });
  });

  it('can be left without a word', async () => {
    await render(<DeleteAccount />);
    await press('Garder mon compte');
    expect(router.dismissTo).toHaveBeenCalledWith('/moi/compte');
    expect(auth.deleteUser).not.toHaveBeenCalled();
  });
});
