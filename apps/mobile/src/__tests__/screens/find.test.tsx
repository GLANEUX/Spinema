import { AccessibilityInfo, BackHandler } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { FilmSummary, ForYou } from '@spinema/shared';
import * as films from '../../lib/films';
import Find from '../../app/(tabs)/rechercher';
import OpenShelf from '../../app/(tabs)/rechercher/[rayon]';
import ForYouShelf from '../../app/(tabs)/rechercher/pour-toi';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), dismissTo: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
  useIsFocused: () => true,
  // Focus = mount, in these tests.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('../../lib/auth', () => ({ authClient: { getCookie: jest.fn(async () => '') } }));
jest.mock('../../lib/films', () => ({
  ...jest.requireActual('../../lib/films'),
  searchFilms: jest.fn(),
  discoverFilms: jest.fn(),
  getForYou: jest.fn(),
  getMyFilms: jest.fn(),
  addToMyList: jest.fn(),
  removeFromMyList: jest.fn(),
}));
const NAMES = [
  'searchFilms',
  'discoverFilms',
  'getForYou',
  'getMyFilms',
  'addToMyList',
  'removeFromMyList',
] as const;
const api = films as unknown as Record<(typeof NAMES)[number], jest.Mock>;

const film = (tmdbId: number, extra: Partial<FilmSummary> = {}): FilmSummary => ({
  tmdbId,
  title: `Film ${tmdbId}`,
  originalTitle: `Film ${tmdbId}`,
  year: 2001,
  posterPath: null,
  certification: 'TP',
  ...extra,
});
const page = (ids: number[], n = 1, totalPages = 1) => ({
  page: n,
  totalPages,
  results: ids.map((id) => film(id)),
});
const forYou: ForYou = {
  missing: 0,
  groups: [
    { because: 'aime', film: { tmdbId: 90, title: 'Coraline' }, films: [film(51), film(52)] },
    { because: 'a-voir', film: { tmdbId: 91, title: 'Alien' }, films: [film(53)] },
  ],
};
const down = () => new films.FilmsError('Le catalogue ne répond pas.', 503);
const offline = () => new films.FilmsError(films.OFFLINE, 0);

const press = (name: string | RegExp) =>
  fireEvent.press(
    (['button', 'radio', 'checkbox', 'togglebutton'] as const)
      .map((role) => screen.queryAllByRole(role, { name })[0])
      .find(Boolean) ?? screen.getByRole('button', { name }),
  );
const wait = (ms = 0) => act(() => jest.advanceTimersByTimeAsync(ms));
const plus = (name: string) =>
  screen.getAllByRole('togglebutton', { name: `${name}, à voir` })[0]!.props.accessibilityState
    .checked as boolean;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  for (const name of NAMES) api[name].mockReset();
  jest.spyOn(AccessibilityInfo, 'getRecommendedTimeoutMillis').mockImplementation(async (ms) => ms);
  // A shelf each: 1 and 2 are trends, 11 and 12 popular, 21 and 22 the best.
  api.discoverFilms.mockImplementation(async ({ list }: { list: string }, n: number) =>
    page({ tendances: [1, 2], populaires: [11, 12], 'mieux-notes': [21, 22] }[list]!, n),
  );
  api.getForYou.mockResolvedValue(forYou);
  api.getMyFilms.mockResolvedValue({ toSee: [2], seen: [12], liked: [] });
  api.addToMyList.mockResolvedValue({});
  api.removeFromMyList.mockResolvedValue(undefined);
});
afterEach(() => jest.useRealTimers());

