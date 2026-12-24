import { Alert, Linking } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { Film, FilmSummary } from '@spinema/shared';
import * as films from '../../lib/films';
import Find from '../../app/(tabs)/rechercher';
import ToSee from '../../app/(tabs)/a-voir';
import Categories from '../../app/(tabs)/categories';
import Seen from '../../app/vus';
import FilmPage from '../../app/film/[id]';
import CartonPage from '../../app/carton/[id]';

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    navigate: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
  useLocalSearchParams: jest.fn(() => ({ id: '1' })),
  // Focus = mount, in these tests.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(effect, [effect]),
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
  directors: [{ id: 7, name: 'Henry Selick' }],
  cast: [{ id: 9, name: 'Dakota Fanning', character: 'Coraline' }],
  trailerYoutubeKey: 'abc',
  inMyList: false,
  seen: false,
  collectionIds: [],
  ...extra,
});
/** Any key: a button, or one of a choice (radio, checkbox, switch). */
const keyNamed = (name: string | RegExp) =>
  (['button', 'radio', 'checkbox', 'switch'] as const)
    .map((role) => screen.queryByRole(role, { name }))
    .find(Boolean) ?? screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(keyNamed(name));

beforeEach(() => {
  jest.clearAllMocks();
  // No answer left over from another test.
  for (const name of NAMES) api[name].mockReset();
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
    api.getMyList.mockResolvedValue([{ ...summary(2), addedAt: '' }]);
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

  it('shows the back of the box and opens the trailer in YouTube', async () => {
    api.getFilm.mockResolvedValue(film());
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<FilmPage />);
    expect(await screen.findByText('Coraline')).toBeTruthy();
    expect(api.getFilm).toHaveBeenCalledWith(1, expect.anything());
    expect(screen.getByText('Coraline (VO)')).toBeTruthy();
    expect(screen.getByText('Un film de Henry Selick')).toBeTruthy();
    expect(screen.getByText('avec Dakota Fanning')).toBeTruthy();
    expect(screen.getByText('Animation · Fantastique · 2001 · note 7,8/10')).toBeTruthy();
    expect(screen.getByText('1 h 40')).toBeTruthy();
    expect(screen.getByLabelText('Tous publics')).toBeTruthy();
    await press('Voir la bande-annonce');
    expect(open).toHaveBeenCalledWith('https://www.youtube.com/watch?v=abc');
  });

  it('adds to and removes from my list', async () => {
    api.getFilm.mockResolvedValue(film());
    await render(<FilmPage />);
    await screen.findByText('Coraline');
    api.addToMyList.mockResolvedValue({ film: summary(1) });
    await press('Ajouter à mon « À voir »');
    expect(api.addToMyList).toHaveBeenCalledWith(1);
    await screen.findByRole('button', { name: 'Retirer de mon « À voir »' });
    api.removeFromMyList.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await press('Retirer de mon « À voir »');
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.removeFromMyList.mockResolvedValueOnce(undefined);
    await press('Retirer de mon « À voir »');
    expect(await screen.findByRole('button', { name: 'Ajouter à mon « À voir »' })).toBeTruthy();
  });

  it('handles a sparse film: no trailer, no backdrop, unrated, short', async () => {
    api.getFilm.mockResolvedValue(
      film({
        title: 'Court',
        originalTitle: 'Court',
        backdropPath: null,
        trailerYoutubeKey: null,
        certification: null,
        runtime: 12,
        overview: '',
        directors: [],
        cast: [],
        genres: [],
        year: null,
        voteAverage: null,
        countries: [],
      }),
    );
    await render(<FilmPage />);
    expect(await screen.findByText('Pas encore de résumé en français.')).toBeTruthy();
    expect(screen.getByText('12 min')).toBeTruthy();
    expect(screen.getByLabelText('Non classé')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Voir la bande-annonce' })).toBeNull();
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
    await press('Fermer');
    expect(router.back).toHaveBeenCalled();
    (router.canGoBack as jest.Mock).mockReturnValueOnce(false);
    await fireEvent.press(screen.getByRole('link', { name: 'Remettre la cassette en rayon' }));
    expect(router.replace).toHaveBeenCalledWith('/');
  });
});

