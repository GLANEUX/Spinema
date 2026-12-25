import { useSyncExternalStore } from 'react';
import { Text } from 'react-native';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { authClient } from '../lib/auth';
import RootLayout from '../app/_layout';
import TabsLayout from '../app/(tabs)/_layout';
import FindLayout from '../app/(tabs)/rechercher/_layout';
import MeLayout from '../app/(tabs)/moi/_layout';

jest.mock('../lib/auth', () => ({
  scheme: 'spinema-test',
  authClient: { useSession: jest.fn() },
}));
const useSession = (authClient as unknown as { useSession: jest.Mock }).useSession;

// The real root layout and its guard; each screen only shows its name.
const page = (name: string) => () => <Text>écran {name}</Text>;
const routes = {
  _layout: RootLayout,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/index': page('index'),
  '(tabs)/a-voir': page('a-voir'),
  '(tabs)/categories': page('categories'),
  '(tabs)/rechercher/_layout': FindLayout,
  '(tabs)/rechercher/index': page('rechercher'),
  '(tabs)/rechercher/[rayon]': page('rayon'),
  '(tabs)/rechercher/pour-toi': page('pour toi'),
  '(tabs)/moi/_layout': MeLayout,
  '(tabs)/moi/index': page('moi'),
  '(tabs)/moi/vus': page('vus'),
  '(tabs)/moi/compte': page('compte'),
  '(tabs)/moi/supprimer': page('supprimer'),
  'film/[id]': page('film'),
  'carton/[id]': page('carton'),
  'carton/nouveau': page('nouveau carton'),
  'carton/ajouter': page('ajouter'),
  reinitialiser: page('reinitialiser'),
  connexion: page('connexion'),
  inscription: page('inscription'),
  'mot-de-passe-oublie': page('mot-de-passe-oublie'),
  'verifie-ta-boite': page('verifie-ta-boite'),
};

describe('navigation guard', () => {
  it.each([
    // Signed out: every protected address lands on the sign-in screen (no "Unmatched Route").
    ['/', false, 'connexion'],
    ['/moi', false, 'connexion'],
    ['/film/12', false, 'connexion'],
    ['/inscription', false, 'inscription'],
    // Signed in, including back from the verification e-mail link: the home screen.
    ['/', true, 'index'],
    ['/connexion?verifie=1', true, 'index'],
    ['/inscription', true, 'index'],
    ['/a-voir', true, 'a-voir'],
    ['/categories', true, 'categories'],
    ['/rechercher', true, 'rechercher'],
    ['/rechercher/populaires', true, 'rayon'],
    ['/rechercher/pour-toi', true, 'pour toi'],
    ['/rechercher/pour-toi', false, 'connexion'],
    ['/moi/vus', false, 'connexion'],
    ['/carton/nouveau', false, 'connexion'],
    ['/carton/nouveau', true, 'nouveau carton'],
    ['/carton/ajouter?id=1', false, 'connexion'],
    ['/carton/ajouter?id=1', true, 'ajouter'],
    ['/carton/1', true, 'carton'],
    ['/moi/vus', true, 'vus'],
    ['/moi/supprimer', false, 'connexion'],
    ['/moi', true, 'moi'],
    ['/film/12', true, 'film'],
    // The reset link works either way.
    ['/reinitialiser?token=abc', false, 'reinitialiser'],
    ['/reinitialiser?token=abc', true, 'reinitialiser'],
  ])('opens %s (signed in: %s) on %s', async (url, signedIn, expected) => {
    useSession.mockReturnValue({ data: signedIn ? { user: {} } : null, isPending: false });
    await renderRouter(routes, { initialUrl: url });
    expect(screen.getByText(`écran ${expected}`)).toBeTruthy();
    expect(screen.queryByText(/unmatched/i)).toBeNull();
  });
});

describe('tabs', () => {
  it('shows the five tabs in order, « Piocher » in the middle, and moves between them', async () => {
    useSession.mockReturnValue({ data: { user: {} }, isPending: false });
    await renderRouter(routes, { initialUrl: '/' });
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.props.accessibilityLabel)).toEqual([
      'À voir',
      'Catégories',
      'Piocher',
      'Rechercher',
      'Moi',
    ]);
    expect(tabs[2]!.props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(tabs[0]!);
    expect(screen.getByText('écran a-voir')).toBeTruthy();
    expect(screen.getAllByRole('tab')[0]!.props.accessibilityState).toMatchObject({
      selected: true,
    });
  });
});

