import { describe, expect, it } from 'vitest';
import { cents, midiFrequency, pluckedString, tone, whiteNoise, withNoise } from '../test/signals';
import type { TunerReading, TunerSettings } from './reading';
import type { TunerMode } from './target';
import { createTuner, type Tuner } from './tuner';
import { TUNING_IDS, TUNINGS, type TuningId } from './tunings';

const SAMPLE_RATES = [44_100, 48_000] as const;
/** Um violão de verdade tem harmônicos; o baixo no microfone do celular, fundamental fraca. */
const STRING_PARTIALS = [1, 0.6, 0.4, 0.2];
const BASS_ON_A_PHONE = [0.05, 0.6, 1, 0.7, 0.5, 0.3, 0.2];

const chromatic: TunerSettings = { mode: { kind: 'chromatic' }, referenceA4: 440 };
const instrument = (tuning: TuningId, lockedString: number | null = null): TunerSettings => ({
  mode: { kind: 'instrument', tuning, lockedString },
  referenceA4: 440,
});

/** Entrega o sinal em blocos, como o microfone, e devolve a leitura depois de cada um. */
function feed(
  tuner: Tuner,
  samples: Float32Array,
  sampleRate: number,
  blockSize = 1024,
): TunerReading[] {
  const readings: TunerReading[] = [];
  for (let start = 0; start < samples.length; start += blockSize) {
    readings.push(tuner.push({ samples: samples.subarray(start, start + blockSize), sampleRate }));
  }
  return readings;
}

function seconds(sampleRate: number, duration: number): number {
  return Math.round(sampleRate * duration);
}

function finalReading(settings: TunerSettings, samples: Float32Array, sampleRate: number) {
  return feed(createTuner(settings), samples, sampleRate).at(-1);
}

function partialsFor(tuning: TuningId): number[] {
  return tuning.startsWith('bass') ? BASS_ON_A_PHONE : STRING_PARTIALS;
}

describe('createTuner: open strings', () => {
  const cases = SAMPLE_RATES.flatMap((sampleRate) =>
    TUNING_IDS.flatMap((tuning) =>
      TUNINGS[tuning].strings.map((note, index) => ({ sampleRate, tuning, note, index })),
    ),
  );

  it.each(cases)(
    'reads string $index of the $tuning as in tune at $sampleRate Hz',
    ({ sampleRate, tuning, note, index }) => {
      const samples = tone({
        frequency: midiFrequency(note),
        sampleRate,
        length: seconds(sampleRate, 0.6),
        partials: partialsFor(tuning),
      });

      const reading = finalReading(instrument(tuning), samples, sampleRate);

      expect(reading).toMatchObject({ kind: 'note', note, string: index, inTune: true });
      expect(Math.abs(reading?.kind === 'note' ? reading.cents : 99)).toBeLessThanOrEqual(1);
    },
  );

  it.each(SAMPLE_RATES)('follows plucked guitar and bass strings at %s Hz', (sampleRate) => {
    for (const tuning of ['guitar', 'bass-5'] as const) {
      TUNINGS[tuning].strings.forEach((note, index) => {
        const pluck = pluckedString({
          frequency: midiFrequency(note),
          sampleRate,
          seconds: 0.8,
          seed: note,
        });

        const reading = finalReading(instrument(tuning), pluck.samples, sampleRate);

        const expected = cents(pluck.frequency, midiFrequency(note));
        expect(reading).toMatchObject({ kind: 'note', note, string: index });
        expect(reading?.kind === 'note' ? reading.cents : 99).toBeCloseTo(expected, 0);
      });
    }
  });

  it('tells the person to tighten an A string at 108 Hz', () => {
    const samples = tone({ frequency: 108, sampleRate: 48_000, length: 28_800 });

    const reading = finalReading(instrument('guitar'), samples, 48_000);

    expect(reading).toMatchObject({ kind: 'note', note: 45, string: 1, inTune: false });
    expect(reading?.kind === 'note' ? reading.cents : 0).toBeCloseTo(-31.77, 0);
  });

  it('keeps the string the person locked', () => {
    const samples = tone({ frequency: 110, sampleRate: 48_000, length: 28_800 });

    expect(finalReading(instrument('guitar', 0), samples, 48_000)).toMatchObject({
      note: 40,
      string: 0,
    });
  });

  it('reads the same whatever the size of the blocks', () => {
    const samples = tone({ frequency: 112, sampleRate: 48_000, length: 28_800 });
    const finals = [128, 1000, 4800].map((size) =>
      feed(createTuner(instrument('guitar')), samples, 48_000, size).at(-1),
    );

    expect(finals[1]).toEqual(finals[0]);
    expect(finals[2]).toEqual(finals[0]);
  });
});