const listed = (tmdbId: number, seen = false) => ({ ...summary(tmdbId), addedAt: '', seen });

describe('À voir', () => {
  it('invites to find films when empty', async () => {
    await render(<ToSee />);
    expect(await screen.findByText('Je dors, réveille-moi')).toBeTruthy();
    await press('Rechercher des films');
    expect(router.navigate).toHaveBeenCalledWith('/rechercher');
  });

  it('says it is loading', async () => {
    api.getMyList.mockReturnValue(new Promise(() => {}));
    await render(<ToSee />);
    expect(screen.getByText('Je range tes films…')).toBeTruthy();
  });

  it('stands the films to see on planks, without those already seen, and opens them', async () => {
    api.getMyList.mockResolvedValue([
      ...Array.from({ length: 12 }, (_, i) => listed(i + 1)),
      listed(13, true),
    ]);
    await render(<ToSee />);
    expect(await screen.findByText('12 films, touche une cassette pour sa fiche')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Film 13/ })).toBeNull();
    await press('Film 5, Tous publics');
    expect(router.push).toHaveBeenCalledWith('/film/5');
  });

  it('shows an error, and reloads when asked or pulled', async () => {
    api.getMyList.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await render(<ToSee />);
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.getMyList.mockResolvedValueOnce([listed(1)]);
    await press('Réessayer');
    expect(await screen.findByText('1 film, touche une cassette pour sa fiche')).toBeTruthy();
    expect(screen.queryByText(films.OFFLINE)).toBeNull();
    api.getMyList.mockResolvedValueOnce([listed(1), listed(2)]);
    // Pull to refresh: what the RefreshControl calls.
    const shelf = screen.getByTestId('shelf');
    await act(() => shelf.props.refreshControl.props.onRefresh());
    expect(await screen.findByText('2 films, touche une cassette pour sa fiche')).toBeTruthy();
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
    expect(router.navigate).toHaveBeenCalledWith('/a-voir');
  });
});

