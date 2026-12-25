import { AccessibilityInfo, BackHandler, Image } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { AutoBox, CollectionSummary, MachineFilm, NowShowing } from '@spinema/shared';
import * as films from '../../lib/films';
import { goTo, useGuidedMachine, useStage } from '../../lib/guide';
import * as settings from '../../lib/settings';
import Machine from '../../app/(tabs)/index';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), navigate: jest.fn() },
  useIsFocused: () => true,
  // Focus = mount, in these tests.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('../../lib/auth', () => ({ authClient: { getCookie: jest.fn(async () => '') } }));
jest.mock('../../lib/settings', () => ({
  loadMachineSettings: jest.fn(async () => null),
  saveMachineSettings: jest.fn(async () => {}),
  takeAsked: jest.fn(() => false),
}));
const CALLS = [
  'getMachine',
  'getCollections',
  'getCategories',
  'getNowShowing',
  'getSurprise',
  'showFilm',
  'ejectFilm',
  'markSeen',
  'unmarkSeen',
  'addToMyList',
  'removeFromMyList',
  'addToCollection',
] as const;
jest.mock('../../lib/films', () => ({
  ...jest.requireActual('../../lib/films'),
  getMachine: jest.fn(),
  getCollections: jest.fn(),
  getCategories: jest.fn(),
  getNowShowing: jest.fn(),
  getSurprise: jest.fn(),
  showFilm: jest.fn(),
  ejectFilm: jest.fn(),
  markSeen: jest.fn(),
  unmarkSeen: jest.fn(),
  addToMyList: jest.fn(),
  removeFromMyList: jest.fn(),
  addToCollection: jest.fn(),
}));

const api = films as unknown as Record<(typeof CALLS)[number], jest.Mock>;
const saved = settings.loadMachineSettings as jest.Mock;
const film = (tmdbId: number, extra: Partial<MachineFilm> = {}): MachineFilm => ({
  tmdbId,
  title: `Film ${tmdbId}`,
  originalTitle: `Film ${tmdbId}`,
  year: 2000,
  posterPath: null,
  backdropPath: null,
  certification: 'TP',
  seen: false,
  runtime: 100,
  genres: [35],
  inMyList: true,
  collectionIds: [],
  ...extra,
});
const box = (id: string, name: string, tmdbIds: number[]): CollectionSummary => ({
  id,
  name,
  tmdbIds,
  previews: [],
});
const autoBox = (
  key: string,
  criterion: AutoBox['criterion'],
  label: string,
  tmdbIds: number[],
): AutoBox => ({ key, criterion, label, tmdbIds, previews: [] });
const showing = (f: MachineFilm): NowShowing => ({ film: f, acceptedAt: '2026-12-14T20:00:00Z' });
const offline = () => new films.FilmsError(films.OFFLINE, 0);

/** Any key: a button, or one of a choice. */
const keyNamed = (name: string | RegExp) =>
  (['button', 'radio', 'checkbox', 'togglebutton'] as const)
    .map((role) => screen.queryByRole(role, { name }))
    .find(Boolean) ?? screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(keyNamed(name));
const state = (name: string | RegExp) => keyNamed(name).props.accessibilityState;