describe('Le vidéo-club', () => {
  const open = async () => {
    const view = await render(<Find />);
    await wait();
    return view;
  };
  const shelf = (name: string) => within(screen.getByTestId(`rayon-${name}`));

  it('shows its four shelves, « Pour toi » first, mixing its reasons', async () => {
    await open();
    expect(screen.getAllByRole('header').map((h) => h.props.children)).toEqual([
      'On cherche quoi\u00a0?',
      'Pour toi',
      'Tendances',
      'Populaires',
      'Mieux notés',
    ]);
    expect(
      shelf('Pour toi')
        .getAllByRole('togglebutton')
        .map((key) => key.props.accessibilityLabel),
    ).toEqual(['Film 51, à voir', 'Film 53, à voir', 'Film 52, à voir']);
    // Mine is ticked, seen is said.
    expect([plus('Film 1'), plus('Film 2')]).toEqual([false, true]);
    expect(screen.queryByRole('togglebutton', { name: 'Film 12, à voir' })).toBeNull();
    await press('Film 12, déjà vu, Tous publics');
    expect(router.push).toHaveBeenLastCalledWith('/film/12');
    await press('Tout voir, Pour toi');
    expect(router.push).toHaveBeenLastCalledWith('/rechercher/pour-toi');
    await press('Tout voir, Mieux notés');
    expect(router.push).toHaveBeenLastCalledWith('/rechercher/mieux-notes');
  });

  it('says the films are coming', async () => {
    api.discoverFilms.mockReturnValue(new Promise(() => {}));
    await open();
    expect(screen.getByLabelText('Tendances, les films arrivent')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tout voir, Tendances' })).toBeNull();
  });

  it('puts a film aside with « + », and back, or says why it cannot', async () => {
    await open();
    await press('Film 1, à voir');
    expect(plus('Film 1')).toBe(true);
    expect(api.addToMyList).toHaveBeenCalledWith(1);
    await press('Film 1, à voir');
    expect(plus('Film 1')).toBe(false);
    await wait();
    expect(api.removeFromMyList).toHaveBeenCalledWith(1);
    api.addToMyList.mockRejectedValueOnce(new films.FilmsError('Pas à ton âge.', 403));
    await press('Film 1, à voir');
    await wait();
    expect(plus('Film 1')).toBe(false);
    expect(screen.getByText('Pas à ton âge.')).toBeTruthy();
    await wait(7000);
    expect(screen.queryByText('Pas à ton âge.')).toBeNull();
  });

  it('does not let a late answer undo a « + »', async () => {
    let answer: (mine: { toSee: number[]; seen: number[]; liked: number[] }) => void = () => {};
    api.getMyFilms.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    api.getMyFilms.mockResolvedValueOnce({ toSee: [1, 2], seen: [], liked: [] });
    await open();
    await press('Film 1, à voir');
    await act(async () => answer({ toSee: [2], seen: [], liked: [] }));
    await wait();
    expect(api.getMyFilms).toHaveBeenCalledTimes(2);
    expect([plus('Film 1'), plus('Film 2')]).toEqual([true, true]);
  });

  it('explains « Pour toi » at first, and fills it as soon as it can', async () => {
    api.getForYou.mockResolvedValueOnce({ missing: 3, groups: [] });
    api.getMyFilms.mockResolvedValue({ toSee: [], seen: [], liked: [] });
    await open();
    expect(
      screen.getByText('Touche le + sur trois films qui te tentent, et je remplis ce rayon.'),
    ).toBeTruthy();
    api.getForYou.mockResolvedValueOnce({ missing: 2, groups: [] });
    await press('Film 1, à voir');
    await wait();
    expect(screen.getByText('Encore deux films à ajouter, et je remplis ce rayon.')).toBeTruthy();
    api.getForYou.mockResolvedValueOnce({ missing: 0, groups: [] });
    await press('Film 2, à voir');
    await wait();
    expect(screen.getByText(/^Rien à te conseiller pour l’instant/)).toBeTruthy();
    // Nothing is missing any more: « + » does not ask again.
    await press('Film 11, à voir');
    await wait();
    expect(api.getForYou).toHaveBeenCalledTimes(3);
  });

  it('gives each shelf another try', async () => {
    api.discoverFilms.mockRejectedValueOnce(down());
    api.getForYou.mockRejectedValueOnce(down());
    await open();
    expect(screen.getAllByText('Ce rayon n’est pas venu.')).toHaveLength(2);
    expect(plus('Film 11')).toBe(false);
    await press('Réessayer');
    await wait();
    expect(shelf('Pour toi').getByText('Film 51')).toBeTruthy();
    await press('Réessayer');
    await wait();
    expect(shelf('Tendances').getByText('Film 1')).toBeTruthy();
  });

  it('says there is no network, or that the catalogue is down, and tries again', async () => {
    api.discoverFilms.mockRejectedValue(offline());
    await open();
    expect(screen.getByRole('header', { name: 'Pas de connexion' })).toBeTruthy();
    api.discoverFilms.mockRejectedValue(down());
    await press('Réessayer');
    await wait();
    expect(screen.getByText('Le catalogue ne répond pas.')).toBeTruthy();
    api.discoverFilms.mockResolvedValue(page([1]));
    await press('Réessayer');
    await wait();
    expect(shelf('Populaires').getByText('Film 1')).toBeTruthy();
  });

  it('stands the hint over Bobine when the text is large', async () => {
    const size = jest
      .spyOn(jest.requireActual('react-native'), 'useWindowDimensions')
      .mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1.8 });
    api.getForYou.mockResolvedValue({ missing: 1, groups: [] });
    await open();
    expect(screen.getByText('Encore un film à ajouter, et je remplis ce rayon.')).toBeTruthy();
    expect(screen.getByTestId('bobine-pointe', { includeHiddenElements: true })).toBeTruthy();
    size.mockRestore();
  });
});

