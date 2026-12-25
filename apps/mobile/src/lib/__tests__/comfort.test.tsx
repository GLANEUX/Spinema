import { act, render, renderHook, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { theme } from '@spinema/shared';
import { Text } from '../../components/Text';
import { comfort, loadComfort, setComfort, useComfort } from '../comfort';
import { useReduceMotion } from '../useReduceMotion';

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }));
const store = SecureStore as jest.Mocked<typeof SecureStore>;

beforeEach(async () => {
  jest.clearAllMocks();
  store.getItemAsync.mockResolvedValue(null);
  await act(loadComfort);
});

describe('« Réglages »', () => {
  it('starts with sounds and vibrations, handwriting and animations', () => {
    expect((['sound', 'vibration', 'plain', 'calm'] as const).map(comfort)).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });

  it('comes back as it was left, one unreadable setting aside', async () => {
    store.getItemAsync.mockImplementation(async (key) => {
      if (key === 'spinema_calme') throw new Error('keystore');
      return { spinema_sound: 'off', spinema_ecriture: 'on' }[key] ?? null;
    });
    await loadComfort();
    expect(comfort('sound')).toBe(false);
    expect(comfort('vibration')).toBe(true);
    expect(comfort('plain')).toBe(true);
    expect(comfort('calm')).toBe(false);
  });

  it('changes everywhere at once, and is written down', async () => {
    const { result } = await renderHook(() => ({
      calm: useComfort('calm'),
      still: useReduceMotion(),
    }));
    expect(result.current).toEqual({ calm: false, still: false });
    await act(() => setComfort('calm', true));
    expect(result.current).toEqual({ calm: true, still: true });
    expect(store.setItemAsync).toHaveBeenCalledWith('spinema_calme', 'on');
    store.setItemAsync.mockRejectedValueOnce(new Error('keystore'));
    await act(() => setComfort('calm', false));
    expect(result.current.still).toBe(false);
  });
});

describe('« Écriture simple »', () => {
  it('prints what was handwritten, and leaves the rest alone', async () => {
    await render(
      <>
        <Text style={[{ fontFamily: theme.fonts.feutre }, { fontSize: 30 }]}>marqueur</Text>
        <Text style={{ fontFamily: theme.fonts.main, fontSize: 20 }}>main</Text>
        <Text style={{ fontFamily: theme.fonts.imprime, color: 'red' }}>jaquette</Text>
        <Text style={{ fontFamily: theme.fonts.texte, fontSize: 16 }}>texte</Text>
        <Text>rien</Text>
      </>,
    );
    expect(screen.getByText('main')).toHaveStyle({ fontFamily: theme.fonts.main });
    await act(() => setComfort('plain', true));
    const print = theme.fonts.texteFort;
    expect(screen.getByText('marqueur')).toHaveStyle({ fontFamily: print, fontSize: 30 });
    expect(screen.getByText('main')).toHaveStyle({ fontFamily: print, fontSize: 17 });
    expect(screen.getByText('jaquette')).toHaveStyle({ fontFamily: print, color: 'red' });
    expect(screen.getByText('texte')).toHaveStyle({ fontFamily: theme.fonts.texte, fontSize: 16 });
  });
});