beforeEach(() => {
  jest.clearAllMocks();
  for (const name of CALLS) api[name].mockReset().mockResolvedValue(undefined);
  api.getMachine.mockResolvedValue({ age: 30, films: [film(1), film(2)] });
  api.getCollections.mockResolvedValue([]);
  api.getCategories.mockResolvedValue([]);
  api.getNowShowing.mockResolvedValue(null);
  saved.mockResolvedValue(null);
  // No animation in tests: the reel lands at once.
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  jest.spyOn(AccessibilityInfo, 'getRecommendedTimeoutMillis').mockResolvedValue(6000);
  // The first film of the machine always wins.
  jest.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => jest.restoreAllMocks());

/** Opens the page, the machine ready. */
async function open(lcd = '2 FILMS') {
  const page = await render(<Machine />);
  await screen.findByText(lcd);
  return page;
}
async function draw() {
  await press('Piocher');
  await screen.findByText('La machine a sorti…');
}

describe('choosing where to draw', () => {
  it('starts with the films to see', async () => {
    await open();
    expect(screen.getByText('On pioche où ?')).toBeTruthy();
    expect(screen.getByText('Dans tes films à voir')).toBeTruthy();
    expect(screen.getByLabelText('Magnétoscope : 2 films')).toBeTruthy();
    expect(state('À voir')).toMatchObject({ checked: true });
  });

  it('says it is getting ready', async () => {
    api.getMachine.mockReturnValue(new Promise(() => {}));
    await render(<Machine />);
    expect(screen.getByText('Je branche la machine…')).toBeTruthy();
    expect(screen.getByLabelText('Magnétoscope : éteint')).toBeTruthy();
    expect(state('Patiente…')).toMatchObject({ disabled: true });
  });

  it('says when it cannot load, and tries again', async () => {
    api.getMachine.mockRejectedValueOnce(offline());
    await render(<Machine />);
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    await press('Réessayer');
    expect(await screen.findByText('2 FILMS')).toBeTruthy();
    expect(screen.queryByText(films.OFFLINE)).toBeNull();
  });

  it('sends to « Rechercher » without enough films to see', async () => {
    api.getMachine.mockResolvedValue({ age: 30, films: [] });
    const page = await open('0 FILM');
    expect(screen.getByText(/Ajoute deux films à voir/)).toBeTruthy();
    await press('Rechercher des films');
    expect(router.navigate).toHaveBeenCalledWith('/rechercher');
    await page.unmount();
    api.getMachine.mockResolvedValue({ age: 30, films: [film(1), film(2, { seen: true })] });
    await open('1 FILM');
    expect(screen.getByText(/Ajoute encore un film/)).toBeTruthy();
  });

  it('draws from one of my boxes, or from an automatic one', async () => {
    api.getMachine.mockResolvedValue({
      age: 30,
      films: [
        film(1, { collectionIds: ['c1'] }),
        film(2, { collectionIds: ['c1'], genres: [27] }),
        film(3, { genres: [27] }),
        film(4, { genres: [27], inMyList: false, collectionIds: ['c1'] }),
      ],
    });
    api.getCollections.mockResolvedValue([box('c1', 'DVD', [1, 2, 4]), box('c2', 'Vide', [])]);
    api.getCategories.mockResolvedValue([
      autoBox('genre:27', 'genre', 'Horreur', [2, 3]),
      autoBox('epoque:1980', 'epoque', 'Années 80', [1]),
    ]);
    await open('3 FILMS');
    await press('Un carton');
    await press('DVD, 3 films');
    expect(screen.queryByText('Dans quel carton ?')).toBeNull();
    expect(screen.getByText('Dans « DVD »')).toBeTruthy();
    expect(screen.getByText('3 FILMS')).toBeTruthy();
    expect(settings.saveMachineSettings).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: { kind: 'carton', id: 'c1' } }),
    );

    await press('Un carton');
    expect(state('DVD, 3 films')).toMatchObject({ checked: true });
    await press('Automatiques');
    await press('Époque');
    expect(screen.queryByText('Horreur')).toBeNull();
    await press('Genre');
    await press('Horreur, 2 films');
    expect(screen.getByText('Dans « Horreur »')).toBeTruthy();

    // Opened again, the list starts where the chosen box is.
    await press('Un carton');
    expect(state('Horreur, 2 films')).toMatchObject({ checked: true });
    await press('Mes cartons');
    await press('Vide, 0 film');
    expect(screen.getByText('Il me faut au moins 2 films à voir dans ce carton.')).toBeTruthy();
    expect(state('Piocher')).toMatchObject({ disabled: true });
    await press('Un carton');
    await press('Fermer');
    expect(screen.queryByText('Dans quel carton ?')).toBeNull();
  });

  it('has something to say without any box', async () => {
    api.getMachine.mockResolvedValue({ age: 30, films: [] });
    await open('0 FILM');
    await press('Un carton');
    expect(screen.getByText(/je les classe ici tout seul/)).toBeTruthy();
    await press('Mes cartons');
    expect(screen.getByText(/Tu n’as pas encore de carton à toi/)).toBeTruthy();
  });

  it('goes back to the whole list once the box is gone', async () => {
    saved.mockResolvedValue({ source: { kind: 'carton', id: 'c9' } });
    await open();
    expect(await screen.findByText('Dans tes films à voir')).toBeTruthy();
  });
});

