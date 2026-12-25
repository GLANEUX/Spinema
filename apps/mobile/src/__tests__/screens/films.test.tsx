import { AccessibilityInfo, Alert, Linking } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type {
  AutoBox,
  CollectionSummary,
  Criterion,
  Film,
  FilmSummary,
  ListedFilm,
} from '@spinema/shared';
import * as SecureStore from 'expo-secure-store';
import * as films from '../../lib/films';
import Find from '../../app/(tabs)/rechercher';
import ToSee from '../../app/(tabs)/a-voir';
import Categories from '../../app/(tabs)/categories';
import Seen from '../../app/vus';
import FilmPage from '../../app/film/[id]';
import OpenBox from '../../app/carton/[id]';
import FillBox from '../../app/carton/ajouter';
import NewBox from '../../app/carton/nouveau';

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    navigate: jest.fn(),
    dismissTo: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
  useLocalSearchParams: jest.fn(() => ({ id: '1' })),
  useIsFocused: () => true,
  // Focus = mount, in these tests.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
}));
jest.mock('../../lib/auth', () => ({ authClient: { getCookie: jest.fn(async () => '') } }));
jest.mock('../../lib/films', () => {
  const actual = jest.requireActual('../../lib/films');
  return {
    ...actual,
    searchFilms: jest.fn(),
    discoverFilms: jest.fn(),
    getFilm: jest.fn(),
    getMyList: jest.fn(),
    addToMyList: jest.fn(),
    removeFromMyList: jest.fn(),
    getSeen: jest.fn(),
    markSeen: jest.fn(),
    unmarkSeen: jest.fn(),
    getCollections: jest.fn(),
    createCollection: jest.fn(),
    renameCollection: jest.fn(),
    deleteCollection: jest.fn(),
    getCollection: jest.fn(),
    addToCollection: jest.fn(),
    fillCollection: jest.fn(),
    removeFromCollection: jest.fn(),
    getCategories: jest.fn(),
  };
});

const NAMES = [
  'searchFilms',
  'discoverFilms',
  'getFilm',
  'getMyList',
  'addToMyList',
  'removeFromMyList',
  'getSeen',
  'markSeen',
  'unmarkSeen',
  'getCollections',
  'createCollection',
  'renameCollection',
  'deleteCollection',
  'getCollection',
  'addToCollection',
  'fillCollection',
  'removeFromCollection',
  'getCategories',
] as const;
const api = films as unknown as Record<(typeof NAMES)[number], jest.Mock>;
const summary = (tmdbId: number, extra: Partial<FilmSummary> = {}): FilmSummary => ({
  tmdbId,
  title: `Film ${tmdbId}`,
  originalTitle: `Film ${tmdbId}`,
  year: 2001,
  posterPath: null,
  certification: 'TP',
  ...extra,
});
const film = (extra: Partial<Film> = {}): Film => ({
  ...summary(1, { title: 'Coraline', originalTitle: 'Coraline (VO)', posterPath: '/p.jpg' }),
  releaseDate: '2009-02-05',
  backdropPath: '/b.jpg',
  runtime: 100,
  genres: ['Animation', 'Fantastique'],
  overview: 'Une porte secrète.',
  voteAverage: 7.8,
  originalLanguage: 'en',
  countries: ['US'],
  countryNames: ['États-Unis'],
  watch: null,
  addedAt: null,
  directors: [{ id: 7, name: 'Henry Selick' }],
  cast: [{ id: 9, name: 'Dakota Fanning', character: 'Coraline' }],
  trailerYoutubeKey: 'abc',
  inMyList: false,
  seen: false,
  collectionIds: [],
  ...extra,
});
const listed = (tmdbId: number, extra: Partial<ListedFilm> = {}): ListedFilm => ({
  ...summary(tmdbId),
  addedAt: '2026-01-01T12:00:00.000Z',
  runtime: 100,
  voteAverage: 7,
  seen: false,
  ...extra,
});
const box = (id: string, name: string, tmdbIds: number[] = []): CollectionSummary => ({
  id,
  name,
  tmdbIds,
  previews: tmdbIds.slice(0, 4).map((tmdbId) => ({ tmdbId, posterPath: null })),
});
const autoBox = (key: string, label: string, tmdbIds: number[]): AutoBox => ({
  key,
  criterion: key.split(':')[0] as Criterion,
  label,
  tmdbIds,
  previews: tmdbIds.slice(0, 4).map((tmdbId) => ({ tmdbId, posterPath: `/${tmdbId}.jpg` })),
});
/** Any key: a button, or one of a choice (radio, checkbox, switch). */
const keyNamed = (name: string | RegExp) =>
  (['button', 'radio', 'checkbox', 'switch', 'togglebutton'] as const)
    .map((role) => screen.queryByRole(role, { name }))
    .find(Boolean) ?? screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(keyNamed(name));

beforeEach(() => {
  jest.clearAllMocks();
  // No answer left over from another test.
  for (const name of NAMES) api[name].mockReset();
  // Tickets stay their usual time.
  jest.spyOn(AccessibilityInfo, 'getRecommendedTimeoutMillis').mockImplementation(async (ms) => ms);
  api.getMyList.mockResolvedValue([]);
  api.getSeen.mockResolvedValue([]);
  api.getCollections.mockResolvedValue([]);
  api.getCategories.mockResolvedValue([]);
});

