import { AccessibilityInfo, Alert } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { MachineFilm, NowShowing } from '@spinema/shared';
import * as films from '../../lib/films';
import * as settings from '../../lib/settings';
import Machine from '../../app/(tabs)/index';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), navigate: jest.fn() },
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('../../lib/auth', () => ({ authClient: { getCookie: jest.fn(async () => '') } }));
jest.mock('../../lib/settings', () => ({
  loadSound: jest.fn(async () => true),
  saveSound: jest.fn(),
  loadMachineSettings: jest.fn(async () => null),
  saveMachineSettings: jest.fn(async () => {}),
}));
jest.mock('../../lib/films', () => {
  const actual = jest.requireActual('../../lib/films');
  return {
    ...actual,
    getMachine: jest.fn(),
    getCollections: jest.fn(),
    getNowShowing: jest.fn(),
    showFilm: jest.fn(),
    ejectFilm: jest.fn(),
    markSeen: jest.fn(),
  };
});

const api = films as unknown as Record<
  'getMachine' | 'getCollections' | 'getNowShowing' | 'showFilm' | 'ejectFilm' | 'markSeen',
  jest.Mock
>;
const film = (tmdbId: number, extra: Partial<MachineFilm> = {}): MachineFilm => ({
  tmdbId,
  title: `Film ${tmdbId}`,
  originalTitle: `Film ${tmdbId}`,
  year: 2000,
  posterPath: null,
  certification: 'TP',
  seen: false,
  runtime: 100,
  genres: [35],
  inMyList: true,
  collectionIds: [],
  ...extra,
});
const showing = (f: MachineFilm): NowShowing => ({ film: f, acceptedAt: '2026-12-14T20:00:00Z' });
/** Any key: a button, or one of a choice (radio, checkbox, switch). */
const keyNamed = (name: string | RegExp) =>
  (['button', 'radio', 'checkbox', 'switch'] as const)
    .map((role) => screen.queryByRole(role, { name }))
    .find(Boolean) ?? screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(keyNamed(name));