describe('the remote', () => {
  beforeEach(() =>
    api.getMachine.mockResolvedValue({
      age: 15,
      films: [
        film(1, { runtime: 80, genres: [27] }),
        film(2, { runtime: 140 }),
        film(3, { seen: true, certification: '10' }),
        film(4, { certification: '16' }),
      ],
    }),
  );

  it('counts the films at each press, and remembers', async () => {
    await open();
    await press('Réglages');
    expect(screen.getByText('prêts')).toBeTruthy();
    expect(state(/moins de 16 ans.*, bloqué par ton âge/)).toMatchObject({ disabled: true });
    await press('1 h 30');
    expect(screen.getAllByText(/^1 film$/i).length).toBe(2);
    expect(settings.saveMachineSettings).toHaveBeenLastCalledWith(
      expect.objectContaining({ maxRuntime: 90 }),
    );
    await press('Tout enlever');
    await press('Avec');
    expect(screen.getByText('3 films')).toBeTruthy();
    await press('Tous publics');
    expect(screen.getByText('2 films')).toBeTruthy();

    await press('Genres : tous');
    await press('Horreur');
    expect(screen.getByText('1 film')).toBeTruthy();
    await press('Comédie');
    expect(screen.getByText('2 films')).toBeTruthy();
    await press('Comédie');
    await press('Retour aux réglages');
    expect(keyNamed('Genres : horreur')).toBeTruthy();
    await press('Fermer');
    expect(keyNamed('Réglages, 2 en place')).toBeTruthy();
    expect(screen.getByText(/Enlève un réglage/)).toBeTruthy();

    await press('Réglages, 2 en place');
    await press('Genres : horreur');
    await press('Tous');
    expect(screen.getByText('2 films')).toBeTruthy();
  });

  it('starts from what was set last time', async () => {
    saved.mockResolvedValue({ maxRuntime: 90 });
    await open('1 FILM');
  });

  it('forgets a genre the next box has none of', async () => {
    saved.mockResolvedValue({ genres: [27] });
    api.getCollections.mockResolvedValue([box('c1', 'DVD', [])]);
    await open('1 FILM');
    await press('Un carton');
    await press('DVD, 0 film');
    expect(settings.saveMachineSettings).toHaveBeenLastCalledWith(
      expect.objectContaining({ genres: [] }),
    );
  });
});

