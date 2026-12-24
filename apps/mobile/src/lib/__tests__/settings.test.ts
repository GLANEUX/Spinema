import * as SecureStore from 'expo-secure-store';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_LIST,
  loadCategoriesSettings,
  saveCategoriesSettings,
  loadListSettings,
  loadSound,
  saveListSettings,
  saveSound,
} from '../settings';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));

const store = SecureStore as jest.Mocked<typeof SecureStore>;

describe('sound setting', () => {
  it('is on by default and remembers when it is turned off', async () => {
    store.getItemAsync.mockResolvedValueOnce(null);
    expect(await loadSound()).toBe(true);
    store.getItemAsync.mockResolvedValueOnce('off');
    expect(await loadSound()).toBe(false);
    await saveSound(false);
    expect(store.setItemAsync).toHaveBeenCalledWith('spinema_sound', 'off');
  });

  it('falls back to on when the store fails, and ignores save errors', async () => {
    store.getItemAsync.mockRejectedValueOnce(new Error('keystore'));
    expect(await loadSound()).toBe(true);
    store.setItemAsync.mockRejectedValueOnce(new Error('keystore'));
    await expect(saveSound(true)).resolves.toBeUndefined();
  });
});

describe('how a list is shown', () => {
  it('is remembered, and forgiven when unreadable', async () => {
    const get = SecureStore.getItemAsync as jest.Mock;
    get.mockResolvedValueOnce(null);
    expect(await loadListSettings('a-voir')).toEqual(DEFAULT_LIST);
    get.mockResolvedValueOnce('{"view":"tranches","sort":{"key":"note","reversed":true}}');
    expect(await loadListSettings('a-voir')).toEqual({
      view: 'tranches',
      sort: { key: 'note', reversed: true },
    });
    get.mockResolvedValueOnce('{"view":"mur","sort":{"key":"couleur"}}');
    expect(await loadListSettings('a-voir')).toEqual(DEFAULT_LIST);
    get.mockResolvedValueOnce('pas du JSON');
    expect(await loadListSettings('a-voir')).toEqual(DEFAULT_LIST);
    const set = SecureStore.setItemAsync as jest.Mock;
    await saveListSettings('a-voir', DEFAULT_LIST);
    expect(set).toHaveBeenLastCalledWith('spinema_a_voir', JSON.stringify(DEFAULT_LIST));
    await saveListSettings('cartons', DEFAULT_LIST);
    expect(set).toHaveBeenLastCalledWith('spinema_cartons', JSON.stringify(DEFAULT_LIST));
    set.mockRejectedValueOnce(new Error('keystore'));
    await expect(saveListSettings('a-voir', DEFAULT_LIST)).resolves.toBeUndefined();
  });
});

describe('what « Catégories » shows', () => {
  it('is remembered, and forgiven when unreadable', async () => {
    const get = SecureStore.getItemAsync as jest.Mock;
    get.mockResolvedValueOnce('{"side":"automatiques","criterion":"note"}');
    expect(await loadCategoriesSettings()).toEqual({ side: 'automatiques', criterion: 'note' });
    for (const odd of [null, '{"side":"mur","criterion":"couleur"}', 'pas du JSON']) {
      get.mockResolvedValueOnce(odd);
      expect(await loadCategoriesSettings()).toEqual(DEFAULT_CATEGORIES);
    }
    (SecureStore.setItemAsync as jest.Mock).mockRejectedValueOnce(new Error('keystore'));
    await expect(saveCategoriesSettings(DEFAULT_CATEGORIES)).resolves.toBeUndefined();
  });
});