describe('Rechercher', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    api.discoverFilms.mockResolvedValue({ page: 1, totalPages: 1, results: [summary(9)] });
  });
  afterEach(() => jest.useRealTimers());
  const search = async (text: string) => {
    await fireEvent.changeText(screen.getByLabelText('Rechercher un film'), text);
    await act(() => jest.advanceTimersByTimeAsync(500));
  };

  it('searches after a pause, then loads the next page at the end', async () => {
    api.getMyList.mockResolvedValue([listed(2)]);
    api.searchFilms
      .mockResolvedValueOnce({ page: 1, totalPages: 2, results: [summary(1), summary(2)] })
      .mockResolvedValueOnce({ page: 2, totalPages: 2, results: [summary(3)] });
    await render(<Find />);
    await fireEvent.changeText(screen.getByLabelText('Rechercher un film'), 'cor');
    expect(screen.getByText('Je fouille les bacs…')).toBeTruthy();
    await act(() => jest.advanceTimersByTimeAsync(500));
    expect(api.searchFilms).toHaveBeenCalledWith('cor', 1, expect.anything());
    expect(screen.getByText('2+ trouvés')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Film 2 est dans « À voir »' })).toBeTruthy();
    await fireEvent(screen.getByTestId('results'), 'endReached');
    expect(api.searchFilms).toHaveBeenLastCalledWith('cor', 2, expect.anything());
    expect(screen.getByText('3 trouvés')).toBeTruthy();
    await press('Film 3, 2001, Tous publics');
    expect(router.push).toHaveBeenCalledWith('/film/3');
    await search('');
    expect(screen.queryByText('3 trouvés')).toBeNull();
    expect(screen.getByText('Les tendances de la semaine')).toBeTruthy();
  });

  it('tries the crate again, keeps it when a next page fails, and skips repeated films', async () => {
    api.discoverFilms.mockRejectedValueOnce(
      new films.FilmsError('Le catalogue ne répond pas.', 503),
    );
    await render(<Find />);
    await act(() => jest.advanceTimersByTimeAsync(0));
    expect(screen.getByText('Le catalogue ne répond pas.')).toBeTruthy();
    api.discoverFilms
      .mockResolvedValueOnce({ page: 1, totalPages: 3, results: [summary(1), summary(2)] })
      .mockRejectedValueOnce(new films.FilmsError('Le catalogue ne répond pas.', 503))
      .mockResolvedValueOnce({ page: 2, totalPages: 3, results: [summary(2), summary(3)] });
    await press('Réessayer');
    expect(screen.getByRole('button', { name: 'Ajouter Film 2' })).toBeTruthy();
    await fireEvent(screen.getByTestId('results'), 'endReached');
    expect(screen.getByText('Le bac suivant n’est pas venu.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ajouter Film 1' })).toBeTruthy();
    await press('Réessayer');
    expect(screen.queryByText('Le bac suivant n’est pas venu.')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Ajouter Film 2' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Ajouter Film 3' })).toBeTruthy();
  });

  it('opens on this week’s trends, then narrows by sort, genre and decade', async () => {
    api.discoverFilms
      .mockResolvedValueOnce({ page: 1, totalPages: 3, results: [summary(1)] })
      .mockResolvedValueOnce({ page: 2, totalPages: 3, results: [summary(2)] });
    await render(<Find />);
    await act(() => jest.advanceTimersByTimeAsync(0));
    const shelf = (list: string, genre: number | null = null, decade: string | null = null) => [
      { list, genre, decade },
      1,
      expect.anything(),
    ];
    expect(api.discoverFilms).toHaveBeenLastCalledWith(...shelf('tendances'));
    expect(screen.getByText('Les tendances de la semaine')).toBeTruthy();
    await fireEvent(screen.getByTestId('results'), 'endReached');
    expect(api.discoverFilms).toHaveBeenLastCalledWith(
      { list: 'tendances', genre: null, decade: null },
      2,
      expect.anything(),
    );
    expect(screen.getByRole('button', { name: 'Ajouter Film 2' })).toBeTruthy();

    // A genre leaves the trends for the most popular.
    await press('horreur');
    await act(() => jest.advanceTimersByTimeAsync(0));
    expect(api.discoverFilms).toHaveBeenLastCalledWith(...shelf('populaires', 27));
    expect(screen.getByText('Les plus populaires en horreur')).toBeTruthy();
    await press('Mieux notés');
    await press('années 90');
    await act(() => jest.advanceTimersByTimeAsync(0));
    expect(api.discoverFilms).toHaveBeenLastCalledWith(...shelf('mieux-notes', 27, '1990'));
    expect(screen.getByText('Les mieux notés en horreur des années 90')).toBeTruthy();
    await press('tous les genres');
    await press('avant 1970');
    await act(() => jest.advanceTimersByTimeAsync(0));
    expect(screen.getByText('Les mieux notés d’avant 1970')).toBeTruthy();
    await press('toutes les époques');
    await press('Populaires');
    await act(() => jest.advanceTimersByTimeAsync(0));
    expect(screen.getByText('Les plus populaires')).toBeTruthy();
    // Back to the trends: the genre and decade go.
    await press('horreur');
    await press('Tendances');
    await act(() => jest.advanceTimersByTimeAsync(0));
    expect(api.discoverFilms).toHaveBeenLastCalledWith(...shelf('tendances'));
  });

  it('adds a film, and takes it back if the API refuses', async () => {
    api.searchFilms.mockResolvedValue({ page: 1, totalPages: 1, results: [summary(1)] });
    await render(<Find />);
    await search('x');
    expect(screen.getByText('1 trouvé')).toBeTruthy();
    api.addToMyList.mockRejectedValueOnce(new films.FilmsError('Pas à ton âge.', 403));
    await press('Ajouter Film 1');
    expect(await screen.findByText('Pas à ton âge.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ajouter Film 1' })).toBeTruthy();
    api.addToMyList.mockResolvedValueOnce({ film: summary(1) });
    await press('Ajouter Film 1');
    expect(screen.getByRole('button', { name: 'Film 1 est dans « À voir »' })).toBeTruthy();
  });

  it('says when nothing is found, or when the catalogue is down', async () => {
    api.searchFilms.mockResolvedValueOnce({ page: 1, totalPages: 0, results: [] });
    await render(<Find />);
    await search('zzz');
    expect(screen.getByText('Aucun film trouvé.')).toBeTruthy();
    api.searchFilms.mockRejectedValueOnce(new films.FilmsError('Le catalogue ne répond pas.', 503));
    await search('zzzz');
    expect(screen.getByText('Le catalogue ne répond pas.')).toBeTruthy();
  });
});

