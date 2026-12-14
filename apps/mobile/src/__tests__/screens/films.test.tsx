import { Linking } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { Film, FilmSummary } from '@spinema/shared';
import * as films from '../../lib/films';
import Find from '../../app/(tabs)/trouver';
import Shelf from '../../app/(tabs)/etagere';
import FilmPage from '../../app/film/[id]';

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
    getFilm: jest.fn(),
    getMyList: jest.fn(),
    addToMyList: jest.fn(),
    removeFromMyList: jest.fn(),
  };
});

const api = films as unknown as Record<
  'searchFilms' | 'getFilm' | 'getMyList' | 'addToMyList' | 'removeFromMyList',
  jest.Mock
>;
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
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  // No answer left over from another test.
  for (const name of [
    'searchFilms',
    'getFilm',
    'getMyList',
    'addToMyList',
    'removeFromMyList',
  ] as const) {
    api[name].mockReset();
  }
  api.getMyList.mockResolvedValue([]);
});

describe('Trouver', () => {
  beforeEach(() => jest.useFakeTimers());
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
    expect(screen.getByText(/Un titre, même approximatif/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Rechercher un film'), 'cor');
    expect(screen.getByText('Je fouille les bacs…')).toBeTruthy();
    await act(() => jest.advanceTimersByTimeAsync(500));
    expect(api.searchFilms).toHaveBeenCalledWith('cor', 1, expect.anything());
    expect(screen.getByText('2+ trouvés')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Film 2 est sur ton étagère' })).toBeTruthy();
    await fireEvent(screen.getByTestId('results'), 'endReached');
    expect(api.searchFilms).toHaveBeenLastCalledWith('cor', 2, expect.anything());
    expect(screen.getByText('3 trouvés')).toBeTruthy();
    await press('Film 3, 2001');
    expect(router.push).toHaveBeenCalledWith('/film/3');
    await search('');
    expect(screen.queryByText('3 trouvés')).toBeNull();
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
    expect(screen.getByRole('button', { name: 'Film 1 est sur ton étagère' })).toBeTruthy();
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

describe('Étagère', () => {
  it('invites to find films when empty', async () => {
    await render(<Shelf />);
    expect(await screen.findByText('Ton étagère est vide')).toBeTruthy();
    await press('Trouver des films');
    expect(router.navigate).toHaveBeenCalledWith('/trouver');
  });

  it('stands the films on planks and opens them', async () => {
    api.getMyList.mockResolvedValue(
      Array.from({ length: 12 }, (_, i) => ({ ...summary(i + 1), addedAt: '' })),
    );
    await render(<Shelf />);
    expect(
      await screen.findByText('12 cassettes à voir · touche-en une pour sa fiche'),
    ).toBeTruthy();
    await press('Film 5');
    expect(router.push).toHaveBeenCalledWith('/film/5');
  });

  it('shows an error, and reloads when pulled', async () => {
    api.getMyList.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await render(<Shelf />);
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.getMyList.mockResolvedValueOnce([{ ...summary(1), addedAt: '' }]);
    // Pull to refresh: what the RefreshControl calls.
    const shelf = screen.getByTestId('shelf');
    await act(() => shelf.props.refreshControl.props.onRefresh());
    expect(await screen.findByText('1 cassette à voir · touche-en une pour sa fiche')).toBeTruthy();
    expect(screen.queryByText(films.OFFLINE)).toBeNull();
  });
});