describe('a draw', () => {
  it('runs, shows the film, and brings another one', async () => {
    await open();
    await draw();
    expect(screen.getByLabelText('Magnétoscope : cassette éjectée')).toBeTruthy();
    await press('Film 1, 2000, 1 h 40, comédie');
    await press('Sa fiche');
    expect((router.push as jest.Mock).mock.calls).toEqual([['/film/1'], ['/film/1']]);
    await press('Un autre');
    expect(await screen.findByLabelText('Film 2, 2000, 1 h 40, comédie')).toBeTruthy();
    await press('Retour à la machine');
    expect(screen.getByText('On pioche où ?')).toBeTruthy();
  });

  it('fetches the wide picture while the reel runs, and does without one that is gone', async () => {
    const prefetch = jest.spyOn(Image, 'prefetch').mockRejectedValue(new Error('offline'));
    api.getMachine.mockResolvedValue({
      age: 30,
      films: [film(1, { backdropPath: '/b.jpg' }), film(2)],
    });
    await open();
    await draw();
    expect(prefetch).toHaveBeenCalledWith(expect.stringContaining('/w780/b.jpg'));
    const picture = within(keyNamed(/^Film 1, 2000/)).getByTestId('picture', {
      includeHiddenElements: true,
    });
    await fireEvent(picture, 'error');
    expect(screen.queryByTestId('picture', { includeHiddenElements: true })).toBeNull();
  });

  it('follows the back key of the phone', async () => {
    const listen = jest.spyOn(BackHandler, 'addEventListener');
    await open();
    const back = listen.mock.calls.find(([event]) => event === 'hardwareBackPress')![1];
    expect(back({} as never)).toBe(false);
    await draw();
    await act(async () => expect(back({} as never)).toBe(true));
    expect(screen.getByText('On pioche où ?')).toBeTruthy();
  });

  it('puts the film in a box', async () => {
    api.getCollections.mockResolvedValue([box('c1', 'DVD', [])]);
    await open();
    await draw();
    await press('Dans un carton');
    await press(/^DVD, /);
    expect(api.addToCollection).toHaveBeenCalledWith('c1', 1);
    await press('C’est bon');
    expect(await screen.findByText('Rangé dans « DVD »')).toBeTruthy();
    expect(keyNamed('Dans un carton, déjà rangé')).toBeTruthy();
  });

  it('is kept for tonight', async () => {
    await open();
    await draw();
    api.showFilm.mockRejectedValueOnce(offline());
    await press('On le regarde ce soir');
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.showFilm.mockResolvedValueOnce(showing(film(1)));
    api.getNowShowing.mockResolvedValue(showing(film(1)));
    await press('On le regarde ce soir');
    expect(await screen.findByText('Ce soir, c’est…')).toBeTruthy();
    expect(api.showFilm).toHaveBeenLastCalledWith(1);
    expect(screen.queryByText(films.OFFLINE)).toBeNull();
    await press('Sa fiche');
    expect(router.push).toHaveBeenLastCalledWith('/film/1');
  });
});

describe('tonight’s film', () => {
  beforeEach(() => api.getNowShowing.mockResolvedValue(showing(film(2))));
  const openTonight = async () => {
    await render(<Machine />);
    await screen.findByText('Ce soir, c’est…');
  };

  it('is replaced by another, unless it is taken back', async () => {
    await openTonight();
    expect(screen.getByLabelText('Magnétoscope : lecture')).toBeTruthy();
    await press('Piocher autre chose');
    await press('Retour au film de ce soir');
    await press('Piocher autre chose');
    await draw();
    api.showFilm.mockResolvedValueOnce(showing(film(1)));
    api.getNowShowing.mockResolvedValue(showing(film(1)));
    await press('On le regarde ce soir');
    expect(await screen.findByText('À la place de « Film 2 »')).toBeTruthy();
    expect(keyNamed(/^Film 1/)).toBeTruthy();
    api.getNowShowing.mockResolvedValue(showing(film(2)));
    await press('Annuler');
    expect(api.showFilm).toHaveBeenLastCalledWith(2);
    expect(await screen.findByLabelText(/^Film 2/)).toBeTruthy();
  });

  it('comes out of the VCR, and goes back in', async () => {
    await openTonight();
    api.ejectFilm.mockRejectedValueOnce(offline());
    await press('Éjecter');
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    expect(screen.getByText('Ce soir, c’est…')).toBeTruthy();
    api.getNowShowing.mockResolvedValue(null);
    await press('Éjecter');
    expect(await screen.findByText('Sorti du magnétoscope')).toBeTruthy();
    expect(screen.getByText('On pioche où ?')).toBeTruthy();
    api.showFilm.mockRejectedValueOnce(offline());
    await press('Annuler');
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    expect(screen.getByText('On pioche où ?')).toBeTruthy();
  });

  it('is marked seen, or not after all', async () => {
    await openTonight();
    api.getNowShowing.mockResolvedValue(null);
    await press('Je l’ai vu');
    expect(await screen.findByText('Rangé dans tes films déjà vus')).toBeTruthy();
    expect(api.markSeen).toHaveBeenCalledWith(2);
    api.getNowShowing.mockResolvedValue(showing(film(2)));
    await press('Annuler');
    expect(await screen.findByText('Ce soir, c’est…')).toBeTruthy();
    expect(api.unmarkSeen).toHaveBeenCalledWith(2);
    expect(api.showFilm).toHaveBeenCalledWith(2);
  });

  it('may be liked or not, on the ticket', async () => {
    await openTonight();
    api.getNowShowing.mockResolvedValue(null);
    await press('Je l’ai vu');
    await screen.findByText('Tu l’as aimé ?');
    api.markSeen.mockRejectedValueOnce(offline());
    await press('Pas pour moi');
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    await press('J’ai aimé');
    expect(await screen.findByText('C’est noté : plus de films comme ça')).toBeTruthy();
    expect(api.markSeen).toHaveBeenLastCalledWith(2, true);
    expect(screen.queryByText(films.OFFLINE)).toBeNull();
    await press('Annuler');
    expect(api.markSeen).toHaveBeenLastCalledWith(2, null);
    // The film is still seen.
    expect(api.unmarkSeen).not.toHaveBeenCalled();
  });

  it('leaves room for a draw asked from a box', async () => {
    (settings.takeAsked as jest.Mock).mockReturnValueOnce(true);
    await open();
    expect(screen.getByText('On pioche où ?')).toBeTruthy();
  });
});