describe('Fiche film', () => {
  beforeEach(() => (useLocalSearchParams as jest.Mock).mockReturnValue({ id: '1' }));
  const isOn = (name: string) =>
    screen.getByRole('togglebutton', { name }).props.accessibilityState.checked as boolean;
  const undo = () => press('Annuler');

  it('shows the back of the box and opens the trailer in YouTube', async () => {
    api.getFilm.mockResolvedValue(film({ inMyList: true, addedAt: new Date().toISOString() }));
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<FilmPage />);
    expect(await screen.findByRole('header', { name: 'Coraline' })).toBeTruthy();
    expect(api.getFilm).toHaveBeenCalledWith(1, expect.anything());
    expect(screen.getByText('Titre original : Coraline (VO)')).toBeTruthy();
    expect(screen.getByText('Un film de Henry Selick')).toBeTruthy();
    expect(screen.getByText('avec Dakota Fanning')).toBeTruthy();
    expect(screen.getByText('Animation et fantastique')).toBeTruthy();
    expect(screen.getByLabelText('Durée 1\u00a0h\u00a040')).toBeTruthy();
    expect(screen.getByLabelText('Note 7,8 sur 10')).toBeTruthy();
    expect(screen.getByLabelText('Sorti en 2001')).toBeTruthy();
    expect(screen.getByText('Tous publics')).toBeTruthy();
    expect(screen.getByText('États-Unis, 5\u00a0février 2009')).toBeTruthy();
    expect(screen.getByText('Ajouté aujourd’hui')).toBeTruthy();
    // An API that does not know where to watch it: nothing is claimed.
    expect(screen.queryByText('Où le regarder')).toBeNull();
    await press('Bande-annonce');
    expect(open).toHaveBeenCalledWith('https://www.youtube.com/watch?v=abc');
  });

  it('says where to watch it in France, and names JustWatch', async () => {
    const offer = (id: number, extra = {}) => ({
      id,
      name: `Plateforme ${id}`,
      logoPath: `/${id}.jpg`,
      kinds: ['abonnement' as const],
      ...extra,
    });
    api.getFilm.mockResolvedValue(
      film({
        watch: [
          offer(1),
          offer(2, { kinds: ['location', 'achat'], logoPath: null }),
          offer(3, { kinds: ['pub'] }),
          offer(4),
          offer(5),
          offer(6),
        ],
      }),
    );
    await render(<FilmPage />);
    expect(await screen.findByRole('header', { name: 'Où le regarder' })).toBeTruthy();
    expect(screen.getByText('Location ou achat')).toBeTruthy();
    expect(screen.getByText('Gratuit avec pub')).toBeTruthy();
    expect(screen.getByText('Source : JustWatch')).toBeTruthy();
    expect(screen.queryByText('Plateforme 5')).toBeNull();
    await press('Voir les 2 autres plateformes');
    expect(screen.getByText('Plateforme 6')).toBeTruthy();
    expect(screen.queryByText(/autres plateformes/)).toBeNull();
  });

  it('says when it is nowhere in France', async () => {
    api.getFilm.mockResolvedValue(film({ watch: [] }));
    await render(<FilmPage />);
    expect(await screen.findByText('Sur aucune plateforme en France pour l’instant.')).toBeTruthy();
    expect(screen.getByText('Source : JustWatch')).toBeTruthy();
  });

  it('adds to and removes from my list without closing, and undoes from the ticket', async () => {
    api.getFilm.mockResolvedValue(film());
    api.addToMyList.mockResolvedValue({ film: summary(1) });
    api.removeFromMyList.mockResolvedValue(undefined);
    await render(<FilmPage />);
    await screen.findByText('Coraline');
    await press('À voir');
    expect(api.addToMyList).toHaveBeenCalledWith(1);
    expect(await screen.findByText('Ajouté à tes films à voir')).toBeTruthy();
    expect(isOn('À voir')).toBe(true);
    await undo();
    expect(api.removeFromMyList).toHaveBeenCalledWith(1);
    expect(isOn('À voir')).toBe(false);
    expect(screen.queryByTestId('ticket')).toBeNull();

    await press('À voir');
    await screen.findByText('Ajouté à tes films à voir');
    await press('À voir');
    expect(await screen.findByText('Retiré de tes films à voir')).toBeTruthy();
    await undo();
    expect(api.addToMyList).toHaveBeenCalledTimes(3);
    expect(isOn('À voir')).toBe(true);
    expect(router.back).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('goes back to what it was, and says why, when a change is refused', async () => {
    api.getFilm.mockResolvedValue(film());
    await render(<FilmPage />);
    await screen.findByText('Coraline');
    api.markSeen.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await press('Je l’ai vu');
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    expect(isOn('Je l’ai vu')).toBe(false);
    expect(screen.queryByTestId('ticket')).toBeNull();
    api.markSeen.mockResolvedValueOnce({ film: { ...summary(1), seen: true } });
    await press('Je l’ai vu');
    expect(await screen.findByText('Rangé dans tes films déjà vus')).toBeTruthy();
    expect(screen.queryByText(films.OFFLINE)).toBeNull();
  });

  it('is either to see or seen, never both', async () => {
    api.getFilm.mockResolvedValue(film({ inMyList: true }));
    await render(<FilmPage />);
    await screen.findByText('Coraline');
    expect(isOn('À voir')).toBe(true);
    await press('Je l’ai vu');
    expect(await screen.findByText('Rangé dans tes films déjà vus')).toBeTruthy();
    expect(isOn('Je l’ai vu')).toBe(true);
    expect(isOn('À voir')).toBe(false);
    await undo();
    expect(api.unmarkSeen).toHaveBeenCalledTimes(1);
    expect(isOn('À voir')).toBe(true);

    await press('Je l’ai vu');
    await screen.findByText('Rangé dans tes films déjà vus');
    await press('À voir');
    expect(await screen.findByText('Remis dans tes films à voir')).toBeTruthy();
    expect(api.unmarkSeen).toHaveBeenCalledTimes(2);
    expect(api.addToMyList).not.toHaveBeenCalled();
    await undo();
    expect(api.markSeen).toHaveBeenCalledTimes(3);
    expect(isOn('Je l’ai vu')).toBe(true);
    await press('Je l’ai vu');
    expect(await screen.findByText('Remis dans tes films à voir')).toBeTruthy();
    await undo();
    expect(isOn('Je l’ai vu')).toBe(true);
  });

  it('takes a film seen, and in no list, back to those to see', async () => {
    api.getFilm.mockResolvedValue(film({ seen: true }));
    await render(<FilmPage />);
    await screen.findByText('Coraline');
    await press('À voir');
    expect(await screen.findByText('Remis dans tes films à voir')).toBeTruthy();
    expect(api.addToMyList).toHaveBeenCalledWith(1);
    expect(api.unmarkSeen).toHaveBeenCalledWith(1);
    await undo();
    expect(api.markSeen).toHaveBeenCalledWith(1);
    expect(api.removeFromMyList).toHaveBeenCalledWith(1);
    await press('Je l’ai vu');
    expect(await screen.findByText('Retiré de tes films déjà vus')).toBeTruthy();
  });

  it('files the film in boxes, told and undone at once when the sheet closes', async () => {
    api.getFilm.mockResolvedValue(film({ collectionIds: ['c1'] }));
    api.getCollections.mockResolvedValue([
      box('c1', 'DVD', [1]),
      box('c2', 'Horreur', [5]),
      box('c3', 'Doudous'),
    ]);
    await render(<FilmPage />);
    await screen.findByText('Coraline');
    const checked = (name: string) =>
      screen.getByRole('checkbox', { name }).props.accessibilityState.checked as boolean;
    await press('Dans un carton, déjà rangé');
    expect(checked('DVD, 1 film')).toBe(true);
    // Looked at, nothing changed: nothing to tell.
    await press('C’est bon');
    expect(screen.queryByTestId('ticket')).toBeNull();

    await press('Dans un carton, déjà rangé');
    await press('Horreur, 1 film');
    expect(api.addToCollection).toHaveBeenLastCalledWith('c2', 1);
    expect(checked('Horreur, 2 films')).toBe(true);
    await press('C’est bon');
    expect(await screen.findByText('Rangé dans «\u00a0Horreur\u00a0»')).toBeTruthy();
    await undo();
    expect(api.removeFromCollection).toHaveBeenLastCalledWith('c2', 1);

    await press('Dans un carton, déjà rangé');
    await press('DVD, 1 film');
    await press('C’est bon');
    expect(await screen.findByText('Sorti de «\u00a0DVD\u00a0»')).toBeTruthy();
    await undo();
    expect(api.addToCollection).toHaveBeenLastCalledWith('c1', 1);

    await press('Dans un carton, déjà rangé');
    await press('Horreur, 1 film');
    await press('Doudous, 0 film');
    await press('C’est bon');
    expect(await screen.findByText('Rangé dans 2 cartons')).toBeTruthy();
    await press('Dans un carton, déjà rangé');
    await press('DVD, 1 film');
    await press('Horreur, 2 films');
    await press('C’est bon');
    expect(await screen.findByText('Sorti de 2 cartons')).toBeTruthy();
    await press('Dans un carton, déjà rangé');
    await press('Doudous, 1 film');
    await press('DVD, 0 film');
    await press('C’est bon');
    expect(await screen.findByText('Changé de carton')).toBeTruthy();
  });

  it('files in a new box, and says on the sheet when it is refused', async () => {
    api.getFilm.mockResolvedValue(film());
    await render(<FilmPage />);
    await screen.findByText('Coraline');
    await press('Dans un carton');
    expect(screen.getByText(/Tu n’as pas encore de carton/)).toBeTruthy();
    await press('Nouveau carton');
    await fireEvent.press(screen.getByRole('link', { name: 'Annuler' }));
    await press('Nouveau carton');
    await press('Créer et ranger');
    expect(screen.getByText('Donne un nom au carton.')).toBeTruthy();
    api.createCollection.mockRejectedValueOnce(
      new films.FilmsError('Tu as déjà un carton à ce nom.', 409),
    );
    await fireEvent.changeText(screen.getByLabelText('Nom du carton'), 'DVD');
    await press('Créer et ranger');
    expect(await screen.findByText('Tu as déjà un carton à ce nom.')).toBeTruthy();
    api.createCollection.mockResolvedValueOnce(box('c3', 'Doudous'));
    api.addToCollection.mockRejectedValueOnce(new films.FilmsError('Pas à ton âge.', 403));
    await fireEvent.changeText(screen.getByLabelText('Nom du carton'), 'Doudous');
    await press('Créer et ranger');
    expect(api.addToCollection).toHaveBeenLastCalledWith('c3', 1);
    expect((await screen.findAllByText('Pas à ton âge.')).length).toBeGreaterThan(0);
    await press('C’est bon');
    expect(screen.queryByTestId('ticket')).toBeNull();
  });

  it('still works when the boxes cannot be loaded, and asks for them again', async () => {
    api.getFilm.mockResolvedValue(film());
    api.getCollections.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await render(<FilmPage />);
    expect(await screen.findByText('Coraline')).toBeTruthy();
    expect(screen.queryByText(films.OFFLINE)).toBeNull();
    api.getCollections.mockResolvedValueOnce([box('c1', 'DVD')]);
    await press('Dans un carton');
    expect(await screen.findByRole('checkbox', { name: 'DVD, 0 film' })).toBeTruthy();
    expect(screen.queryByText(films.OFFLINE)).toBeNull();
  });

  it('handles a sparse film: no trailer, no backdrop, unrated, short', async () => {
    api.getFilm.mockResolvedValue(
      film({
        title: 'Court',
        originalTitle: 'Court',
        posterPath: null,
        backdropPath: null,
        trailerYoutubeKey: null,
        certification: null,
        releaseDate: null,
        runtime: 12,
        overview: '',
        directors: [],
        cast: [],
        genres: [],
        year: null,
        voteAverage: null,
        countries: [],
        countryNames: [],
      }),
    );
    await render(<FilmPage />);
    expect(await screen.findByText('Pas encore de résumé en français.')).toBeTruthy();
    expect(screen.getByText('12\u00a0min')).toBeTruthy();
    expect(screen.getByText('Non classé')).toBeTruthy();
    expect(screen.queryByText(/Titre original/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Bande-annonce' })).toBeNull();
  });

  it('says why it cannot open, retries, and closes', async () => {
    api.getFilm.mockRejectedValueOnce(
      new films.FilmsError('Ce film n’est pas disponible à ton âge.', 403),
    );
    await render(<FilmPage />);
    expect(await screen.findByText('Ce film n’est pas disponible à ton âge.')).toBeTruthy();
    api.getFilm.mockResolvedValueOnce(film());
    await press('Réessayer');
    expect(await screen.findByText('Coraline')).toBeTruthy();
    await press('Fermer la fiche');
    expect(router.back).toHaveBeenCalled();
    (router.canGoBack as jest.Mock).mockReturnValueOnce(false);
    await press('Fermer la fiche');
    expect(router.replace).toHaveBeenCalledWith('/');
  });
});

describe('À voir', () => {
  const titles = () =>
    screen
      .getAllByRole('button', { name: /^Film \d+/ })
      .map((node) => String(node.props.accessibilityLabel).split(',')[0]);

  it('invites to find films when empty', async () => {
    await render(<ToSee />);
    expect(await screen.findByText('Je dors, réveille-moi')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Trier' })).toBeNull();
    await press('Rechercher des films');
    expect(router.navigate).toHaveBeenCalledWith('/rechercher');
  });

  it('says it is loading', async () => {
    api.getMyList.mockReturnValue(new Promise(() => {}));
    await render(<ToSee />);
    expect(screen.getByText('Je range tes films…')).toBeTruthy();
  });

  it('shows the films to see, without those already seen, and opens them', async () => {
    api.getMyList.mockResolvedValue([
      ...Array.from({ length: 12 }, (_, i) => listed(i + 1)),
      listed(13, { seen: true }),
    ]);
    await render(<ToSee />);
    expect(await screen.findByText('12 films')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Film 13/ })).toBeNull();
    await press('Film 5, Tous publics');
    expect(router.push).toHaveBeenCalledWith('/film/5');
  });

  it('switches between posters and lying boxes, and remembers it', async () => {
    api.getMyList.mockResolvedValue([listed(1), listed(2)]);
    await render(<ToSee />);
    await screen.findByText('2 films');
    expect(keyNamed('Affiches').props.accessibilityState).toMatchObject({ checked: true });
    await press('Tranches');
    expect(keyNamed('Tranches').props.accessibilityState).toMatchObject({ checked: true });
    expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith(
      'spinema_a_voir',
      JSON.stringify({ view: 'tranches', sort: null }),
    );
    await press('Film 2, Tous publics');
    expect(router.push).toHaveBeenCalledWith('/film/2');
    await press('Affiches');
    expect(keyNamed('Affiches').props.accessibilityState).toMatchObject({ checked: true });
  });

  it('sorts with the remote, both ways, and shows what it sorts by', async () => {
    api.getMyList.mockResolvedValue([
      listed(1, { runtime: 125 }),
      listed(2, { runtime: 90 }),
      listed(3, { runtime: null }),
    ]);
    await render(<ToSee />);
    await screen.findByText('3 films');
    await press('Trier');
    // Nothing is sorted yet: the last added first.
    expect(screen.getAllByText('Sans tri').length).toBeGreaterThan(1);
    await press('Durée');
    expect(titles()).toEqual(['Film 2', 'Film 1', 'Film 3']);
    expect(keyNamed('Courts d’abord').props.accessibilityState).toMatchObject({ checked: true });
    await press('Longs d’abord');
    expect(titles()).toEqual(['Film 1', 'Film 2', 'Film 3']);
    await press('Fermer');
    expect(screen.queryByText('Courts d’abord')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Film 1, dure 2\u00a0h\u00a005, Tous publics' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Film 3, Tous publics' })).toBeTruthy();
    // The tags follow in the pile.
    await press('Tranches');
    expect(screen.getByText('1\u00a0h\u00a030')).toBeTruthy();
    await press('Trier, trié par Durée, Longs d’abord');
    await press('Sans tri');
    await press('Fermer');
    expect(titles()).toEqual(['Film 1', 'Film 2', 'Film 3']);
    expect(screen.queryByText('1\u00a0h\u00a030')).toBeNull();
    // The rocker alone sorts by date.
    await press('Trier');
    await press('Anciens d’abord');
    expect(keyNamed('Ajout').props.accessibilityState).toMatchObject({ checked: true });
  });

  it('opens as it was left', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce(
      JSON.stringify({ view: 'tranches', sort: { key: 'titre', reversed: true } }),
    );
    api.getMyList.mockResolvedValue([listed(1), listed(2)]);
    await render(<ToSee />);
    await screen.findByText('2 films');
    expect(titles()).toEqual(['Film 2', 'Film 1']);
    expect(keyNamed('Tranches').props.accessibilityState).toMatchObject({ checked: true });
  });

  it('shows an error, and reloads when asked or pulled', async () => {
    api.getMyList.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await render(<ToSee />);
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.getMyList.mockResolvedValueOnce([listed(1)]);
    await press('Réessayer');
    expect(await screen.findByText('1 film')).toBeTruthy();
    expect(screen.queryByText(films.OFFLINE)).toBeNull();
    api.getMyList.mockResolvedValueOnce([listed(1), listed(2)]);
    // Pull to refresh: what the RefreshControl calls.
    const shelf = screen.getByTestId('shelf');
    await act(() => shelf.props.refreshControl.props.onRefresh());
    expect(await screen.findByText('2 films')).toBeTruthy();
  });
});

