import { createExpoMetronomePlayer } from './expo-metronome-player';

const mockAudio = {
  play: jest.fn(),
  pause: jest.fn(),
  remove: jest.fn(),
  loop: false,
  currentTime: 0,
};
const mockWritten: Uint8Array[] = [];
const mockDeleted: string[] = [];

jest.mock('expo-audio', () => ({ createAudioPlayer: jest.fn(() => mockAudio) }));
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: class {
    readonly uri: string;
    constructor(directory: string, name: string) {
      this.uri = `${directory}/${name}`;
    }
    write(bytes: Uint8Array) {
      mockWritten.push(bytes);
    }
    delete() {
      mockDeleted.push(this.uri);
    }
  },
}));

const pulse = { bpm: 120, beats: 4 };

describe('createExpoMetronomePlayer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockWritten.length = 0;
    mockDeleted.length = 0;
    mockAudio.loop = false;
    mockAudio.currentTime = 0;
  });

  it('loops a WAV of whole bars, long enough for the turn to be rare', () => {
    createExpoMetronomePlayer().start(pulse);

    const seconds = ((mockWritten[0]?.length ?? 0) - 44) / 2 / 22_050;
    expect(seconds).toBeGreaterThanOrEqual(60);
    expect(seconds % 2).toBeCloseTo(0);
    expect(mockAudio.loop).toBe(true);
    expect(mockAudio.play).toHaveBeenCalledTimes(1);
  });

  it('tells the position by the player', () => {
    const sound = createExpoMetronomePlayer().start(pulse);
    mockAudio.currentTime = 1.25;

    expect(sound.position()).toBe(1.25);
  });

  it('stops at once and deletes the file, only once', () => {
    const sound = createExpoMetronomePlayer().start(pulse);
    sound.stop();
    sound.stop();

    expect(mockAudio.pause).toHaveBeenCalledTimes(1);
    expect(mockAudio.remove).toHaveBeenCalledTimes(1);
    expect(mockDeleted).toHaveLength(1);
  });

  it('keeps the beat on the screen, and nothing behind, when the device has no sound', () => {
    jest.useFakeTimers();
    mockAudio.play.mockImplementationOnce(() => {
      throw new Error('Audio unavailable');
    });
    const sound = createExpoMetronomePlayer().start(pulse);
    jest.advanceTimersByTime(1500);

    expect(sound.position()).toBeCloseTo(1.5);
    expect(mockAudio.remove).toHaveBeenCalledTimes(1);
    expect(mockDeleted).toHaveLength(1);
    jest.useRealTimers();
  });
});
