import { AccessibilityInfo, BackHandler, Text } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import type { FilmSummary } from '@spinema/shared';
import { Guide } from '../../components/Guide';
import * as films from '../../lib/films';
import { goTo, offerMachine, useStage, type Stage } from '../../lib/guide';

jest.mock('expo-router', () => ({
  router: { navigate: jest.fn() },
  // Focus = mount, in these tests.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));
jest.mock('../../lib/auth', () => ({ authClient: { getCookie: jest.fn(async () => '') } }));
// Nothing is measured without a screen: whatever Bobine points at is there.
jest.mock('../../lib/guide', () => ({
  ...jest.requireActual('../../lib/guide'),
  findSpot: (_name: string, _from: unknown, then: (spot: object) => void) =>
    then({ x: 20, y: 700, width: 60, height: 56 }),
}));
jest.mock('../../lib/films', () => ({
  ...jest.requireActual('../../lib/films'),
  discoverFilms: jest.fn(),
  getMyFilms: jest.fn(),
  addToMyList: jest.fn(),
  removeFromMyList: jest.fn(),
}));

const api = films as unknown as Record<
  'discoverFilms' | 'getMyFilms' | 'addToMyList' | 'removeFromMyList',
  jest.Mock
>;
const film = (tmdbId: number): FilmSummary => ({
  tmdbId,
  title: `Film ${tmdbId}`,
  originalTitle: `Film ${tmdbId}`,
  year: 2000,
  posterPath: null,
  certification: 'TP',
});

function Shown() {
  const stage = useStage();
  return stage ? <Guide stage={stage} /> : <Text>l’app</Text>;
}
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
let listen: jest.SpyInstance;
/** The phone's back key: true when Bobine dealt with it. */
async function phoneBack() {
  const onBack = listen.mock.lastCall?.[1] as () => boolean;
  let dealt = false;
  await act(async () => {
    dealt = onBack();
  });
  return dealt;
}
async function show(stage: Stage) {
  goTo(stage);
  await render(<Shown />);
}
/** The size of the screen, that a real phone gives by itself. */
const lay = () =>
  fireEvent(screen.getByTestId('spotlight'), 'layout', {
    nativeEvent: { layout: { width: 390, height: 844 } },
  });
/** Touches a poster: TalkBack does not read it, its « + » says the same. */
const touch = (title: string) =>
  fireEvent.press(
    screen.getByRole('button', { name: `${title}, Tous publics`, includeHiddenElements: true }),
  );
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, 'getRecommendedTimeoutMillis').mockImplementation(async (ms) => ms);
  listen = jest.spyOn(BackHandler, 'addEventListener');
  api.discoverFilms.mockResolvedValue({
    page: 1,
    totalPages: 1,
    results: [1, 2, 3, 4].map(film),
  });
  api.getMyFilms.mockResolvedValue({ toSee: [], seen: [], liked: [] });
  api.addToMyList.mockResolvedValue(undefined);
  api.removeFromMyList.mockResolvedValue(undefined);
});
afterEach(async () => {
  await act(async () => {
    goTo(null);
    offerMachine(null);
  });
  listen.mockRestore();
});

