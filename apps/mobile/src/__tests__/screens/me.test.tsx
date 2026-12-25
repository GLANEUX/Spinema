import { AccessibilityInfo, Linking } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import type { SeenFilm } from '@spinema/shared';
import { authClient } from '../../lib/auth';
import { comfort, setComfort } from '../../lib/comfort';
import * as films from '../../lib/films';
import Me from '../../app/(tabs)/moi';
import About from '../../app/(tabs)/moi/a-propos';
import Settings from '../../app/(tabs)/moi/reglages';
import Seen from '../../app/(tabs)/moi/vus';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn() },
  useIsFocused: () => true,
  // Focus = mount, in these tests.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
}));
jest.mock('../../lib/auth', () => ({
  authClient: {
    useSession: jest.fn(),
    getCookie: jest.fn(async () => ''),
  },
}));
jest.mock('../../lib/films', () => ({
  ...jest.requireActual('../../lib/films'),
  getMyFilms: jest.fn(),
  getSeen: jest.fn(),
}));
const api = films as unknown as Record<'getMyFilms' | 'getSeen', jest.Mock>;
const useSession = (authClient as unknown as { useSession: jest.Mock }).useSession;
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const seen = (tmdbId: number, liked: boolean | null, extra: Partial<SeenFilm> = {}): SeenFilm => ({
  tmdbId,
  title: `Film ${tmdbId}`,
  originalTitle: `Film ${tmdbId}`,
  year: 2001,
  posterPath: null,
  certification: 'TP',
  seen: true,
  runtime: 100,
  voteAverage: 7,
  addedAt: '2026-12-01T12:00:00.000Z',
  seenAt: '2026-12-01T12:00:00.000Z',
  liked,
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  useSession.mockReturnValue({
    data: { user: { email: 'lou@example.fr', username: 'lou_42', displayUsername: 'Lou_42' } },
  });
  api.getMyFilms.mockReset().mockResolvedValue({ toSee: [1, 2], seen: [3, 4, 5], liked: [3, 4] });
  api.getSeen.mockReset().mockResolvedValue([]);
});

describe('Moi', () => {
  it('shows my cassette and what is behind it', async () => {
    await render(<Me />);
    expect(
      await screen.findByRole('header', { name: 'Lou_42, 2 films à voir, 3 déjà vus' }),
    ).toBeTruthy();
    for (const [name, to] of [
      ['Mes films déjà vus, 3 films, dont 2 que tu as aimés', '/moi/vus'],
      [/^Réglages/, '/moi/reglages'],
      [/^Mon compte/, '/moi/compte'],
      [/^À propos/, '/moi/a-propos'],
    ] as const) {
      await press(name);
      expect(router.navigate).toHaveBeenLastCalledWith(to);
    }
    await press('Demander à Bobine, Comment marche l’app');
    expect(router.push).toHaveBeenCalledWith('/aide');
    await press('Aide de Bobine');
    expect(screen.getByRole('header', { name: 'Ici, c’est chez toi' })).toBeTruthy();
  });

  it.each([
    [[], [], 'Ils se rangeront ici'],
    [[3], [], '1 film'],
    [[3], [3], '1 film, que tu as aimé'],
    [[3, 4], [3], '2 films, dont 1 que tu as aimé'],
  ])('counts the films seen: %j, liked: %j', async (mine, liked, text) => {
    api.getMyFilms.mockResolvedValue({ toSee: [], seen: mine, liked });
    await render(<Me />);
    expect(await screen.findByText(text)).toBeTruthy();
  });

  it('still opens without network, a long pseudo standing still when asked', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValueOnce(true);
    useSession.mockReturnValue({ data: { user: { username: 'lou_42' } } });
    api.getMyFilms.mockRejectedValue(new films.FilmsError(films.OFFLINE, 0));
    await render(<Me />);
    expect(screen.getByText('lou_42')).toBeTruthy();
    expect(screen.getByText('Cette cassette est à toi')).toBeTruthy();
    expect(screen.getByText('Et ceux que tu as aimés')).toBeTruthy();
  });

  it('has nothing to say once signed out', async () => {
    useSession.mockReturnValue({ data: null });
    await render(<Me />);
    expect(screen.getByText('…')).toBeTruthy();
  });
});

