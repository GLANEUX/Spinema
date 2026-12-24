import * as SecureStore from 'expo-secure-store';
import { SORT_KEYS, type Sort, type SortKey } from './sort';

const SOUND_KEY = 'spinema_sound';

/** Machine sound effects: on by default (PLAN.md §10), remembered on the phone. */
export async function loadSound(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(SOUND_KEY)) !== 'off';
  } catch {
    return true;
  }
}

export async function saveSound(on: boolean): Promise<void> {
  try {
    await SecureStore.setItemAsync(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // Not critical: the setting simply won't survive a restart.
  }
}

const MACHINE_KEY = 'spinema_machine';

/** The remote's settings, remembered on the phone between draws. */
export async function loadMachineSettings(): Promise<unknown> {
  try {
    const raw = await SecureStore.getItemAsync(MACHINE_KEY);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

export async function saveMachineSettings(settings: object): Promise<void> {
  try {
    await SecureStore.setItemAsync(MACHINE_KEY, JSON.stringify(settings));
  } catch {
    // Not critical: the remote starts from its defaults next time.
  }
}

const LIST_KEY = 'spinema_a_voir';

/** How « À voir » is shown: posters or lying boxes, and in which order. */
export interface ListSettings {
  view: 'affiches' | 'tranches';
  sort: Sort | null;
}
export const DEFAULT_LIST: ListSettings = { view: 'affiches', sort: null };

/** The list's settings kept on the phone; anything unreadable falls back to the defaults. */
export async function loadListSettings(): Promise<ListSettings> {
  try {
    const raw = await SecureStore.getItemAsync(LIST_KEY);
    const saved = (raw ? JSON.parse(raw) : {}) as {
      view?: unknown;
      sort?: { key?: unknown; reversed?: unknown } | null;
    };
    const key = saved.sort?.key as SortKey;
    return {
      view: saved.view === 'tranches' ? 'tranches' : 'affiches',
      sort: SORT_KEYS.includes(key) ? { key, reversed: saved.sort?.reversed === true } : null,
    };
  } catch {
    return DEFAULT_LIST;
  }
}

export async function saveListSettings(settings: ListSettings): Promise<void> {
  try {
    await SecureStore.setItemAsync(LIST_KEY, JSON.stringify(settings));
  } catch {
    // Not critical: the list starts from its defaults next time.
  }
}