describe('Accueil', () => {
  it('says hello, and can be passed for good', async () => {
    await show('hello');
    expect(screen.getByRole('header', { name: 'Salut, moi c’est Bobine' })).toBeTruthy();
    expect(screen.getByRole('image', { name: 'Étape 1 sur 4' })).toBeTruthy();
    // The phone's back key leaves the app, as on any first page.
    expect(await phoneBack()).toBe(false);
    await press('C’est parti');
    expect(await screen.findByRole('image', { name: 'Étape 2 sur 4' })).toBeTruthy();
    expect(await phoneBack()).toBe(true);
    await press('Passer l’accueil');
    expect(screen.getByText('l’app')).toBeTruthy();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('spinema_accueil');
  });

  it('waits for three films, kept from their poster or its « + »', async () => {
    await show('films');
    await screen.findByRole('togglebutton', { name: 'Film 1, à voir' });
    const key = (name: string) => screen.getByRole('button', { name });
    expect(key('Choisis trois films').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByRole('togglebutton', { name: 'Film 1, à voir' }));
    expect(key('Encore deux films')).toBeTruthy();
    await touch('Film 2');
    expect(key('Encore un film')).toBeTruthy();
    // Changed one's mind.
    await touch('Film 2');
    expect(api.removeFromMyList).toHaveBeenCalledWith(2);
    await touch('Film 3');
    await touch('Film 4');
    expect(api.addToMyList.mock.calls.map(([id]) => id)).toEqual([1, 2, 3, 4]);
    await press('Continuer avec 3 films');
    await lay();
    expect(screen.getByText('Et la machine choisit')).toBeTruthy();
  });

  it('says that a film could not be kept, and that the posters did not come', async () => {
    api.addToMyList.mockRejectedValue(new films.FilmsError(films.OFFLINE, 0));
    await show('films');
    await touch('Film 1');
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Choisis trois films' })).toBeTruthy();
    await screen.unmount();

    api.discoverFilms.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await show('films');
    expect(await screen.findByText('Pas de connexion')).toBeTruthy();
    await press('Réessayer');
    expect(await screen.findByRole('togglebutton', { name: 'Film 1, à voir' })).toBeTruthy();
  });

  it('shows the key of the machine once it is ready, and lets it be pressed', async () => {
    jest.useFakeTimers();
    try {
      const pull = jest.fn();
      await show('draw');
      await lay();
      await act(() => jest.advanceTimersByTimeAsync(1000));
      expect(screen.queryByRole('button', { name: 'Piocher' })).toBeNull();
      await act(async () => offerMachine({ status: 'ready', pull }));
      await act(() => jest.advanceTimersByTimeAsync(1000));
      await press('Piocher');
      expect(pull).toHaveBeenCalled();
      // Nothing to touch while the reel runs.
      expect(screen.getByTestId('drawing')).toBeTruthy();
      expect(await phoneBack()).toBe(true);
      expect(screen.getByText('Tu sais piocher\u00a0!')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it('goes back to the posters when the machine has nothing to draw', async () => {
    await show('draw');
    await lay();
    await act(async () => offerMachine({ status: 'failed', pull: jest.fn() }));
    expect(screen.getByText(/Je n’arrive pas à sortir tes films/)).toBeTruthy();
    await press('Revenir aux affiches');
    expect(await screen.findByText('Garde les films qui te tentent')).toBeTruthy();
    await act(async () => goTo('draw'));
    expect(await phoneBack()).toBe(true);
    expect(await screen.findByText('Garde les films qui te tentent')).toBeTruthy();
  });

  it('leaves time to see the film, then offers the tour, now or later', async () => {
    await show('drawn');
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    await press('Continuer');
    expect(screen.getByRole('header', { name: 'Tu sais piocher\u00a0!' })).toBeTruthy();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('spinema_accueil');
    await press('Voir la visite');
    expect(router.navigate).toHaveBeenCalledWith('/a-voir');
    await act(async () => goTo('ready'));
    await press('Plus tard');
    expect(screen.getByText('l’app')).toBeTruthy();
    await act(async () => goTo('drawn'));
    await phoneBack();
    await phoneBack();
    expect(screen.getByText('l’app')).toBeTruthy();
  });
});

describe('Visite guidée', () => {
  it('stops at each tab, opened behind', async () => {
    await show({ stop: 1 });
    await lay();
    const seen: string[] = [];
    for (let stop = 1; stop <= 5; stop += 1) {
      expect(screen.getByLabelText(`Étape ${stop} sur 5`)).toBeTruthy();
      seen.push(String((router.navigate as jest.Mock).mock.lastCall?.[0]));
      await press(stop < 5 ? 'Suivant' : 'Terminer');
    }
    expect(seen).toEqual(['/a-voir', '/categories', '/', '/rechercher', '/moi']);
    expect(screen.getByText('l’app')).toBeTruthy();
  });

  it('can be stopped, and goes back one stop with the phone’s key', async () => {
    await show({ stop: 2 });
    await lay();
    expect(await phoneBack()).toBe(true);
    expect(screen.getByText(/c’est ta liste/)).toBeTruthy();
    await press('Arrêter la visite');
    expect(screen.getByText('l’app')).toBeTruthy();
    await act(async () => goTo({ stop: 1 }));
    await phoneBack();
    expect(screen.getByText('l’app')).toBeTruthy();
    // The last stop only ends.
    await act(async () => goTo({ stop: 5 }));
    await lay();
    expect(screen.queryByRole('button', { name: 'Arrêter la visite' })).toBeNull();
  });
});