describe('Déjà vus', () => {
  it('shows the films I saw with what I said of them, and only those I liked when asked', async () => {
    api.getSeen.mockResolvedValue([seen(2, true), seen(3, false), seen(4, null)]);
    await render(<Seen />);
    expect(await screen.findByText('3 films')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Film 3, pas pour toi, Tous publics' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Film 4, Tous publics' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Que j’ai aimés' }));
    expect(screen.getByText('1 film')).toBeTruthy();
    await press('Film 2, tu as aimé, Tous publics');
    expect(router.push).toHaveBeenCalledWith('/film/2');
    await press('Retour à Moi');
    expect(router.dismissTo).toHaveBeenCalledWith('/moi');
  });

  it('sorts them by the day they were seen, on posters and on their side', async () => {
    api.getSeen.mockResolvedValue([
      seen(2, true, { addedAt: new Date().toISOString() }),
      seen(3, false),
    ]);
    await render(<Seen />);
    await screen.findByText('2 films');
    await press(/^Trier/);
    await fireEvent.press(screen.getByRole('radio', { name: 'Vu le' }));
    await press('Fermer');
    const first = 'Film 2, tu as aimé, vu aujourd’hui, Tous publics';
    expect(screen.getByRole('button', { name: first })).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Tranches' }));
    expect(screen.getByRole('button', { name: first })).toBeTruthy();
  });

  it('says how to like a film when none is', async () => {
    api.getSeen.mockResolvedValue([seen(3, false)]);
    await render(<Seen />);
    await screen.findByText('1 film');
    await fireEvent.press(screen.getByRole('radio', { name: 'Que j’ai aimés' }));
    expect(screen.getByText('Aucun pour l’instant')).toBeTruthy();
  });

  it('explains how a film gets there, or why it cannot load', async () => {
    api.getSeen.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await render(<Seen />);
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    await press('Réessayer');
    expect(await screen.findByText('Rien vu pour l’instant')).toBeTruthy();
    await press('Aller à mes films à voir');
    expect(router.navigate).toHaveBeenCalledWith('/a-voir');
  });
});

describe('Réglages', () => {
  it('turns each one on and off, and lets it be felt', async () => {
    await render(<Settings />);
    const isOn = (name: string) =>
      screen.getByRole('switch', { name }).props.accessibilityState.checked as boolean;
    const toggle = (name: string) => fireEvent.press(screen.getByRole('switch', { name }));
    expect(['Sons', 'Vibrations', 'Écriture simple', 'Moins d’animations'].map(isOn)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    await toggle('Vibrations');
    expect(isOn('Vibrations')).toBe(false);
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    await toggle('Vibrations');
    expect(Haptics.impactAsync).toHaveBeenCalled();
    await toggle('Sons');
    expect(comfort('sound')).toBe(false);
    await toggle('Écriture simple');
    expect(comfort('plain')).toBe(true);
    await toggle('Moins d’animations');
    expect(comfort('calm')).toBe(true);
    await press('Retour à Moi');
    expect(router.dismissTo).toHaveBeenCalledWith('/moi');
    await act(async () => {
      await setComfort('sound', true);
      await setComfort('plain', false);
      await setComfort('calm', false);
    });
  });
});

describe('À propos', () => {
  it('credits TMDB and JustWatch, and links to TMDB', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<About />);
    expect(screen.getByText(/sans être approuvé ni certifié par TMDB/)).toBeTruthy();
    expect(screen.getByText(/viennent de JustWatch/)).toBeTruthy();
    expect(screen.getByText(/^Version V/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('link', { name: 'themoviedb.org' }));
    expect(open).toHaveBeenCalledWith('https://www.themoviedb.org');
    await press('Retour à Moi');
    expect(router.dismissTo).toHaveBeenCalledWith('/moi');
  });
});