describe('Catégories', () => {
  it('sorts the films to see in automatic boxes by the chosen criterion', async () => {
    api.getCategories.mockResolvedValue([
      { key: 'genre:27', criterion: 'genre', label: 'Horreur', tmdbIds: [1, 2] },
      { key: 'epoque:1980', criterion: 'epoque', label: 'Années 80', tmdbIds: [1] },
    ]);
    await render(<Categories />);
    await screen.findByText('Un premier carton ?');
    await press('époques');
    expect(screen.getByRole('button', { name: 'Années 80, 1 film' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Horreur, 2 films' })).toBeNull();
    await press('genres');
    await press('Horreur, 2 films');
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/carton/[id]',
      params: { id: 'auto', key: 'genre:27' },
    });
    await press('langues');
    expect(screen.getByText(/Rien à ranger ici pour l’instant/)).toBeTruthy();
  });

  it('shows my boxes and makes a new one', async () => {
    api.getCollections.mockResolvedValue([{ id: 'c1', name: 'DVD', tmdbIds: [1, 2, 3] }]);
    await render(<Categories />);
    await screen.findByText('DVD');
    await press('DVD, 3 films');
    expect(router.push).toHaveBeenLastCalledWith('/carton/c1');
    await press('Nouveau carton');
    await press('Ranger ce carton');
    expect(screen.getByText('Donne un nom au carton.')).toBeTruthy();
    api.createCollection.mockRejectedValueOnce(
      new films.FilmsError('Tu as déjà une collection à ce nom.', 409),
    );
    await fireEvent.changeText(screen.getByLabelText('Nom du carton'), 'DVD');
    await press('Ranger ce carton');
    expect(await screen.findByText('Tu as déjà une collection à ce nom.')).toBeTruthy();
    api.createCollection.mockResolvedValueOnce({ id: 'c2', name: 'Doudous', tmdbIds: [] });
    await fireEvent.changeText(screen.getByLabelText('Nom du carton'), ' Doudous ');
    await press('Ranger ce carton');
    expect(api.createCollection).toHaveBeenLastCalledWith('Doudous');
    expect(router.push).toHaveBeenLastCalledWith('/carton/c2');
    expect(await screen.findByRole('button', { name: 'Doudous, 0 film' })).toBeTruthy();
    await press('Nouveau carton');
    await fireEvent.press(screen.getByRole('link', { name: 'Annuler' }));
    expect(screen.queryByLabelText('Nom du carton')).toBeNull();
  });

  it('says it is loading', async () => {
    api.getCollections.mockReturnValue(new Promise(() => {}));
    await render(<Categories />);
    expect(screen.getByText('Je sors les cartons…')).toBeTruthy();
  });

  it('makes the very first box, and says when the boxes cannot load', async () => {
    api.getCollections.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await render(<Categories />);
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    const boxes = screen.getByTestId('boxes');
    await act(() => boxes.props.refreshControl.props.onRefresh());
    expect(await screen.findByText('Un premier carton ?')).toBeTruthy();
    await press('Nouveau carton');
    expect(screen.getByLabelText('Nom du carton')).toBeTruthy();
  });
});

describe('Fiche film rangée', () => {
  beforeEach(() => (useLocalSearchParams as jest.Mock).mockReturnValue({ id: '1' }));

  it('stamps the film seen, and unstamps it', async () => {
    api.getFilm.mockResolvedValue(film());
    await render(<FilmPage />);
    await screen.findByText('Coraline');
    api.markSeen.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await press('Je l’ai vu');
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Je l’ai vu' })).toBeTruthy();
    api.markSeen.mockResolvedValueOnce({ film: { ...summary(1), seen: true } });
    await press('Je l’ai vu');
    expect(api.markSeen).toHaveBeenLastCalledWith(1);
    expect(await screen.findByText('Vu ✓')).toBeTruthy();
    api.unmarkSeen.mockResolvedValueOnce(undefined);
    await press('Vu, touche pour annuler');
    expect(api.unmarkSeen).toHaveBeenCalledWith(1);
    expect(await screen.findByText('Je l’ai vu')).toBeTruthy();
  });

  it('files the film in boxes, and in a new one', async () => {
    api.getFilm.mockResolvedValue(film({ collectionIds: ['c1'] }));
    api.getCollections.mockResolvedValue([
      { id: 'c1', name: 'DVD', tmdbIds: [1] },
      { id: 'c2', name: 'Horreur', tmdbIds: [] },
    ]);
    await render(<FilmPage />);
    const dvd = await screen.findByRole('checkbox', { name: 'DVD' });
    expect(dvd.props.accessibilityState).toMatchObject({ checked: true });
    api.removeFromCollection.mockResolvedValueOnce(undefined);
    await fireEvent.press(dvd);
    expect(api.removeFromCollection).toHaveBeenCalledWith('c1', 1);
    expect(screen.getByRole('checkbox', { name: 'DVD' }).props.accessibilityState).toMatchObject({
      checked: false,
    });
    api.addToCollection.mockRejectedValueOnce(new films.FilmsError('Pas à ton âge.', 403));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Horreur' }));
    expect(await screen.findByText('Pas à ton âge.')).toBeTruthy();
    expect(
      screen.getByRole('checkbox', { name: 'Horreur' }).props.accessibilityState,
    ).toMatchObject({ checked: false });

    api.createCollection.mockResolvedValueOnce({ id: 'c3', name: 'Doudous', tmdbIds: [] });
    api.addToCollection.mockResolvedValueOnce({ film: summary(1) });
    await press('Nouveau carton');
    await fireEvent.changeText(screen.getByLabelText('Nom du carton'), 'Doudous');
    await press('Créer et ranger');
    expect(api.addToCollection).toHaveBeenLastCalledWith('c3', 1);
    const fresh = await screen.findByRole('checkbox', { name: 'Doudous' });
    expect(fresh.props.accessibilityState).toMatchObject({ checked: true });
  });

  it('still works when the boxes cannot be loaded', async () => {
    api.getFilm.mockResolvedValue(film());
    api.getCollections.mockRejectedValue(new films.FilmsError(films.OFFLINE, 0));
    await render(<FilmPage />);
    expect(await screen.findByText('Coraline')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Nouveau carton' })).toBeTruthy();
    expect(screen.queryByText(films.OFFLINE)).toBeNull();
  });
});

describe('Carton ouvert', () => {
  const shelfFilm = (tmdbId: number, seen = false) => ({ ...summary(tmdbId), seen });

  it('shows my box, renames it and throws it away', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'c1' });
    api.getCollection.mockResolvedValue({
      collection: { id: 'c1', name: 'DVD' },
      films: [shelfFilm(1), shelfFilm(2, true)],
    });
    await render(<CartonPage />);
    expect(await screen.findByText('DVD')).toBeTruthy();
    expect(screen.getByText('2 cassettes · dont 1 vue')).toBeTruthy();
    await press('Film 2, 2001, Tous publics, vu');
    expect(router.push).toHaveBeenCalledWith('/film/2');

    await fireEvent.press(screen.getByRole('link', { name: 'Renommer' }));
    api.renameCollection.mockResolvedValueOnce({ id: 'c1', name: 'Blu-ray' });
    await fireEvent.changeText(screen.getByLabelText('Nom du carton'), 'Blu-ray');
    await press('Enregistrer');
    expect(api.renameCollection).toHaveBeenCalledWith('c1', 'Blu-ray');
    expect(await screen.findByText('Blu-ray')).toBeTruthy();

    const alert = jest.spyOn(Alert, 'alert');
    await fireEvent.press(screen.getByRole('link', { name: 'Jeter le carton' }));
    expect(alert.mock.calls[0]![0]).toBe('Jeter « Blu-ray » ?');
    const buttons = alert.mock.calls[0]![2]!;
    api.deleteCollection.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await act(async () => buttons[1]!.onPress!());
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.deleteCollection.mockResolvedValueOnce(undefined);
    await act(async () => buttons[1]!.onPress!());
    expect(api.deleteCollection).toHaveBeenCalledWith('c1');
    expect(router.back).toHaveBeenCalled();
  });

  it('opens an automatic box with the films still to see', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'auto', key: 'genre:27' });
    api.getCategories.mockResolvedValue([
      { key: 'genre:27', criterion: 'genre', label: 'Horreur', tmdbIds: [1, 404] },
    ]);
    api.getMyList.mockResolvedValue([{ ...summary(1), addedAt: '', seen: false }]);
    await render(<CartonPage />);
    expect(await screen.findByText('Horreur')).toBeTruthy();
    expect(screen.getByText('1 cassette')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Renommer' })).toBeNull();
    (router.canGoBack as jest.Mock).mockReturnValueOnce(false);
    await fireEvent.press(screen.getByRole('link', { name: 'Refermer le carton' }));
    expect(router.replace).toHaveBeenCalledWith('/categories');
  });

  it('says when a box is empty or gone, and retries', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'auto', key: 'genre:1' });
    await render(<CartonPage />);
    expect(await screen.findByText('Plus aucun film ici.')).toBeTruthy();
    expect(screen.getByText('Carton vide')).toBeTruthy();

    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'c9' });
    api.getCollection.mockRejectedValueOnce(
      new films.FilmsError('Cette collection est introuvable.', 404),
    );
    await render(<CartonPage />);
    expect(await screen.findByText('Cette collection est introuvable.')).toBeTruthy();
    api.getCollection.mockResolvedValueOnce({ collection: { id: 'c9', name: 'Vide' }, films: [] });
    await press('Réessayer');
    expect(
      await screen.findByText('Carton vide : range des films depuis leur fiche.'),
    ).toBeTruthy();
    await press('Fermer');
    expect(router.back).toHaveBeenCalled();
  });
});
