import { useSyncExternalStore } from 'react';
import * as SecureStore from 'expo-secure-store';

/** « Réglages »: what makes the app easier for this person, kept on the phone. */
export interface Comfort {
  sound: boolean;
  vibration: boolean;
  /** « Écriture simple »: no handwriting, no heavy italics. */
  plain: boolean;
  /** « Moins d'animations », on top of the phone's own setting. */
  calm: boolean;
}
type Name = keyof Comfort;

const DEFAULTS: Comfort = { sound: true, vibration: true, plain: false, calm: false };
const KEYS: Record<Name, string> = {
  sound: 'spinema_sound',
  vibration: 'spinema_vibration',
  plain: 'spinema_ecriture',
  calm: 'spinema_calme',
};

let current = DEFAULTS;
const listeners = new Set<() => void>();
function put(next: Comfort) {
  current = next;
  for (const listener of listeners) listener();
}

/** Read once, before the first screen shows. Never throws. */
export async function loadComfort(): Promise<void> {
  const next = { ...DEFAULTS };
  await Promise.all(
    (Object.keys(KEYS) as Name[]).map(async (name) => {
      try {
        const saved = await SecureStore.getItemAsync(KEYS[name]);
        if (saved) next[name] = saved === 'on';
      } catch {
        // Unreadable: this one keeps its default.
      }
    }),
  );
  put(next);
}

/** Changes everywhere at once, then is written down. */
export async function setComfort(name: Name, on: boolean): Promise<void> {
  put({ ...current, [name]: on });
  try {
    await SecureStore.setItemAsync(KEYS[name], on ? 'on' : 'off');
  } catch {
    // Not critical: the setting simply won't survive a restart.
  }
}

/** Outside a component: when a sound or a vibration is due. */
export const comfort = (name: Name) => current[name];

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
/** One setting, followed while it changes. */
export const useComfort = (name: Name) => useSyncExternalStore(subscribe, () => current[name]);