describe('Chercher un titre', () => {
  const type = async (text: string) => {
    await fireEvent.changeText(screen.getByLabelText('Titre du film à chercher'), text);
    await wait(500);
  };
  beforeEach(async () => {
    await render(<Find />);
    await wait();
  });

  it('searches after a pause, then loads the next page at the end', async () => {
    api.searchFilms.mockResolvedValueOnce(page([31, 2, 12], 1, 2));
    await fireEvent.changeText(screen.getByLabelText('Titre du film à chercher'), 'cor');
    expect(screen.getByText('Je cherche…')).toBeTruthy();
    expect(api.searchFilms).not.toHaveBeenCalled();
    await wait(500);
    expect(api.searchFilms).toHaveBeenCalledWith('cor', 1, expect.anything());
    expect(screen.getByText('Plus de 3 films trouvés')).toBeTruthy();
    const found = within(screen.getByTestId('results'));
    expect(
      found.getByRole('togglebutton', { name: 'Film 2, à voir' }).props.accessibilityState,
    ).toEqual({ checked: true });
    expect(found.getByText('Vu', { includeHiddenElements: true })).toBeTruthy();
    expect(
      found.getByRole('button', { name: 'Film 12, Tous publics, 2001, déjà vu' }),
    ).toBeTruthy();
    // A film already there is not shown twice.
    api.searchFilms.mockResolvedValueOnce(page([31, 33], 2, 2));
    await fireEvent(screen.getByTestId('results'), 'endReached');
    expect(api.searchFilms).toHaveBeenLastCalledWith('cor', 2, expect.anything());
    expect(screen.getByText('4 films trouvés')).toBeTruthy();
    await press('Film 33, Tous publics, 2001');
    expect(router.push).toHaveBeenCalledWith('/film/33');
    await press('Film 33, à voir');
    expect(api.addToMyList).toHaveBeenCalledWith(33);
    // The last page: nothing more to ask.
    await fireEvent(screen.getByTestId('results'), 'endReached');
    expect(api.searchFilms).toHaveBeenCalledTimes(2);
    // And the shelves come back as they were.
    await press('Effacer');
    expect(screen.queryByTestId('results')).toBeNull();
    expect(api.discoverFilms).toHaveBeenCalledTimes(3);
  });

  it('keeps the films when a next page fails, and tries it again', async () => {
    api.searchFilms.mockResolvedValueOnce(page([31], 1, 3)).mockRejectedValueOnce(down());
    await type('cor');
    await fireEvent(screen.getByTestId('results'), 'endReached');
    expect(screen.getByText('La suite n’est pas venue.')).toBeTruthy();
    expect(screen.getByText('Film 31')).toBeTruthy();
    // Pages left empty by my age are skipped.
    api.searchFilms.mockResolvedValueOnce(page([], 2, 3)).mockResolvedValueOnce(page([32], 3, 3));
    await press('Réessayer');
    await wait();
    expect(screen.getByText('2 films trouvés')).toBeTruthy();
    expect(screen.queryByText('La suite n’est pas venue.')).toBeNull();
  });

  it('says when nothing is found, and leads back to the shelves', async () => {
    api.searchFilms.mockResolvedValue(page([], 1, 0));
    await type('dunne');
    expect(screen.getByRole('header', { name: 'Rien pour «\u00a0dunne\u00a0»' })).toBeTruthy();
    await press('Revenir aux rayons');
    expect(screen.queryByTestId('results')).toBeNull();
    api.searchFilms.mockRejectedValueOnce(offline());
    await type('dune');
    expect(screen.getByRole('header', { name: 'Pas de connexion' })).toBeTruthy();
    api.searchFilms.mockResolvedValueOnce({
      page: 1,
      totalPages: 1,
      results: [film(41, { title: 'Dune', year: null })],
    });
    await press('Réessayer');
    await wait(500);
    expect(screen.getByText('1 film trouvé')).toBeTruthy();
    expect(screen.getByText('Date inconnue')).toBeTruthy();
  });

  it('empties the field with the phone’s back key, before leaving', async () => {
    const listen = jest.spyOn(BackHandler, 'addEventListener');
    await screen.unmount();
    await render(<Find />);
    const back = () => listen.mock.calls.at(-1)![1]({} as never);
    await wait();
    api.searchFilms.mockResolvedValue(page([31]));
    expect(back()).toBe(false);
    await type('cor');
    expect(screen.getByTestId('results')).toBeTruthy();
    await act(async () => expect(back()).toBe(true));
    expect(screen.queryByTestId('results')).toBeNull();
    expect(back()).toBe(false);
  });
});

