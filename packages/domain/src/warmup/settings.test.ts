import { describe, expect, it } from 'vitest';
import { DEFAULT_VOCAL_SETTINGS, readVocalSettings } from './settings';

describe('readVocalSettings', () => {
  it('starts suggesting, with the medium voice, the normal tempo and nothing dismissed', () => {
    expect(readVocalSettings(undefined)).toEqual(DEFAULT_VOCAL_SETTINGS);
    expect(DEFAULT_VOCAL_SETTINGS).toEqual({
      suggest: true,
      voice: 'medium',
      tempo: 'normal',
      dismissed: [],
      progress: {},
    });
  });

  it('keeps the valid choices of a stored value and drops the rest', () => {
    expect(
      readVocalSettings({ suggest: false, voice: 'low', tempo: 'slow', dismissed: ['a', 3] }),
    ).toEqual({
      suggest: false,
      voice: 'low',
      tempo: 'slow',
      dismissed: ['a'],
      progress: {},
    });
    expect(readVocalSettings({ suggest: 'yes', voice: 'bass', tempo: 'presto' })).toEqual(
      DEFAULT_VOCAL_SETTINGS,
    );
    expect(readVocalSettings('grave')).toEqual(DEFAULT_VOCAL_SETTINGS);
  });

  it('remembers only the most recent dismissed events', () => {
    const many = Array.from({ length: 40 }, (_, i) => `event-${i}`);
    const read = readVocalSettings({ dismissed: many });
    expect(read.dismissed).toHaveLength(30);
    expect(read.dismissed.at(-1)).toBe('event-39');
  });

  it('remembers the progress of each track', () => {
    const progress = { range: { level: 1, comfortable: 2, countedOn: '2026-12-21' } };
    expect(readVocalSettings({ progress }).progress).toEqual(progress);
    expect(readVocalSettings({ progress: 'alto' }).progress).toEqual({});
  });
});