beforeEach(() => {
  jest.clearAllMocks();
  for (const name of [
    'getMachine',
    'getCollections',
    'getNowShowing',
    'showFilm',
    'ejectFilm',
    'markSeen',
  ] as const)
    api[name].mockReset();
  api.getMachine.mockResolvedValue({ age: 30, films: [film(1), film(2)] });
  api.getCollections.mockResolvedValue([]);
  api.getNowShowing.mockResolvedValue(null);
  // No animation in tests: the reel lands at once.
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  // The first film of the machine always wins.
  jest.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => jest.restoreAllMocks());

async function draw() {
  await press('Piocher un film');
  return screen.findByText('Touche l’écran pour sa fiche.');
}

describe('Machine', () => {
  it('counts the cassettes and says when there is nothing on', async () => {
    await render(<Machine />);
    expect(await screen.findByText('02 K7')).toBeTruthy();
    expect(screen.getByText('Rien à l’affiche.')).toBeTruthy();
  });

  it('sends to « Rechercher » when the list is empty', async () => {
    api.getMachine.mockResolvedValue({ age: 30, films: [] });
    await render(<Machine />);
    expect(await screen.findByText(/Tu n’as pas encore de film à voir/)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Piocher un film' }).props.accessibilityState,
    ).toMatchObject({ disabled: true });
    await press('Rechercher des films');
    expect(router.navigate).toHaveBeenCalledWith('/rechercher');
  });

  it('needs two cassettes', async () => {
    api.getMachine.mockResolvedValue({ age: 30, films: [film(1), film(2, { seen: true })] });
    await render(<Machine />);
    expect(await screen.findByText(/Il faut au moins 2 films/)).toBeTruthy();
  });

  it('draws a film, keeps it and puts it « À l’affiche »', async () => {
    await render(<Machine />);
    await screen.findByText('02 K7');
    await draw();
    expect(screen.getByRole('button', { name: 'Film 1 : ouvrir la fiche' })).toBeTruthy();
    api.showFilm.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await press('On garde');
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.showFilm.mockResolvedValueOnce(showing(film(1)));
    await press('On garde');
    expect(api.showFilm).toHaveBeenLastCalledWith(1);
    expect(await screen.findByText('▶ PLAY')).toBeTruthy();
    expect(screen.queryByText('Touche l’écran pour sa fiche.')).toBeNull();
    await press('Film 1 : ouvrir la fiche');
    expect(router.push).toHaveBeenCalledWith('/film/1');
  });

  it('rewinds, and asks before replacing the film on the screen', async () => {
    api.getNowShowing.mockResolvedValue(showing(film(2)));
    await render(<Machine />);
    await screen.findByText('▶ PLAY');
    await draw();
    await press('Un autre');
    expect(await screen.findByText('Touche l’écran pour sa fiche.')).toBeTruthy();
    const alert = jest.spyOn(Alert, 'alert');
    await press('On garde');
    expect(alert.mock.calls[0]![0]).toBe('Remplacer « Film 2 » ?');
    api.showFilm.mockResolvedValueOnce(showing(film(1)));
    await act(async () => alert.mock.calls[0]![2]![1]!.onPress!());
    expect(api.showFilm).toHaveBeenCalledWith(1);
  });

  it('opens the film page from the result', async () => {
    await render(<Machine />);
    await screen.findByText('02 K7');
    await draw();
    await press('Film 1 : ouvrir la fiche');
    expect(router.push).toHaveBeenCalledWith('/film/1');
  });

  it('ejects the film, or marks it seen', async () => {
    api.getNowShowing.mockResolvedValue(showing(film(1)));
    await render(<Machine />);
    await screen.findByText('▶ PLAY');
    api.ejectFilm.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await press('Éjecter le film à l’affiche');
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.ejectFilm.mockResolvedValueOnce(undefined);
    await press('Éjecter le film à l’affiche');
    expect(await screen.findByText('Rien à l’affiche.')).toBeTruthy();

    api.getNowShowing.mockResolvedValue(showing(film(2)));
    await render(<Machine />);
    await screen.findByText('▶ PLAY');
    api.markSeen.mockRejectedValueOnce(new films.FilmsError(films.OFFLINE, 0));
    await press('Je l’ai vu');
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.markSeen.mockResolvedValueOnce({ film: { ...film(2), seen: true } });
    api.getNowShowing.mockResolvedValue(null);
    await press('Je l’ai vu');
    expect(api.markSeen).toHaveBeenLastCalledWith(2);
    expect(await screen.findByText('Rien à l’affiche.')).toBeTruthy();
  });

  it('tunes the machine with the remote, and remembers it', async () => {
    api.getMachine.mockResolvedValue({
      age: 15,
      films: [
        film(1, { runtime: 80, genres: [27] }),
        film(2, { runtime: 140 }),
        film(3, { inMyList: false, collectionIds: ['c1'] }),
        film(4, { inMyList: false, collectionIds: ['c1'], seen: true }),
      ],
    });
    api.getCollections.mockResolvedValue([
      { id: 'c1', name: 'DVD', tmdbIds: [3, 4], previews: [] },
    ]);
    await render(<Machine />);
    await screen.findByText('02 K7');
    await press('Télécommande : réglages de la machine');
    expect(screen.getByText('02 K7 dans la machine')).toBeTruthy();
    expect(keyNamed('-16, bloqué par ton âge').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await press('1 h 30');
    expect(screen.getByText('01 K7 dans la machine')).toBeTruthy();
    expect(settings.saveMachineSettings).toHaveBeenLastCalledWith(
      expect.objectContaining({ maxRuntime: 90 }),
    );
    await press('sans limite');
    await press('Horreur');
    expect(screen.getByText('01 K7 dans la machine')).toBeTruthy();
    await press('tous');
    await press('TP');
    expect(screen.getByText('00 K7 dans la machine')).toBeTruthy();
    await press('TP');
    await press('DVD');
    expect(screen.getByText('01 K7 dans la machine')).toBeTruthy();
    await press('inclure les films que j’ai vus');
    expect(screen.getByText('02 K7 dans la machine')).toBeTruthy();
    await press('mon « À voir »');
    expect(screen.getByText('02 K7 dans la machine')).toBeTruthy();
    await press('Reposer la télécommande');
    expect(screen.queryByText('02 K7 dans la machine')).toBeNull();
  });

  it('starts from the remembered settings', async () => {
    (settings.loadMachineSettings as jest.Mock).mockResolvedValueOnce({ maxRuntime: 90 });
    api.getMachine.mockResolvedValue({
      age: 30,
      films: [film(1, { runtime: 80 }), film(2, { runtime: 140 }), film(3, { runtime: 85 })],
    });
    await render(<Machine />);
    expect(await screen.findByText('02 K7')).toBeTruthy();
  });

  it('draws from the box chosen in « Catégories », or from the whole list once it is gone', async () => {
    (settings.loadMachineSettings as jest.Mock).mockResolvedValue({
      source: { kind: 'carton', id: 'c1' },
    });
    api.getMachine.mockResolvedValue({
      age: 30,
      films: [film(1, { collectionIds: ['c1'] }), film(2, { collectionIds: ['c1'] }), film(3)],
    });
    api.getCollections.mockResolvedValue([
      { id: 'c1', name: 'DVD', tmdbIds: [1, 2], previews: [] },
    ]);
    const { unmount } = await render(<Machine />);
    expect(await screen.findByText('Je pioche dans « DVD ».')).toBeTruthy();
    expect(screen.getByText('02 K7')).toBeTruthy();
    await unmount();
    api.getCollections.mockResolvedValue([]);
    await render(<Machine />);
    expect(await screen.findByText('03 K7')).toBeTruthy();
    expect(screen.queryByText(/Je pioche dans/)).toBeNull();
    (settings.loadMachineSettings as jest.Mock).mockResolvedValue(null);
  });

  it('says when the machine cannot load, and tries again', async () => {
    api.getMachine.mockRejectedValue(new films.FilmsError(films.OFFLINE, 0));
    await render(<Machine />);
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.getMachine.mockResolvedValue({ age: 30, films: [film(1), film(2)] });
    await press('Réessayer');
    expect(await screen.findByText('02 K7')).toBeTruthy();
    expect(screen.queryByText(films.OFFLINE)).toBeNull();
  });

  it('follows the phone when animations are turned off', async () => {
    const remove = jest.fn();
    const listen = jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockReturnValue({ remove } as never);
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockRejectedValue(new Error('no'));
    const { unmount } = await render(<Machine />);
    await screen.findByText('02 K7');
    const [event, change] = listen.mock.calls[0] as unknown as [string, (on: boolean) => void];
    expect(event).toBe('reduceMotionChanged');
    await act(() => change(true));
    await draw();
    await unmount();
    expect(remove).toHaveBeenCalled();
  });

  it('says it is loading, and reads the VCR in French', async () => {
    api.getMachine.mockReturnValue(new Promise(() => {}));
    await render(<Machine />);
    expect(screen.getByText('Je charge la machine…')).toBeTruthy();
    expect(screen.getByLabelText('Magnéto : 0 cassette')).toBeTruthy();
  });
});