describe('Déjà vus', () => {
  it('shows the films I saw, and goes back to « Moi »', async () => {
    api.getSeen.mockResolvedValue([{ ...summary(2), seen: true, seenAt: '' }]);
    await render(<Seen />);
    expect(await screen.findByText('1 film')).toBeTruthy();
    await press('Film 2, Tous publics');
    expect(router.push).toHaveBeenCalledWith('/film/2');
    await press('Retour à Moi');
    expect(router.back).toHaveBeenCalled();
    (router.canGoBack as jest.Mock).mockReturnValueOnce(false);
    await press('Retour à Moi');
    expect(router.replace).toHaveBeenCalledWith('/moi');
  });

  it('explains how a film gets there, or why it cannot load', async () => {
    api.getSeen.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await render(<Seen />);
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    await press('Réessayer');
    expect(await screen.findByText('Rien vu pour l’instant')).toBeTruthy();
    await press('Aller à mes films à voir');
    expect(router.dismissTo).toHaveBeenCalledWith('/a-voir');
  });
});

describe('Catégories', () => {
  it('shows my boxes, opens them and goes to make a new one', async () => {
    api.getCollections.mockResolvedValue([
      box('c1', 'DVD', [1, 2, 3, 4, 5]),
      box('c2', 'À deux', [6]),
    ]);
    await render(<Categories />);
    expect(await screen.findByText('2 cartons')).toBeTruthy();
    expect(keyNamed('Mes cartons').props.accessibilityState).toMatchObject({ checked: true });
    await press('DVD, 5 films');
    expect(router.push).toHaveBeenLastCalledWith('/carton/c1');
    await press('Nouveau carton');
    expect(router.push).toHaveBeenLastCalledWith('/carton/nouveau');
  });

  it('sorts the films to see in automatic boxes with the remote, and remembers it', async () => {
    api.getCollections.mockResolvedValue([box('c1', 'DVD', [1])]);
    api.getCategories.mockResolvedValue([
      autoBox('genre:27', 'Horreur', [1, 2]),
      autoBox('epoque:1980', 'Années 80', [1]),
    ]);
    await render(<Categories />);
    expect(await screen.findByText('1 carton')).toBeTruthy();
    await press('Automatiques');
    expect(screen.queryByRole('button', { name: 'Nouveau carton' })).toBeNull();
    await press('Horreur, 2 films');
    expect(router.push).toHaveBeenLastCalledWith({
      pathname: '/carton/[id]',
      params: { id: 'auto', key: 'genre:27' },
    });
    await press('Ranger par');
    expect(keyNamed('Genre').props.accessibilityState).toMatchObject({ checked: true });
    await press('Époque');
    expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith(
      'spinema_categories',
      JSON.stringify({ side: 'automatiques', criterion: 'epoque' }),
    );
    await press('Fermer');
    expect(screen.getByRole('button', { name: 'Années 80, 1 film' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Horreur, 2 films' })).toBeNull();
    // A sort without any box says why.
    await press('Ranger par');
    await press('Réalisateur');
    expect(screen.getByText(/dès que deux de ses films/)).toBeTruthy();
    await press('Langue');
    expect(screen.getByText('Rien à ranger ici pour l’instant.')).toBeTruthy();
  });

  it('opens as it was left', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce(
      JSON.stringify({ side: 'automatiques', criterion: 'duree' }),
    );
    api.getCategories.mockResolvedValue([autoBox('duree:90-120', '1 h 30 à 2 h', [1])]);
    await render(<Categories />);
    expect(await screen.findByRole('button', { name: '1 h 30 à 2 h, 1 film' })).toBeTruthy();
  });

  it('says what each side is for when there is nothing', async () => {
    await render(<Categories />);
    expect(await screen.findByText('Un premier carton ?')).toBeTruthy();
    await press('Nouveau carton');
    expect(router.push).toHaveBeenCalledWith('/carton/nouveau');
    await press('Automatiques');
    expect(screen.getByText('Rien à ranger')).toBeTruthy();
    await press('Rechercher des films');
    expect(router.navigate).toHaveBeenCalledWith('/rechercher');
  });

  it('says it is loading, or why it cannot, and reloads', async () => {
    let fail = (_: Error) => {};
    api.getCollections.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    await render(<Categories />);
    expect(screen.getByText('Je sors les cartons…')).toBeTruthy();
    await act(async () => fail(new films.FilmsError(films.OFFLINE, 0)));
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.getCollections.mockResolvedValue([box('c1', 'DVD', [1])]);
    await press('Réessayer');
    expect(await screen.findByText('1 carton')).toBeTruthy();
    api.getCollections.mockResolvedValue([box('c1', 'DVD'), box('c2', 'Doudous')]);
    await act(() => screen.getByTestId('boxes').props.refreshControl.props.onRefresh());
    expect(await screen.findByRole('button', { name: 'Doudous, 0 film' })).toBeTruthy();
  });

  it('puts the boxes one under the other when the text is large', async () => {
    const size = jest
      .spyOn(jest.requireActual('react-native'), 'useWindowDimensions')
      .mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1.8 });
    api.getCollections.mockResolvedValue([box('c1', 'DVD', [1])]);
    await render(<Categories />);
    expect(await screen.findByRole('button', { name: 'DVD, 1 film' })).toBeTruthy();
    expect(screen.getByTestId('boxes').props.numColumns).toBeUndefined();
    size.mockRestore();
  });
});

