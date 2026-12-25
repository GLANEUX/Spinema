import { useSyncExternalStore } from 'react';
import type { HostInstance } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * What Bobine is showing over the tabs: the welcome of a new account (hello, three films to keep,
 * a first draw, the way to the tour), or the tour, one stop per tab.
 */
export type Stage =
  'hello' | 'films' | 'draw' | 'drawing' | 'drawn' | 'ready' | { stop: 1 | 2 | 3 | 4 | 5 };

/** The machine, during the first draw: whether it can, and what the ringed key does. */
export interface GuidedDraw {
  status: 'waiting' | 'ready' | 'failed';
  pull: () => void;
}

let stage: Stage | null = null;
let machine: GuidedDraw | null = null;
const listeners = new Set<() => void>();
const tell = () => {
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useStage = () => useSyncExternalStore(subscribe, () => stage);
export const useGuidedMachine = () => useSyncExternalStore(subscribe, () => machine);
export function goTo(next: Stage | null) {
  stage = next;
  tell();
}
export const startTour = () => goTo({ stop: 1 });
export function offerMachine(next: GuidedDraw | null) {
  machine = next;
  tell();
}

// --- Who is to be welcomed: the account just created on this phone. ---

const KEY = 'spinema_accueil';
let expected: string | null = null;
const plain = (email: string) => email.trim().toLowerCase();

/** Read once, before the first screen shows. Never throws. */
export async function loadWelcome(): Promise<void> {
  try {
    expected = await SecureStore.getItemAsync(KEY);
  } catch {
    expected = null;
  }
}

/** An account is being created: Bobine will say hello when it opens, today or after its e-mail. */
export async function expectWelcome(email: string): Promise<void> {
  expected = plain(email);
  try {
    await SecureStore.setItemAsync(KEY, expected);
  } catch {
    // Not critical: only an app closed before the first sign-in would forget the welcome.
  }
}

/** Seen, or passed: it does not come back. */
export async function welcomeSeen(): Promise<void> {
  expected = null;
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {
    // It would show once more, with its « Passer ».
  }
}

/** The app has just opened for this account. */
export function greet(email: string) {
  if (expected !== null && expected === plain(email)) goTo('hello');
}

// --- What Bobine points at. ---

export interface Spot {
  x: number;
  y: number;
  width: number;
  height: number;
}
const spots = new Map<string, HostInstance>();

/** `ref` of something Bobine may point at. */
export const spotRef = (name: string) => (view: HostInstance | null) => {
  if (view) spots.set(name, view);
  else spots.delete(name);
};

/** Where it is, seen from `from`. Both are measured the same way, whatever is above them. */
export function findSpot(name: string, from: HostInstance, then: (spot: Spot) => void) {
  spots.get(name)?.measure((_x, _y, width, height, left, top) =>
    from.measure((_fx, _fy, _w, _h, fromLeft, fromTop) => {
      if (width > 0) then({ x: left - fromLeft, y: top - fromTop, width, height });
    }),
  );
}
