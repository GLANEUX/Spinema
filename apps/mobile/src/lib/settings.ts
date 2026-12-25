import * as SecureStore from 'expo-secure-store';
import { CRITERIA, type Criterion } from '@spinema/shared';
import { parseSettings, type Source } from './machine';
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

let asked = false;

/**
 * « Piocher dans ce carton »: the machine will draw from it. The genres go, they were chosen among
 * the films of another place.
 */
export async function drawFrom(source: Source): Promise<void> {
  const settings = parseSettings(await loadMachineSettings());
  await saveMachineSettings({ ...settings, source, genres: [] });
  asked = true;
}

/** Whether a draw was just asked for from another page: the machine then opens ready for it. */
export function takeAsked(): boolean {
  const was = asked;
  asked = false;
  return was;
}

/** The lists that remember how they are shown: « À voir », and all the boxes together. */
const LIST_KEYS = { 'a-voir': 'spinema_a_voir', cartons: 'spinema_cartons' } as const;
export type ListName = keyof typeof LIST_KEYS;

/** How a list is shown: posters or lying boxes, and in which order. */
export interface ListSettings {
  view: 'affiches' | 'tranches';
  sort: Sort | null;
}
export const DEFAULT_LIST: ListSettings = { view: 'affiches', sort: null };

/** The list's settings kept on the phone; anything unreadable falls back to the defaults. */
export async function loadListSettings(list: ListName): Promise<ListSettings> {
  try {
    const raw = await SecureStore.getItemAsync(LIST_KEYS[list]);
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

export async function saveListSettings(list: ListName, settings: ListSettings): Promise<void> {
  try {
    await SecureStore.setItemAsync(LIST_KEYS[list], JSON.stringify(settings));
  } catch {
    // Not critical: the list starts from its defaults next time.
  }
}

const CATEGORIES_KEY = 'spinema_categories';

/** What « Catégories » shows: my boxes or the automatic ones, and how those are made. */
export interface CategoriesSettings {
  side: 'mes-cartons' | 'automatiques';
  criterion: Criterion;
}
export const DEFAULT_CATEGORIES: CategoriesSettings = { side: 'mes-cartons', criterion: 'genre' };

export async function loadCategoriesSettings(): Promise<CategoriesSettings> {
  try {
    const raw = await SecureStore.getItemAsync(CATEGORIES_KEY);
    const saved = (raw ? JSON.parse(raw) : {}) as { side?: unknown; criterion?: unknown };
    return {
      side: saved.side === 'automatiques' ? 'automatiques' : 'mes-cartons',
      criterion: CRITERIA.find((c) => c === saved.criterion) ?? DEFAULT_CATEGORIES.criterion,
    };
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export async function saveCategoriesSettings(settings: CategoriesSettings): Promise<void> {
  try {
    await SecureStore.setItemAsync(CATEGORIES_KEY, JSON.stringify(settings));
  } catch {
    // Not critical: the page starts from its defaults next time.
  }
}
