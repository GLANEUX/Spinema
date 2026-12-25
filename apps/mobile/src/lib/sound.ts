import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import clunk from '../../assets/sounds/clunk.wav';
import fanfare from '../../assets/sounds/fanfare.wav';
import tick from '../../assets/sounds/tick.wav';
import { comfort } from './comfort';

// Made for Spinema by scripts/make-machine-sounds.py: a click, a VCR clunk, a short fanfare.
const SOURCES = { tick, clunk, fanfare } as const;
export type SoundName = keyof typeof SOURCES;

let players: Partial<Record<SoundName, AudioPlayer>> = {};
let ready = false;

/** Loads the machine's sounds once; they never stop other apps' audio for long. */
function player(name: SoundName): AudioPlayer | undefined {
  try {
    if (!ready) {
      ready = true;
      void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(
        () => {},
      );
    }
    players[name] ??= createAudioPlayer(SOURCES[name]);
    return players[name];
  } catch {
    return undefined;
  }
}

/** Plays a machine sound from the start, if sounds are on. Never throws: sound is a bonus. */
export function play(name: SoundName) {
  if (!comfort('sound')) return;
  const p = player(name);
  if (!p) return;
  try {
    void p.seekTo(0);
    p.play();
  } catch {
    // A sound that cannot play is not worth an error.
  }
}

/** A small bump in the hand, if vibrations are on: the reel stops, the film is kept. */
export function buzz(kind: 'stop' | 'success') {
  if (!comfort('vibration')) return;
  const done =
    kind === 'stop'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)
      : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  void done.catch(() => {});
}

/** For tests: forget the loaded players. */
export function resetSounds() {
  players = {};
  ready = false;
}
