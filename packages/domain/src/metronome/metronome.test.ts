import { describe, expect, it } from 'vitest';
import { beatAt, clampTempo, tempoFromTaps } from './metronome';

describe('clampTempo', () => {
  it('keeps the tempo a whole number from 40 to 208', () => {
    expect([10, 39, 80.4, 209, 500].map(clampTempo)).toEqual([40, 40, 80, 208, 208]);
  });
});

describe('beatAt', () => {
  it('counts the beats of the bar and starts over', () => {
    const at = (seconds: number) => beatAt(seconds, { bpm: 120, beats: 3 });
    expect([0, 0.49, 0.5, 1, 1.49, 1.5, 600].map(at)).toEqual([0, 0, 1, 2, 2, 0, 0]);
  });

  it('is at the first beat while the sound has not begun', () => {
    expect(beatAt(-0.05, { bpm: 60, beats: 4 })).toBe(0);
  });
});

describe('tempoFromTaps', () => {
  const taps = (...intervals: number[]) =>
    intervals.reduce<number[]>((all, gap) => [...all, (all.at(-1) ?? 0) + gap], [1000]);

  it('needs two taps', () => {
    expect(tempoFromTaps([])).toBeNull();
    expect(tempoFromTaps([1000])).toBeNull();
    expect(tempoFromTaps(taps(500))).toBe(120);
  });

  it('averages the last taps, so an uneven hand does not matter much', () => {
    expect(tempoFromTaps(taps(580, 620, 590, 610))).toBe(100);
  });

  it('follows a change of tempo after a few taps', () => {
    expect(tempoFromTaps(taps(1000, 1000, 1000, 500, 500, 500, 500))).toBe(120);
  });

  it('starts over after a pause longer than the slowest beat', () => {
    expect(tempoFromTaps(taps(500, 500, 5000))).toBeNull();
    expect(tempoFromTaps(taps(500, 5000, 750))).toBe(80);
  });

  it('stays inside the limits of the metronome', () => {
    expect(tempoFromTaps(taps(100, 100))).toBe(208);
    expect(tempoFromTaps(taps(1900))).toBe(40);
  });
});
