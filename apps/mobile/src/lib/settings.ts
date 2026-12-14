import * as SecureStore from 'expo-secure-store';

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
