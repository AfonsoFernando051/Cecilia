import { describe, expect, it } from 'vitest';
import { analysisPlan } from './analysis-plan';
import { frequencyOfNote } from './pitch';
import type { TunerMode } from './target';
import type { TuningId } from './tunings';

const instrument = (tuning: TuningId): TunerMode => ({
  kind: 'instrument',
  tuning,
  lockedString: null,
});

describe('analysisPlan', () => {
  it.each<[string, TunerMode, number, number]>([
    ['guitar', instrument('guitar'), 48_000, 2048],
    ['guitar', instrument('guitar'), 44_100, 2048],
    ['4-string bass', instrument('bass-4'), 48_000, 4096],
    ['5-string bass', instrument('bass-5'), 48_000, 4096],
    ['5-string bass', instrument('bass-5'), 44_100, 4096],
    ['chromatic mode', { kind: 'chromatic' }, 48_000, 4096],
    ['chromatic mode', { kind: 'chromatic' }, 44_100, 4096],
    ['violin', instrument('violin'), 48_000, 1024],
    ['cavaquinho', instrument('cavaquinho'), 48_000, 1024],
    ['ukulele', instrument('ukulele'), 44_100, 1024],
  ])(
    'covers at least 2.5 periods of the lowest note of the %s with a power of two',
    (_name, mode, sampleRate, windowSize) => {
      expect(analysisPlan({ mode, referenceA4: 440 }, sampleRate).windowSize).toBe(windowSize);
    },
  );

  it.each([
    [48_000, 960],
    [44_100, 882],
  ])('analyses every 20 ms at %s Hz', (sampleRate, hop) => {
    expect(analysisPlan({ mode: instrument('guitar'), referenceA4: 440 }, sampleRate).hop).toBe(
      hop,
    );
  });

  it('never leaves samples out between two windows, even at 96 kHz', () => {
    const plan = analysisPlan({ mode: instrument('ukulele'), referenceA4: 440 }, 96_000);

    expect(plan).toMatchObject({ windowSize: 1024, hop: 1024 });
  });

  it('reads from half a semitone below B0 to half a semitone above C7 in the chromatic mode', () => {
    const plan = analysisPlan({ mode: { kind: 'chromatic' }, referenceA4: 440 }, 48_000);

    expect(plan.minFrequency).toBeCloseTo(frequencyOfNote(22.5, 440), 9);
    expect(plan.maxFrequency).toBeCloseTo(frequencyOfNote(96.5, 440), 9);
  });

  it('reads from six semitones below the lowest string to six above the highest', () => {
    const plan = analysisPlan({ mode: instrument('guitar'), referenceA4: 440 }, 48_000);

    expect(plan.minFrequency).toBeCloseTo(frequencyOfNote(40 - 6, 440), 9);
    expect(plan.maxFrequency).toBeCloseTo(frequencyOfNote(64 + 6, 440), 9);
  });

  it('moves the range with the reference A4', () => {
    const plan = analysisPlan({ mode: { kind: 'chromatic' }, referenceA4: 430 }, 48_000);

    expect(plan.minFrequency).toBeCloseTo(frequencyOfNote(22.5, 430), 9);
  });
});