describe('Un rayon ouvert', () => {
  const open = async (rayon: string) => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ rayon });
    await render(<OpenShelf />);
    await wait();
  };
  const last = () => api.discoverFilms.mock.calls.at(-1)!.slice(0, 2);

  it('shows its films for as long as one scrolls, and goes back', async () => {
    api.discoverFilms
      .mockResolvedValueOnce(page([1, 2, 12], 1, 3))
      .mockResolvedValueOnce(page([4], 2, 3));
    await open('populaires');
    expect(screen.getByRole('header', { name: 'Populaires' })).toBeTruthy();
    expect(screen.getByText('Sans filtre')).toBeTruthy();
    expect([plus('Film 1'), plus('Film 2')]).toEqual([false, true]);
    await fireEvent(screen.getByTestId('wall'), 'endReached');
    expect(last()).toEqual([{ list: 'populaires', genres: [], decade: null }, 2]);
    await press('Film 4, Tous publics');
    expect(router.push).toHaveBeenCalledWith('/film/4');
    api.addToMyList.mockRejectedValueOnce(down());
    await press('Film 4, à voir');
    await wait();
    expect(screen.getByText('Le catalogue ne répond pas.')).toBeTruthy();
    await press('Retour à Rechercher');
    expect(router.dismissTo).toHaveBeenCalledWith('/rechercher');
  });

  it('narrows with the remote: shelf, decade and genres', async () => {
    await open('mieux-notes');
    await press('Filtrer');
    expect(screen.getAllByText('Sans filtre')).toHaveLength(2);
    await press('années 90');
    await press('Genres : tous');
    await press('Horreur');
    await press('Comédie');
    await press('Retour aux réglages');
    expect(screen.getByRole('button', { name: 'Genres : comédie et horreur' })).toBeTruthy();
    // Several quick presses, one call.
    expect(api.discoverFilms).toHaveBeenCalledTimes(1);
    await wait(600);
    expect(api.discoverFilms).toHaveBeenCalledTimes(2);
    expect(last()).toEqual([{ list: 'mieux-notes', genres: [27, 35], decade: '1990' }, 1]);
    expect(screen.getByText('Comédie, horreur, années 90')).toBeTruthy();
    expect(screen.getByText('Comédie, horreur, 90')).toBeTruthy();
    await press('Genres : comédie et horreur');
    await press('Horreur');
    await press('Fermer');
    await wait(600);
    expect(screen.getByText('Comédie, années 90')).toBeTruthy();
    // Putting the remote down is no reason to look again.
    expect(api.discoverFilms).toHaveBeenCalledTimes(3);
  });

  it('leaves the trends, which TMDB cannot narrow, for « Populaires »', async () => {
    await open('nimporte');
    expect(screen.getByRole('header', { name: 'Tendances' })).toBeTruthy();
    expect(screen.getByText('On en parle cette semaine')).toBeTruthy();
    await press('Filtrer');
    await press('Toutes les époques');
    expect(screen.getByRole('header', { name: 'Tendances' })).toBeTruthy();
    await press('avant 1970');
    await wait(600);
    expect(last()).toEqual([{ list: 'populaires', genres: [], decade: 'avant-1970' }, 1]);
    expect(screen.getAllByText('Avant 1970')).toHaveLength(2);
    await press('Tendances');
    await wait(600);
    expect(last()).toEqual([{ list: 'tendances', genres: [], decade: null }, 1]);
    await press('Mieux notés');
    await press('années 2000');
    await press('Tout enlever');
    await wait(600);
    expect(last()).toEqual([{ list: 'mieux-notes', genres: [], decade: null }, 1]);
  });

  it('says when the filters leave nothing, or when it cannot open', async () => {
    api.discoverFilms.mockRejectedValueOnce(down());
    await open('populaires');
    expect(screen.getByText('Le catalogue ne répond pas.')).toBeTruthy();
    api.discoverFilms.mockResolvedValueOnce(page([], 1, 0));
    await press('Réessayer');
    expect(screen.getByText('Je remplis le rayon…')).toBeTruthy();
    await wait();
    expect(screen.getByText('Rien dans ce rayon')).toBeTruthy();
    await press('Enlever les filtres');
    await wait();
    expect(screen.getByText('Film 11')).toBeTruthy();
  });
});

