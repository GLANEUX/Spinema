import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { buzz, play, resetSounds } from '../sound';

const create = createAudioPlayer as jest.Mock;

beforeEach(() => {
  resetSounds();
  jest.clearAllMocks();
});

describe('machine sounds', () => {
  it('stays silent when sound is off', () => {
    play('tick', false);
    expect(create).not.toHaveBeenCalled();
  });

  it('loads each sound once, mixes with other apps, and plays from the start', () => {
    play('tick', true);
    play('tick', true);
    expect(create).toHaveBeenCalledTimes(1);
    expect(setAudioModeAsync).toHaveBeenCalledWith(
      expect.objectContaining({ playsInSilentMode: false }),
    );
    const player = create.mock.results[0]!.value as { play: jest.Mock; seekTo: jest.Mock };
    expect(player.seekTo).toHaveBeenCalledWith(0);
    expect(player.play).toHaveBeenCalledTimes(2);
  });

  it('never throws when audio fails', () => {
    create.mockImplementationOnce(() => {
      throw new Error('no audio');
    });
    expect(() => play('fanfare', true)).not.toThrow();
    create.mockReturnValueOnce({
      seekTo: jest.fn(),
      play: () => {
        throw new Error('busy');
      },
    });
    expect(() => play('clunk', true)).not.toThrow();
  });

  it('buzzes on stop and on success, ignoring phones without vibration', async () => {
    buzz('stop');
    expect(Haptics.impactAsync).toHaveBeenCalledWith('heavy');
    (Haptics.notificationAsync as jest.Mock).mockRejectedValueOnce(new Error('none'));
    buzz('success');
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
    await Promise.resolve();
  });
});
