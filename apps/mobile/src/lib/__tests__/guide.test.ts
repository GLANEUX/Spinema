import * as SecureStore from 'expo-secure-store';
import { act, renderHook } from '@testing-library/react-native';
import {
  expectWelcome,
  findSpot,
  goTo,
  greet,
  loadWelcome,
  spotRef,
  startTour,
  useStage,
  welcomeSeen,
} from '../guide';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));
const store = SecureStore as unknown as Record<
  'getItemAsync' | 'setItemAsync' | 'deleteItemAsync',
  jest.Mock
>;

beforeEach(async () => {
  jest.clearAllMocks();
  await welcomeSeen();
  goTo(null);
});

describe('who is welcomed', () => {
  it('is the account just created here, whatever the way its e-mail is written', async () => {
    const { result } = await renderHook(() => useStage());
    await act(async () => greet('lou@example.fr'));
    expect(result.current).toBeNull();
    await expectWelcome(' Lou@Example.fr ');
    expect(store.setItemAsync).toHaveBeenCalledWith('spinema_accueil', 'lou@example.fr');
    await act(async () => greet('quelquun@example.fr'));
    expect(result.current).toBeNull();
    await act(async () => greet('lou@example.fr'));
    expect(result.current).toBe('hello');
  });

  it('is remembered until it is seen, even if the app was closed', async () => {
    const { result } = await renderHook(() => useStage());
    store.getItemAsync.mockResolvedValueOnce('lou@example.fr');
    await loadWelcome();
    await act(async () => greet('lou@example.fr'));
    expect(result.current).toBe('hello');
    await act(async () => goTo(null));
    await welcomeSeen();
    expect(store.deleteItemAsync).toHaveBeenLastCalledWith('spinema_accueil');
    await act(async () => greet('lou@example.fr'));
    expect(result.current).toBeNull();
  });

  it('does without the phone’s storage', async () => {
    const { result } = await renderHook(() => useStage());
    store.getItemAsync.mockRejectedValueOnce(new Error('verrouillé'));
    store.setItemAsync.mockRejectedValueOnce(new Error('verrouillé'));
    store.deleteItemAsync.mockRejectedValueOnce(new Error('verrouillé'));
    await loadWelcome();
    await expectWelcome('lou@example.fr');
    await act(async () => greet('lou@example.fr'));
    expect(result.current).toBe('hello');
    await expect(welcomeSeen()).resolves.toBeUndefined();
  });
});

it('starts the tour at the first tab', async () => {
  const { result } = await renderHook(() => useStage());
  await act(async () => startTour());
  expect(result.current).toEqual({ stop: 1 });
});

describe('what Bobine points at', () => {
  const at = (left: number, top: number, width: number, height: number) =>
    ({
      measure: (then: (...box: number[]) => void) => then(0, 0, width, height, left, top),
    }) as never;

  it('is found from where Bobine stands, whatever is above both', () => {
    const then = jest.fn();
    const ref = spotRef('tab-moi');
    ref(at(300, 760, 60, 56));
    findSpot('tab-moi', at(0, 40, 390, 804), then);
    expect(then).toHaveBeenCalledWith({ x: 300, y: 720, width: 60, height: 56 });
  });

  it('is nothing once it left the screen, or before it is laid out', () => {
    const then = jest.fn();
    const ref = spotRef('tab-moi');
    ref(at(0, 0, 0, 0));
    findSpot('tab-moi', at(0, 0, 390, 844), then);
    ref(null);
    findSpot('tab-moi', at(0, 0, 390, 844), then);
    expect(then).not.toHaveBeenCalled();
  });
});