describe('Nouveau carton', () => {
  const field = () => screen.getByLabelText('Son nom');

  it('makes a box with the films ticked, in the order they were', async () => {
    api.getMyList.mockResolvedValue([listed(1), listed(2), listed(3), listed(4, { seen: true })]);
    await render(<NewBox />);
    expect(await screen.findByText('Touche les films à mettre dedans')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: /^Film 4/ })).toBeNull();
    await fireEvent.changeText(field(), '  Avec Léa ');
    await press('Film 3, Tous publics');
    await press('Film 1, Tous publics');
    await press('Film 2, Tous publics');
    await press('Film 1, Tous publics');
    expect(keyNamed('Film 3, Tous publics').props.accessibilityState).toMatchObject({
      checked: true,
    });
    api.createCollection.mockResolvedValueOnce(box('c7', 'Avec Léa', [3, 2]));
    await press('Créer le carton avec 2 films');
    expect(api.createCollection).toHaveBeenCalledWith('Avec Léa', [3, 2]);
    expect(router.replace).toHaveBeenCalledWith('/carton/c7');
  });

  it('gives ideas of names, without those already taken', async () => {
    api.getCollections.mockResolvedValue([box('c1', 'à deux')]);
    await render(<NewBox />);
    expect(await screen.findByText(/Ta liste est vide pour l’instant/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'À deux' })).toBeNull();
    await press('Jour de pluie');
    expect(field().props.value).toBe('Jour de pluie');
    expect(keyNamed('Jour de pluie').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('asks for a name, and says why a box cannot be made', async () => {
    await render(<NewBox />);
    await screen.findByText(/Ta liste est vide/);
    await press('Créer le carton');
    expect(screen.getByText('Donne un nom au carton.')).toBeTruthy();
    expect(api.createCollection).not.toHaveBeenCalled();
    await fireEvent.changeText(field(), 'DVD');
    expect(screen.queryByText('Donne un nom au carton.')).toBeNull();
    api.createCollection.mockRejectedValueOnce(
      new films.FilmsError('Tu as déjà un carton à ce nom.', 409),
    );
    await press('Créer le carton');
    expect(await screen.findByText('Tu as déjà un carton à ce nom.')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('still names a box when the films cannot load, and can be left', async () => {
    api.getMyList.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await render(<NewBox />);
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    expect(field()).toBeTruthy();
    api.getMyList.mockResolvedValue([listed(1)]);
    await press('Réessayer');
    expect(await screen.findByRole('checkbox', { name: /^Film 1/ })).toBeTruthy();
    await press('Annuler');
    expect(router.back).toHaveBeenCalled();
    (router.canGoBack as jest.Mock).mockReturnValueOnce(false);
    await press('Annuler');
    expect(router.replace).toHaveBeenCalledWith('/categories');
  });
});

describe('Ajouter des films à un carton', () => {
  beforeEach(() => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'c1' });
    api.getCollection.mockResolvedValue({
      collection: { id: 'c1', name: 'DVD' },
      films: [listed(1)],
    });
  });

  it('offers the films that are not in it yet, and files those ticked', async () => {
    api.getMyList.mockResolvedValue([listed(1), listed(2), listed(3), listed(4, { seen: true })]);
    await render(<FillBox />);
    expect(await screen.findByText('Dans « DVD »')).toBeTruthy();
    expect(screen.getAllByRole('checkbox').map((n) => n.props.accessibilityLabel)).toEqual([
      'Film 2, Tous publics',
      'Film 3, Tous publics',
    ]);
    expect(keyNamed('Ajouter').props.accessibilityState).toMatchObject({ disabled: true });
    await press('Film 3, Tous publics');
    api.fillCollection.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await press('Ajouter 1 film');
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.fillCollection.mockResolvedValueOnce({ tmdbIds: [3] });
    await press('Ajouter 1 film');
    expect(api.fillCollection).toHaveBeenLastCalledWith('c1', [3]);
    expect(router.back).toHaveBeenCalled();
  });

  it('says when every film is already inside', async () => {
    api.getMyList.mockResolvedValue([listed(1)]);
    await render(<FillBox />);
    expect(await screen.findByText('Tout est rangé')).toBeTruthy();
    await press('Rechercher des films');
    expect(router.dismissTo).toHaveBeenCalledWith('/rechercher');
    (router.canGoBack as jest.Mock).mockReturnValueOnce(false);
    await press('Annuler');
    expect(router.replace).toHaveBeenCalledWith('/carton/c1');
  });

  it('retries when it cannot load', async () => {
    api.getMyList.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await render(<FillBox />);
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.getMyList.mockResolvedValue([listed(2)]);
    await press('Réessayer');
    expect(await screen.findByRole('checkbox', { name: /^Film 2/ })).toBeTruthy();
  });
});

