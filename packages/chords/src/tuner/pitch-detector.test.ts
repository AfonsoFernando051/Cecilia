import { describe, expect, it } from 'vitest';
import { cents, midiFrequency, pluckedString, tone, whiteNoise, withNoise } from '../test/signals';
import { createPitchDetector, type DetectorSettings } from './pitch-detector';

const SAMPLE_RATES = [44_100, 48_000] as const;
const B0 = 23;
const C7 = 96;
/** Ninguém confia numa estimativa abaixo desta claridade (portão do ADR-033). */
const CONFIDENT = 0.9;

/** De B0 a C7, com meio semitom de folga, como o modo cromático. */
function chromatic(sampleRate: number): DetectorSettings {
  return {
    sampleRate,
    windowSize: 4096,
    minFrequency: midiFrequency(B0 - 0.5),
    maxFrequency: midiFrequency(C7 + 0.5),
  };
}

/** De seis semitons abaixo da corda mais grave a seis acima da mais aguda. */
function instrument(sampleRate: number, strings: readonly number[], windowSize: number) {
  return {
    sampleRate,
    windowSize,
    minFrequency: midiFrequency(Math.min(...strings) - 6),
    maxFrequency: midiFrequency(Math.max(...strings) + 6),
  };
}

const GUITAR = [40, 45, 50, 55, 59, 64];
const BASS_5 = [23, 28, 33, 38, 43];
const NOTES_B0_TO_C7 = Array.from({ length: C7 - B0 + 1 }, (_value, index) => B0 + index);

function detect(settings: DetectorSettings, window: Float32Array) {
  return createPitchDetector(settings)(window);
}