describe('createTuner: chromatic mode', () => {
  it.each(SAMPLE_RATES)('reads B0 and C7, the ends of the range, at %s Hz', (sampleRate) => {
    for (const note of [23, 96]) {
      const samples = tone({
        frequency: midiFrequency(note),
        sampleRate,
        length: seconds(sampleRate, 0.6),
      });

      const reading = finalReading(chromatic, samples, sampleRate);

      expect(reading).toMatchObject({ kind: 'note', note, string: null, inTune: true });
    }
  });

  it('measures against the chosen reference A4', () => {
    const samples = tone({ frequency: 442, sampleRate: 48_000, length: 28_800 });

    const reading = finalReading({ ...chromatic, referenceA4: 442 }, samples, 48_000);

    expect(reading).toMatchObject({ note: 69, inTune: true });
    expect(reading?.kind === 'note' ? reading.cents : 99).toBeCloseTo(0, 1);
  });

  it.each([429, 451, Number.NaN])('refuses a reference A4 of %s Hz', (referenceA4) => {
    expect(() => createTuner({ ...chromatic, referenceA4 })).toThrow(RangeError);
  });
});

describe('createTuner: timing', () => {
  const modes: ReadonlyArray<[string, TunerMode]> = [
    ['chromatic', { kind: 'chromatic' }],
    ...TUNING_IDS.map((tuning): [string, TunerMode] => [
      tuning,
      { kind: 'instrument', tuning, lockedString: null },
    ]),
  ];

  it.each(modes)('shows the first reading within 250 ms in the %s mode', (_name, mode) => {
    for (const sampleRate of SAMPLE_RATES) {
      const lowest = mode.kind === 'chromatic' ? 23 : Math.min(...TUNINGS[mode.tuning].strings);
      const samples = tone({
        frequency: midiFrequency(lowest),
        sampleRate,
        length: seconds(sampleRate, 0.3),
      });
      const blockSize = 128;

      const readings = feed(
        createTuner({ mode, referenceA4: 440 }),
        samples,
        sampleRate,
        blockSize,
      );

      const first = readings.findIndex((reading) => reading.kind === 'note');
      expect(first).toBeGreaterThan(0);
      expect(((first + 1) * blockSize * 1000) / sampleRate).toBeLessThanOrEqual(250);
    }
  });

  it('marks the reading as without sound when the string stops and waits again after 1.5 s', () => {
    const sampleRate = 48_000;
    const tuner = createTuner(instrument('guitar'));
    feed(tuner, tone({ frequency: 110, sampleRate, length: 28_800 }), sampleRate);

    const stopped = feed(tuner, new Float32Array(seconds(sampleRate, 1.4)), sampleRate);
    const firstSilent = stopped.findIndex((r) => r.kind === 'note' && !r.sounding);
    expect(firstSilent).toBeGreaterThanOrEqual(0);
    expect(((firstSilent + 1) * 1024 * 1000) / sampleRate).toBeLessThanOrEqual(50);
    expect(stopped.at(-1)).toMatchObject({ kind: 'note', sounding: false });

    const later = feed(tuner, new Float32Array(seconds(sampleRate, 0.2)), sampleRate);
    expect(later.at(-1)).toEqual({ kind: 'waiting' });
  });

  it('starts over when the sample rate changes', () => {
    const tuner = createTuner(instrument('guitar'));
    feed(tuner, tone({ frequency: 110, sampleRate: 48_000, length: 28_800 }), 48_000);

    const changed = feed(
      tuner,
      tone({ frequency: 110, sampleRate: 44_100, length: 26_460 }),
      44_100,
    );

    expect(changed.at(0)).toEqual({ kind: 'waiting' });
    expect(changed.at(-1)).toMatchObject({ note: 45, inTune: true });
  });
});

