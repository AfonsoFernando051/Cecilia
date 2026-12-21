import { createExpoNotePlayer } from './expo-note-player';

const mockAudio = { play: jest.fn(), pause: jest.fn(), remove: jest.fn() };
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

describe('createExpoNotePlayer', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockWritten.length = 0;
    mockDeleted.length = 0;
    mockAudio.play.mockClear();
    mockAudio.pause.mockClear();
    mockAudio.remove.mockClear();
  });
  afterEach(() => jest.useRealTimers());

  it('plays the notes from a WAV file in the cache and cleans up when they end', () => {
    createExpoNotePlayer().play([
      { notes: [60], seconds: 0.5 },
      { notes: [62], seconds: 0.5 },
    ]);

    expect(String.fromCharCode(...(mockWritten[0]?.slice(0, 4) ?? []))).toBe('RIFF');
    expect(mockAudio.play).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(1_500);
    expect(mockAudio.remove).toHaveBeenCalledTimes(1);
    expect(mockDeleted).toHaveLength(1);
  });

  it('stops at once when asked, only once', () => {
    const calls: string[] = [];
    mockAudio.pause.mockImplementationOnce(() => calls.push('pause'));
    mockAudio.remove.mockImplementationOnce(() => calls.push('remove'));
    const stop = createExpoNotePlayer().play([{ notes: [60], seconds: 2 }]);

    stop();
    stop();
    jest.advanceTimersByTime(5_000);

    expect(mockAudio.pause).toHaveBeenCalledTimes(1);
    expect(calls).toEqual(['pause', 'remove']);
    expect(mockAudio.remove).toHaveBeenCalledTimes(1);
  });

  it('releases the file and player when native playback fails', () => {
    mockAudio.play.mockImplementationOnce(() => {
      throw new Error('Audio unavailable');
    });

    const stop = createExpoNotePlayer().play([{ notes: [60], seconds: 1 }]);
    stop();

    expect(mockAudio.remove).toHaveBeenCalledTimes(1);
    expect(mockDeleted).toHaveLength(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('cleans up even if the device no longer accepts pause', () => {
    const stop = createExpoNotePlayer().play([{ notes: [60], seconds: 2 }]);
    mockAudio.pause.mockImplementationOnce(() => {
      throw new Error('Device unavailable');
    });

    stop();

    expect(mockAudio.remove).toHaveBeenCalledTimes(1);
    expect(mockDeleted).toHaveLength(1);
  });

  it('plays nothing without sounds', () => {
    createExpoNotePlayer().play([]);

    expect(mockWritten).toHaveLength(0);
    expect(mockAudio.play).not.toHaveBeenCalled();
  });
});