describe('createPitchDetector: pure tones', () => {
  it.each(SAMPLE_RATES)('reads every note from B0 to C7 within 1 cent at %s Hz', (sampleRate) => {
    const settings = chromatic(sampleRate);
    const analyse = createPitchDetector(settings);

    for (const midi of NOTES_B0_TO_C7) {
      for (const phase of [0, 1.9]) {
        const frequency = midiFrequency(midi);
        const window = tone({ frequency, sampleRate, length: settings.windowSize, phase });

        const estimate = analyse(window);

        expect(Math.abs(cents(estimate?.frequency ?? 0, frequency))).toBeLessThanOrEqual(1);
        expect(estimate?.clarity).toBeGreaterThan(0.99);
      }
    }
  });

  it.each(SAMPLE_RATES)('reads notes 7, 23 and 49 cents out of tune at %s Hz', (sampleRate) => {
    const settings = instrument(sampleRate, GUITAR, 2048);

    for (const midi of GUITAR) {
      for (const offset of [-49, -23, -7, 7, 23, 49]) {
        const frequency = midiFrequency(midi) * 2 ** (offset / 1200);
        const window = tone({ frequency, sampleRate, length: settings.windowSize });

        const estimate = detect(settings, window);

        expect(Math.abs(cents(estimate?.frequency ?? 0, frequency))).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('createPitchDetector: octave errors', () => {
  const shapes: ReadonlyArray<[string, readonly number[]]> = [
    ['second harmonic twice as loud as the fundamental', [1, 2, 1, 0.5]],
    ['fundamental 10 dB below the second harmonic', [0.3, 1, 0.1]],
    ['weak fundamental, as a phone hears a bass string', [0.05, 0.6, 1, 0.7, 0.5, 0.3, 0.2]],
    ['no fundamental at all', [0, 1, 0.8, 0.6, 0.4]],
    ['no fundamental and equal harmonics', [0, 1, 1, 1, 1, 1]],
    ['odd harmonics only', [1, 0, 0.5, 0, 0.3]],
  ];

  it.each(shapes)('reads the 5-string bass with %s, without octave error', (_name, partials) => {
    for (const sampleRate of SAMPLE_RATES) {
      const settings = instrument(sampleRate, BASS_5, 4096);
      for (const midi of BASS_5) {
        const frequency = midiFrequency(midi);
        const window = tone({ frequency, sampleRate, length: settings.windowSize, partials });

        const estimate = detect(settings, window);

        expect(Math.abs(cents(estimate?.frequency ?? 0, frequency))).toBeLessThanOrEqual(1);
      }
    }
  });

  it.each(shapes)('reads the guitar with %s, without octave error', (_name, partials) => {
    for (const sampleRate of SAMPLE_RATES) {
      const settings = instrument(sampleRate, GUITAR, 2048);
      for (const midi of GUITAR) {
        const frequency = midiFrequency(midi);
        const window = tone({ frequency, sampleRate, length: settings.windowSize, partials });

        const estimate = detect(settings, window);

        expect(Math.abs(cents(estimate?.frequency ?? 0, frequency))).toBeLessThanOrEqual(1);
      }
    }
  });

  it.each(shapes)('reads %s from B0 to C7, without octave error', (_name, partials) => {
    for (const sampleRate of SAMPLE_RATES) {
      const settings = chromatic(sampleRate);
      const analyse = createPitchDetector(settings);
      const audible = NOTES_B0_TO_C7.filter(
        (midi) => midiFrequency(midi) * partials.length < sampleRate / 2,
      );
      for (const midi of audible) {
        const frequency = midiFrequency(midi);
        const window = tone({ frequency, sampleRate, length: settings.windowSize, partials });

        const estimate = analyse(window);

        expect(Math.abs(cents(estimate?.frequency ?? 0, frequency))).toBeLessThanOrEqual(1);
      }
    }
  });

  it.each(SAMPLE_RATES)('follows a plucked string as it decays at %s Hz', (sampleRate) => {
    for (const [strings, windowSize] of [
      [GUITAR, 2048],
      [BASS_5, 4096],
    ] as const) {
      const settings = instrument(sampleRate, strings, windowSize);
      const analyse = createPitchDetector(settings);
      for (const midi of strings) {
        const pluck = pluckedString({
          frequency: midiFrequency(midi),
          sampleRate,
          seconds: 1.5,
          seed: midi,
        });
        // Depois do ataque, uma janela a cada ~20 ms até o fim do som.
        for (
          let start = 0.06 * sampleRate;
          start + windowSize <= pluck.samples.length;
          start += 1024
        ) {
          const window = pluck.samples.subarray(start, start + windowSize);

          const estimate = analyse(window);

          expect(Math.abs(cents(estimate?.frequency ?? 0, pluck.frequency))).toBeLessThanOrEqual(1);
          expect(estimate?.clarity).toBeGreaterThan(CONFIDENT);
        }
      }
    }
  });
});

/** Centenas de análises por teste: com a máquina carregada passam dos 5 s do padrão. */
const HEAVY_TEST_MS = 30_000;

describe('createPitchDetector: noise', () => {
  it.each(SAMPLE_RATES)(
    'stays within 3 cents with white noise 20 dB below the note at %s Hz',
    (sampleRate) => {
      const settings = chromatic(sampleRate);
      const analyse = createPitchDetector(settings);

      for (const midi of NOTES_B0_TO_C7) {
        for (const seed of [1, 2, 3]) {
          const frequency = midiFrequency(midi);
          const clean = tone({ frequency, sampleRate, length: settings.windowSize, phase: seed });
          const window = withNoise(clean, { snrDb: 20, seed: seed * 1000 + midi });

          const estimate = analyse(window);

          expect(Math.abs(cents(estimate?.frequency ?? 0, frequency))).toBeLessThanOrEqual(3);
          expect(estimate?.clarity).toBeGreaterThan(CONFIDENT);
        }
      }
    },
    HEAVY_TEST_MS,
  );

  it.each([1024, 2048, 4096])(
    'finds no confident note in pure white noise (%s samples)',
    (windowSize) => {
      for (const sampleRate of SAMPLE_RATES) {
        const settings = { ...chromatic(sampleRate), windowSize };
        const analyse = createPitchDetector(settings);
        for (let seed = 1; seed <= 50; seed += 1) {
          const window = whiteNoise({ length: windowSize, rms: 0.1, seed });

          const estimate = analyse(window);

          expect(estimate === null || estimate.clarity < CONFIDENT).toBe(true);
        }
      }
    },
    HEAVY_TEST_MS,
  );
});

describe('createPitchDetector: signals without a note', () => {
  const settings = chromatic(48_000);
  const size = settings.windowSize;

  it('finds nothing in silence', () => {
    expect(detect(settings, new Float32Array(size))).toBeNull();
  });

  it('finds nothing in a constant offset, even at full scale', () => {
    expect(detect(settings, new Float32Array(size).fill(0.3))).toBeNull();
    expect(detect(settings, new Float32Array(size).fill(1))).toBeNull();
  });

  it('finds no confident note in noise clipped to full scale', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const window = whiteNoise({ length: size, rms: 1, seed }).map((value) =>
        value < 0 ? -1 : 1,
      );

      const estimate = detect(settings, window);

      expect(estimate === null || estimate.clarity < CONFIDENT).toBe(true);
    }
  });

  it('ignores a constant offset larger than the note itself', () => {
    const quiet = tone({ frequency: 110, sampleRate: 48_000, length: size, peak: 0.2 });
    const window = quiet.map((value) => value + 0.5);

    expect(cents(detect(settings, window)?.frequency ?? 0, 110)).toBeCloseTo(0, 0);
  });

  it('still reads a note clipped at the top and bottom', () => {
    const loud = tone({ frequency: 110, sampleRate: 48_000, length: size, peak: 2 });
    const window = loud.map((value) => Math.max(-1, Math.min(1, value)));

    expect(cents(detect(settings, window)?.frequency ?? 0, 110)).toBeCloseTo(0, 0);
  });
});

describe('createPitchDetector: range', () => {
  it('finds nothing above the range instead of the octave below', () => {
    const settings = instrument(48_000, GUITAR, 2048);
    const tooHigh = midiFrequency(Math.max(...GUITAR) + 12);

    expect(
      detect(settings, tone({ frequency: tooHigh, sampleRate: 48_000, length: 2048 })),
    ).toBeNull();
  });

  it('finds nothing below the range instead of a harmonic', () => {
    const settings = instrument(48_000, GUITAR, 2048);
    const tooLow = midiFrequency(Math.min(...GUITAR) - 9);
    const window = tone({
      frequency: tooLow,
      sampleRate: 48_000,
      length: 2048,
      partials: [1, 0.5],
    });

    expect(detect(settings, window)).toBeNull();
  });

  it('finds nothing when not even one period fits in the window, whatever the range', () => {
    // Período de 3.200 amostras; o atraso mais longo da janela de 4.096 é 2.048.
    const settings = { sampleRate: 48_000, windowSize: 4096, minFrequency: 1, maxFrequency: 5000 };

    expect(detect(settings, tone({ frequency: 15, sampleRate: 48_000, length: 4096 }))).toBeNull();
  });
});

describe('createPitchDetector: settings', () => {
  it('refuses a window that is not a power of two', () => {
    expect(() => createPitchDetector({ ...chromatic(48_000), windowSize: 3000 })).toThrow(
      RangeError,
    );
  });

  it('refuses a window of another size', () => {
    expect(() => createPitchDetector(chromatic(48_000))(new Float32Array(1024))).toThrow(
      RangeError,
    );
  });
});
