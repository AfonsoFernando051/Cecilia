import { describe, expect, it } from 'vitest';
import { TRAINING_EXERCISES, WARMUP_EXERCISES, exerciseNotes, limitsOf } from './exercises';
import { SPAN_NOTES, checkSpan, readSpan } from './span';

describe('checkSpan', () => {
  it('accepts an octave or more', () => {
    expect(checkSpan({ lowest: 45, highest: 57 })).toBe('ok');
    expect(checkSpan({ lowest: 45, highest: 69 })).toBe('ok');
  });

  it('explains why another one does not work', () => {
    expect(checkSpan({ lowest: 60, highest: 50 })).toBe('inverted');
    expect(checkSpan({ lowest: 50, highest: 61 })).toBe('narrow');
  });

  it('offers the notes from C2 to E6', () => {
    expect([SPAN_NOTES[0], SPAN_NOTES.at(-1)]).toEqual([36, 88]);
  });
});

describe('readSpan', () => {
  it('keeps a usable span and drops anything else', () => {
    expect(readSpan({ lowest: 45, highest: 64 })).toEqual({ lowest: 45, highest: 64 });
    for (const stored of [null, 'grave', { lowest: 45 }, { lowest: 45.5, highest: 64 }]) {
      expect(readSpan(stored)).toBeNull();
    }
    expect(readSpan({ lowest: 10, highest: 64 })).toBeNull();
    expect(readSpan({ lowest: 60, highest: 64 })).toBeNull();
  });
});

describe('the exercises within the span of the person', () => {
  const EXERCISES = [...WARMUP_EXERCISES, ...TRAINING_EXERCISES];

  it.each([
    [41, 53],
    [43, 62],
    [55, 72],
    [57, 81],
  ])('never leave it, from MIDI %d to %d', (lowest, highest) => {
    for (const exercise of EXERCISES) {
      for (let repetition = 0; repetition < 60; repetition += 1) {
        const notes = exerciseNotes(exercise, { lowest, highest }, repetition);
        expect(Math.min(...notes, highest)).toBeGreaterThanOrEqual(lowest);
        expect(Math.max(...notes, lowest)).toBeLessThanOrEqual(highest);
      }
    }
  });

  it('reach both ends of it', () => {
    const span = { lowest: 43, highest: 64 };
    const all = EXERCISES.flatMap((exercise) =>
      Array.from({ length: 60 }, (_, i) => exerciseNotes(exercise, span, i)).flat(),
    );
    expect([Math.min(...all), Math.max(...all)]).toEqual([43, 64]);
  });

  it('go past it only by the range earned in the track', () => {
    const highest = Math.max(
      ...Array.from({ length: 60 }, (_, i) =>
        exerciseNotes('light-high', { lowest: 45, highest: 64 }, i, 2),
      ).flat(),
    );
    expect(highest).toBe(66);
  });

  it('start where a voice of the same limits would', () => {
    expect(limitsOf('medium')).toEqual({ start: 55, floor: 52, ceiling: 70 });
    expect(limitsOf({ lowest: 52, highest: 70 })).toEqual(limitsOf('medium'));
  });
});