describe('« Piocher dans ce carton »', () => {
  it('comes back to the tabs already open, not to a second set of them', async () => {
    useSession.mockReturnValue({ data: { user: {} }, isPending: false });
    await renderRouter(routes, { initialUrl: '/categories' });
    await act(async () => router.push('/carton/1'));
    expect(screen.getByText('écran carton')).toBeTruthy();
    await act(async () => router.dismissTo('/'));
    expect(screen.getByText('écran index')).toBeTruthy();
    expect(screen.queryByText('écran carton')).toBeNull();
    expect(router.canDismiss()).toBe(false);
  });
});

describe('an open shelf', () => {
  it('stays under the tab bar, and « Rechercher » leads back to the video club', async () => {
    useSession.mockReturnValue({ data: { user: {} }, isPending: false });
    await renderRouter(routes, { initialUrl: '/rechercher' });
    await act(async () => router.push('/rechercher/populaires'));
    expect(screen.getByText('écran rayon')).toBeTruthy();
    const tab = screen.getAllByRole('tab')[3]!;
    expect(tab.props.accessibilityState).toMatchObject({ selected: true });
    await act(async () => router.dismissTo('/rechercher'));
    expect(screen.getByText('écran rechercher')).toBeTruthy();
    expect(screen.queryByText('écran rayon')).toBeNull();
    // From a link too: the club is behind it.
    await act(async () => router.push('/rechercher/pour-toi'));
    await act(async () => router.back());
    expect(screen.getByText('écran rechercher')).toBeTruthy();
  });
});

describe('the pages of « Moi »', () => {
  it('go back one after the other, with « Moi » behind them even from a link', async () => {
    useSession.mockReturnValue({ data: { user: {} }, isPending: false });
    await renderRouter(routes, { initialUrl: '/moi' });
    await act(async () => router.navigate('/moi/compte'));
    await act(async () => router.navigate('/moi/supprimer'));
    expect(screen.getByText('écran supprimer')).toBeTruthy();
    await act(async () => router.dismissTo('/moi/compte'));
    expect(screen.getByText('écran compte')).toBeTruthy();
    await act(async () => router.dismissTo('/moi'));
    expect(screen.getByText('écran moi')).toBeTruthy();
    expect(screen.queryByText('écran compte')).toBeNull();
  });
});

describe('start', () => {
  const user = { user: {} };

  it('opens at once with the session kept on the phone, while the API is asked', async () => {
    useSession.mockReturnValue({ data: user, isPending: true });
    await renderRouter(routes, { initialUrl: '/' });
    expect(screen.getByText('écran index')).toBeTruthy();
  });

  it('waits for the API when no session is kept', async () => {
    useSession.mockReturnValue({ data: null, isPending: true });
    await renderRouter(routes, { initialUrl: '/' });
    expect(screen.queryByText(/écran/)).toBeNull();
  });

  it('goes back to the sign-in screen when the kept session is over', async () => {
    let state: { data: typeof user | null; isPending: boolean } = { data: user, isPending: true };
    const listeners = new Set<() => void>();
    useSession.mockImplementation(() =>
      useSyncExternalStore(
        (l) => (listeners.add(l), () => listeners.delete(l)),
        () => state,
      ),
    );
    await renderRouter(routes, { initialUrl: '/moi' });
    expect(screen.getByText('écran moi')).toBeTruthy();
    await act(() => {
      state = { data: null, isPending: false };
      listeners.forEach((l) => l());
    });
    expect(screen.getByText('écran connexion')).toBeTruthy();
  });
});

describe('back from another app', () => {
  it('stays on the sign-up screen while the session is checked again', async () => {
    // A session store that changes like Better Auth's: coming back to the front, signed out,
    // it asks the API again and sets isPending meanwhile.
    let state = { data: null, isPending: false };
    const listeners = new Set<() => void>();
    const set = (next: typeof state) => {
      state = next;
      listeners.forEach((l) => l());
    };
    useSession.mockImplementation(() =>
      useSyncExternalStore(
        (l) => (listeners.add(l), () => listeners.delete(l)),
        () => state,
      ),
    );
    await renderRouter(routes, { initialUrl: '/inscription' });
    expect(screen.getByText('écran inscription')).toBeTruthy();
    await act(() => set({ data: null, isPending: true }));
    await act(() => set({ data: null, isPending: false }));
    expect(screen.getByText('écran inscription')).toBeTruthy();
  });
});