describe('createTuner: noise and signals without a note', () => {
  it.each(SAMPLE_RATES)('stays within 3 cents with noise 20 dB below at %s Hz', (sampleRate) => {
    const notes: ReadonlyArray<[TunerSettings, number]> = [
      ...TUNINGS.guitar.strings.map((note): [TunerSettings, number] => [
        instrument('guitar'),
        note,
      ]),
      ...TUNINGS['bass-5'].strings.map((note): [TunerSettings, number] => [
        instrument('bass-5'),
        note,
      ]),
      [chromatic, 60],
      [chromatic, 84],
      [chromatic, 96],
    ];
    for (const [settings, note] of notes) {
      const clean = tone({
        frequency: midiFrequency(note),
        sampleRate,
        length: seconds(sampleRate, 0.8),
      });

      const reading = finalReading(
        settings,
        withNoise(clean, { snrDb: 20, seed: note }),
        sampleRate,
      );

      expect(reading).toMatchObject({ kind: 'note', note });
      expect(Math.abs(reading?.kind === 'note' ? reading.cents : 99)).toBeLessThanOrEqual(3);
    }
  });

  const nothing: ReadonlyArray<[string, (length: number) => Float32Array]> = [
    ['silence', (length) => new Float32Array(length)],
    ['white noise', (length) => whiteNoise({ length, rms: 0.1, seed: 7 })],
    ['loud white noise', (length) => whiteNoise({ length, rms: 0.5, seed: 8 })],
    ['a constant offset', (length) => new Float32Array(length).fill(0.4)],
    ['a signal stuck at full scale', (length) => new Float32Array(length).fill(1)],
    [
      'noise clipped to full scale',
      (length) => whiteNoise({ length, rms: 1, seed: 9 }).map((value) => (value < 0 ? -1 : 1)),
    ],
  ];

  it.each(nothing)('never shows a reading for %s', (_name, signal) => {
    for (const sampleRate of SAMPLE_RATES) {
      for (const settings of [chromatic, instrument('guitar'), instrument('bass-5')]) {
        const readings = feed(createTuner(settings), signal(seconds(sampleRate, 2)), sampleRate);

        expect(readings.every((reading) => reading.kind === 'waiting')).toBe(true);
      }
    }
  });

  it('ignores a note below -50 dBFS and reads it above', () => {
    const at = (dbfs: number) =>
      tone({
        frequency: 110,
        sampleRate: 48_000,
        length: 28_800,
        peak: Math.SQRT2 * 10 ** (dbfs / 20),
      });

    expect(finalReading(instrument('guitar'), at(-53), 48_000)).toEqual({ kind: 'waiting' });
    expect(finalReading(instrument('guitar'), at(-47), 48_000)).toMatchObject({ note: 45 });
  });

  it('measures the level of the sound, not of a constant offset of the microphone', () => {
    const quiet = tone({ frequency: 110, sampleRate: 48_000, length: 28_800, peak: 0.002 });

    const reading = finalReading(
      instrument('guitar'),
      quiet.map((v) => v + 0.1),
      48_000,
    );

    expect(reading).toEqual({ kind: 'waiting' });
  });

  it('shows nothing for a note outside the instrument range', () => {
    const samples = tone({ frequency: midiFrequency(96), sampleRate: 48_000, length: 28_800 });

    expect(finalReading(instrument('guitar'), samples, 48_000)).toEqual({ kind: 'waiting' });
  });
});
