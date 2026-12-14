import { useSyncExternalStore } from 'react';
import { Text } from 'react-native';
import { act, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { authClient } from '../lib/auth';
import RootLayout from '../app/_layout';
import TabsLayout from '../app/(tabs)/_layout';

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
  '(tabs)/etagere': page('etagere'),
  '(tabs)/trouver': page('trouver'),
  '(tabs)/moi': page('moi'),
  'film/[id]': page('film'),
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
    ['/etagere', true, 'etagere'],
    ['/trouver', true, 'trouver'],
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
