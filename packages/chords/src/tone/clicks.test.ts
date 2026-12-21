import { describe, expect, it } from 'vitest';
import { clickBar, clicksWav } from './clicks';

const RATE = 22_050;

/** Onde cada batida começa: a primeira amostra com som depois de um silêncio. */
function onsets(samples: Float32Array): number[] {
  const found: number[] = [];
  let silent = 1000;
  samples.forEach((sample, index) => {
    if (sample === 0) silent += 1;
    else {
      if (silent > 100) found.push(index);
      silent = 0;
    }
  });
  return found;
}

const peak = (samples: Float32Array) => samples.reduce((top, s) => Math.max(top, Math.abs(s)), 0);

describe('clickBar', () => {
  it.each([
    { bpm: 40, beats: 4 },
    { bpm: 97, beats: 3 },
    { bpm: 208, beats: 6 },
  ])('puts $beats beats at $bpm bpm, each less than a millisecond from its place', (pulse) => {
    const samples = clickBar(pulse, RATE);
    const beatSeconds = 60 / pulse.bpm;

    expect(Math.abs(samples.length / RATE - pulse.beats * beatSeconds)).toBeLessThan(0.0001);
    const found = onsets(samples);
    expect(found).toHaveLength(pulse.beats);
    found.forEach((onset, beat) => {
      expect(Math.abs(onset / RATE - beat * beatSeconds)).toBeLessThan(0.001);
    });
  });

  it('accents the first beat only, and never clips', () => {
    const samples = clickBar({ bpm: 60, beats: 3 }, RATE);
    const [first, second, third] = [0, 1, 2].map((beat) =>
      peak(samples.subarray(beat * RATE, (beat + 1) * RATE)),
    ) as [number, number, number];

    expect(first).toBeGreaterThan(second * 1.2);
    expect(third).toBeCloseTo(second, 2);
    expect(first).toBeLessThanOrEqual(1);
  });

  it('has no accent when the bar is a single beat', () => {
    const plain = clickBar({ bpm: 60, beats: 1 }, RATE);
    const second = clickBar({ bpm: 60, beats: 2 }, RATE).subarray(RATE);

    expect(peak(plain)).toBeCloseTo(peak(second), 3);
  });
});

describe('clicksWav', () => {
  it('repeats whole bars for at least the time asked, so the file can loop', () => {
    const pulse = { bpm: 90, beats: 4 };
    const bar = clickBar(pulse, RATE).length * 2;
    const wav = clicksWav(pulse, RATE, 10);
    const dataBytes = new DataView(wav.buffer).getUint32(40, true);

    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF');
    expect(dataBytes).toBe(wav.length - 44);
    expect(dataBytes % bar).toBe(0);
    expect(dataBytes / 2 / RATE).toBeGreaterThanOrEqual(10);
    expect(wav.slice(44, 44 + bar)).toEqual(wav.slice(44 + bar, 44 + 2 * bar));
  });
});