describe('a surprise', () => {
  const found = [
    film(11, { inMyList: false }),
    film(12, { inMyList: false, certification: '16' }),
    film(13, { inMyList: false }),
  ];
  beforeEach(() => {
    api.getSurprise.mockResolvedValue({ missing: 0, films: found });
    saved.mockResolvedValue({ source: { kind: 'surprise' }, list: 'tendances' });
  });

  it('comes from elsewhere, and may join my films', async () => {
    await open('TENDANCES');
    await screen.findByText('Hors de ta liste, dans les tendances');
    expect(api.getSurprise.mock.calls[0]![0]).toBe('list=tendances&maxCertification=18');
    await draw();
    await press('À voir');
    expect(api.addToMyList).toHaveBeenCalledWith(11);
    expect(await screen.findByText('Ajouté à tes films à voir')).toBeTruthy();
    expect(state('À voir')).toMatchObject({ checked: true });
    await press('Annuler');
    expect(api.removeFromMyList).toHaveBeenCalledWith(11);
    // Other films for the next draw.
    await press('Retour à la machine');
    expect(api.getSurprise).toHaveBeenCalledTimes(2);
  });

  it('asks again once the remote is put down, only if something changed', async () => {
    await open('TENDANCES');
    await press('Réglages');
    expect(screen.getByText('Rayon')).toBeTruthy();
    expect(screen.queryByText('Films déjà vus')).toBeNull();
    await press('Populaires');
    await press('2 h');
    expect(api.getSurprise).toHaveBeenCalledTimes(1);
    await press('Fermer');
    expect(await screen.findByText('Hors de ta liste, parmi les populaires')).toBeTruthy();
    expect(api.getSurprise.mock.calls.at(-1)![0]).toBe(
      'list=populaires&maxCertification=18&maxRuntime=120',
    );
    await press('Réglages, 1 en place');
    await press('Fermer');
    expect(api.getSurprise).toHaveBeenCalledTimes(2);
  });

  it('says when it finds nothing, or cannot look', async () => {
    api.getSurprise.mockRejectedValueOnce(offline());
    await render(<Machine />);
    expect(await screen.findByText(films.OFFLINE)).toBeTruthy();
    api.getSurprise.mockReturnValueOnce(new Promise(() => {}));
    await press('Réessayer');
    expect(await screen.findByText('Je cherche des films…')).toBeTruthy();
    await press('À voir');
    api.getSurprise.mockResolvedValue({ missing: 0, films: [] });
    await press('Surprise');
    expect(await screen.findByText(/Tu as déjà tout ce qu’il y a ici/)).toBeTruthy();
    await press('Réglages');
    await press('Pour toi');
    await press('Fermer');
    expect(await screen.findByText(/Je n’ai plus rien à te conseiller/)).toBeTruthy();
  });

  it('is chosen for me, or among the trends until it knows my tastes', async () => {
    saved.mockResolvedValue({ source: { kind: 'surprise' } });
    api.getSurprise.mockResolvedValueOnce({ missing: 2, films: found });
    await open('TENDANCES');
    expect(api.getSurprise.mock.calls[0]![0]).toBe('list=pour-toi&maxCertification=18');
    expect(
      await screen.findByText('Dans les tendances, le temps de connaître tes goûts'),
    ).toBeTruthy();
    await draw();
    await press('Retour à la machine');
    expect(await screen.findByText('Hors de ta liste, choisis pour toi')).toBeTruthy();
    expect(screen.getByText('POUR TOI')).toBeTruthy();
  });
});