describe('Carton ouvert', () => {
  const opened = (name: string, list: ListedFilm[]) => ({
    collection: { id: 'c1', name },
    films: list,
  });
  beforeEach(() => (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'c1' }));

  it('shows my box and its films, those I saw too, sorted as I like', async () => {
    api.getCollection.mockResolvedValue(
      opened('DVD', [listed(1, { runtime: 120 }), listed(2, { seen: true, runtime: 90 })]),
    );
    await render(<OpenBox />);
    expect(await screen.findByRole('header', { name: 'DVD' })).toBeTruthy();
    expect(screen.getByText('2 films, dont 1 vu')).toBeTruthy();
    await press('Film 2, déjà vu, Tous publics');
    expect(router.push).toHaveBeenCalledWith('/film/2');
    await press('Tranches');
    await press('Trier');
    await press('Durée');
    await press('Fermer');
    expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith(
      'spinema_cartons',
      JSON.stringify({ view: 'tranches', sort: { key: 'duree', reversed: false } }),
    );
    expect(
      screen.getByRole('button', {
        name: 'Film 2, dure 1\u00a0h\u00a030, déjà vu, Tous publics',
      }),
    ).toBeTruthy();
    await press('Ajouter');
    expect(router.push).toHaveBeenLastCalledWith({
      pathname: '/carton/ajouter',
      params: { id: 'c1' },
    });
    await press('Retour à Catégories');
    expect(router.back).toHaveBeenCalled();
  });

  it('draws a film from it', async () => {
    api.getCollection.mockResolvedValue(opened('DVD', [listed(1), listed(2)]));
    (SecureStore.getItemAsync as jest.Mock).mockImplementation(async (key: string) =>
      key === 'spinema_machine' ? JSON.stringify({ maxRuntime: 120, genres: [27] }) : null,
    );
    await render(<OpenBox />);
    await screen.findByText('2 films');
    await press('Piocher dans ce carton');
    const [key, saved] = (SecureStore.setItemAsync as jest.Mock).mock.lastCall!;
    expect(key).toBe('spinema_machine');
    // The length I like stays, the genres chosen elsewhere go.
    expect(JSON.parse(saved)).toMatchObject({
      source: { kind: 'carton', id: 'c1' },
      maxRuntime: 120,
      genres: [],
    });
    expect(router.dismissTo).toHaveBeenCalledWith('/');
    (SecureStore.getItemAsync as jest.Mock).mockImplementation(async () => null);
  });

  it('says when there is not enough to draw from', async () => {
    api.getCollection.mockResolvedValue(opened('DVD', [listed(1), listed(2, { seen: true })]));
    await render(<OpenBox />);
    expect(await screen.findByText('Il faut au moins 2 films pas encore vus.')).toBeTruthy();
    expect(keyNamed('Piocher dans ce carton').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('renames my box', async () => {
    api.getCollection.mockResolvedValue(opened('DVD', [listed(1)]));
    await render(<OpenBox />);
    await screen.findByText('DVD');
    await press('Renommer');
    const field = () => screen.getByLabelText('Son nom');
    expect(field().props.value).toBe('DVD');
    await fireEvent.changeText(field(), '  ');
    await press('Enregistrer');
    expect(screen.getByText('Donne un nom au carton.')).toBeTruthy();
    await fireEvent.changeText(field(), 'Blu-ray');
    api.renameCollection.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await press('Enregistrer');
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.renameCollection.mockResolvedValueOnce({ id: 'c1', name: 'Blu-ray' });
    await press('Enregistrer');
    expect(api.renameCollection).toHaveBeenLastCalledWith('c1', 'Blu-ray');
    expect(await screen.findByRole('header', { name: 'Blu-ray' })).toBeTruthy();
    await press('Renommer');
    await press('Annuler');
    expect(screen.queryByLabelText('Son nom')).toBeNull();
  });

  it('throws my box away, after asking', async () => {
    api.getCollection.mockResolvedValue(opened('DVD', [listed(1)]));
    await render(<OpenBox />);
    await screen.findByText('DVD');
    const alert = jest.spyOn(Alert, 'alert');
    await press('Jeter');
    expect(alert.mock.calls[0]![0]).toBe('Jeter « DVD » ?');
    const buttons = alert.mock.calls[0]![2]!;
    api.deleteCollection.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await act(async () => buttons[1]!.onPress!());
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.deleteCollection.mockResolvedValueOnce(undefined);
    await act(async () => buttons[1]!.onPress!());
    expect(api.deleteCollection).toHaveBeenCalledWith('c1');
    expect(router.back).toHaveBeenCalled();
  });

  it('invites to fill an empty box', async () => {
    api.getCollection.mockResolvedValue(opened('Vide', []));
    await render(<OpenBox />);
    expect(await screen.findByText('Ce carton est vide pour l’instant.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Piocher dans ce carton' })).toBeNull();
    await press('Ajouter des films');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/carton/ajouter', params: { id: 'c1' } });
  });

  it('opens an automatic box with the films still to see, and nothing to change', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'auto', key: 'genre:27' });
    api.getCategories.mockResolvedValue([autoBox('genre:27', 'Horreur', [1, 404])]);
    api.getMyList.mockResolvedValue([listed(1)]);
    await render(<OpenBox />);
    expect(await screen.findByText('Horreur')).toBeTruthy();
    expect(screen.getByText('1 film')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Renommer' })).toBeNull();
    expect(screen.getByText('Il faut au moins 2 films pas encore vus.')).toBeTruthy();
    (router.canGoBack as jest.Mock).mockReturnValueOnce(false);
    await press('Retour à Catégories');
    expect(router.replace).toHaveBeenCalledWith('/categories');
  });

  it('draws from an automatic box', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'auto', key: 'genre:27' });
    api.getCategories.mockResolvedValue([autoBox('genre:27', 'Horreur', [1, 2])]);
    api.getMyList.mockResolvedValue([listed(1), listed(2)]);
    await render(<OpenBox />);
    await screen.findByText('2 films');
    await press('Piocher dans ce carton');
    const saved = (SecureStore.setItemAsync as jest.Mock).mock.calls.at(-1) as [string, string];
    expect(saved[0]).toBe('spinema_machine');
    expect(JSON.parse(saved[1])).toMatchObject({ source: { kind: 'auto', key: 'genre:27' } });
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it('says when a box is empty or gone, and retries', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'auto', key: 'genre:1' });
    await render(<OpenBox />);
    expect(await screen.findByText('Plus aucun film à voir dans ce carton.')).toBeTruthy();

    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'c9' });
    api.getCollection.mockRejectedValueOnce(
      new films.FilmsError('Ce carton est introuvable.', 404),
    );
    await render(<OpenBox />);
    expect(await screen.findByText('Ce carton est introuvable.')).toBeTruthy();
    api.getCollection.mockResolvedValueOnce(opened('Retrouvé', [listed(1)]));
    await press('Réessayer');
    expect(await screen.findByText('Retrouvé')).toBeTruthy();
    expect(screen.queryByText('Ce carton est introuvable.')).toBeNull();
  });
});