describe('« Pour toi », ouvert', () => {
  const open = async () => {
    await render(<ForYouShelf />);
    await wait();
  };

  it('says why each film is there', async () => {
    await open();
    expect(screen.getByRole('header', { name: 'Parce que tu as aimé Coraline' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Parce que tu veux voir Alien' })).toBeTruthy();
    await press('Film 53, à voir');
    expect(plus('Film 53')).toBe(true);
    await press('Film 53, Tous publics');
    expect(router.push).toHaveBeenCalledWith('/film/53');
    api.addToMyList.mockRejectedValueOnce(down());
    await press('Film 51, à voir');
    await wait();
    expect(screen.getByText('Le catalogue ne répond pas.')).toBeTruthy();
    await act(() => screen.getByTestId('reasons').props.refreshControl.props.onRefresh());
    expect(api.getForYou).toHaveBeenCalledTimes(2);
  });

  it('says what it is waiting for, or why it cannot open', async () => {
    let fail: (error: unknown) => void = () => {};
    api.getForYou.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    await render(<ForYouShelf />);
    expect(screen.getByText('Je cherche ce qui te plairait…')).toBeTruthy();
    fail(offline());
    await wait();
    expect(screen.getByText(films.OFFLINE)).toBeTruthy();
    api.getForYou.mockResolvedValueOnce({ missing: 2, groups: [] });
    await press('Réessayer');
    await wait();
    expect(screen.getByText('Encore deux films à ajouter, et je remplis ce rayon.')).toBeTruthy();
    await press('Revenir aux rayons');
    expect(router.dismissTo).toHaveBeenCalledWith('/rechercher');
  });
});