describe('animations', () => {
  it('run unless the phone turns them off', async () => {
    const remove = jest.fn();
    const listen = jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockReturnValue({ remove } as never);
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockRejectedValue(new Error('no'));
    const page = await open();
    expect(listen.mock.calls[0]![0]).toBe('reduceMotionChanged');
    await press('Piocher');
    expect(screen.getByText('Ça tourne…')).toBeTruthy();
    expect(screen.getByLabelText('Magnétoscope : ça tourne')).toBeTruthy();
    expect(state('Surprise')).toMatchObject({ disabled: true });
    await page.unmount();
    await open();
    const change = listen.mock.calls.at(-1)![1] as unknown as (on: boolean) => void;
    await act(() => change(true));
    await draw();
    expect(remove).toHaveBeenCalled();
  });
});

describe('the first draw, that Bobine guides', () => {
  let guide: { stage: ReturnType<typeof useStage>; machine: ReturnType<typeof useGuidedMachine> };
  /** What Bobine knows of the machine. */
  function Bobine() {
    guide = { stage: useStage(), machine: useGuidedMachine() };
    return null;
  }
  const guided = async () => {
    await render(
      <>
        <Machine />
        <Bobine />
      </>,
    );
    // The welcome opened before any film was kept.
    await screen.findByText('0 FILM');
  };
  beforeEach(() => api.getMachine.mockResolvedValue({ age: 30, films: [] }));
  afterEach(() => act(async () => goTo(null)));

  it('takes the films just kept, whatever the machine was set to, then tells of the film', async () => {
    saved.mockResolvedValue({ source: { kind: 'carton', id: 'b1' }, maxRuntime: 90 });
    await guided();
    expect(guide.machine).toBeNull();
    api.getMachine.mockResolvedValue({ age: 30, films: [film(1), film(2, { runtime: 200 })] });
    await act(async () => goTo('draw'));
    expect(await screen.findByText('2 FILMS')).toBeTruthy();
    expect(settings.saveMachineSettings).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: { kind: 'a-voir' }, maxRuntime: null }),
    );
    expect(guide.machine).toMatchObject({ status: 'ready' });
    await act(async () => {
      guide.machine?.pull();
      goTo('drawing');
    });
    expect(await screen.findByText('La machine a sorti…')).toBeTruthy();
    expect(guide).toMatchObject({ stage: 'drawn', machine: null });
  });

  it('says that it has nothing to draw', async () => {
    await guided();
    let answer: (error: unknown) => void = () => {};
    api.getMachine.mockReturnValue(new Promise((_, reject) => (answer = reject)));
    await act(async () => goTo('draw'));
    expect(guide.machine).toMatchObject({ status: 'waiting' });
    await act(async () => answer(offline()));
    expect(guide.machine).toMatchObject({ status: 'failed' });
  });
});
