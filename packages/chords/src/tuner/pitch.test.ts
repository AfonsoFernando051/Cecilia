import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_A4,
  centsBetween,
  describePitch,
  frequencyOfNote,
  isReferenceA4,
  noteName,
  noteOfMidi,
} from './pitch';

const A4 = 69;

describe('frequencyOfNote', () => {
  it('gives A4 the reference pitch', () => {
    expect(frequencyOfNote(A4, 440)).toBe(440);
    expect(frequencyOfNote(A4, 442)).toBe(442);
  });

  it.each([
    ['B0', 23, 30.868],
    ['E1', 28, 41.203],
    ['E2', 40, 82.407],
    ['A2', 45, 110],
    ['E4', 64, 329.628],
    ['C7', 96, 2093.005],
  ])('places %s at %s with A4 = 440 Hz', (_name, midi, hertz) => {
    expect(frequencyOfNote(midi, 440)).toBeCloseTo(hertz, 3);
  });
});

describe('centsBetween', () => {
  it('measures an octave as 1200 cents and a semitone as 100', () => {
    expect(centsBetween(880, 440)).toBeCloseTo(1200, 9);
    expect(centsBetween(frequencyOfNote(70, 440), 440)).toBeCloseTo(100, 9);
  });

  it('is negative below the target', () => {
    expect(centsBetween(108, 110)).toBeCloseTo(-31.77, 2);
  });
});

describe('describePitch', () => {
  it('names the nearest note of an exact frequency with no deviation', () => {
    expect(describePitch(440, 440)).toEqual({ midi: A4, cents: 0 });
  });

  it.each([-49, -23, -7, 7, 23, 49])('keeps the nearest note %s cents away', (cents) => {
    for (const midi of [23, 40, 45, 64, 96]) {
      const frequency = frequencyOfNote(midi, 440) * 2 ** (cents / 1200);
      const pitch = describePitch(frequency, 440);

      expect(pitch.midi).toBe(midi);
      expect(pitch.cents).toBeCloseTo(cents, 9);
    }
  });

  it('measures against the chosen reference A4', () => {
    expect(describePitch(442, 442)).toEqual({ midi: A4, cents: 0 });
    expect(describePitch(440, 442).cents).toBeCloseTo(-7.85, 2);
  });
});

describe('noteOfMidi', () => {
  it.each([
    [23, 11, 0],
    [28, 4, 1],
    [40, 4, 2],
    [60, 0, 4],
    [69, 9, 4],
    [96, 0, 7],
  ])('splits MIDI %s into pitch class %s and octave %s', (midi, pitchClass, octave) => {
    expect(noteOfMidi(midi)).toEqual({ midi, pitchClass, octave });
  });
});

describe('noteName', () => {
  it.each([
    [23, 'B0'],
    [40, 'E2'],
    [61, 'C#4'],
    [70, 'A#4'],
    [96, 'C7'],
  ])('writes MIDI %s as %s, with sharps', (midi, name) => {
    expect(noteName(midi)).toBe(name);
  });
});

describe('reference A4', () => {
  it('starts at 440 Hz', () => {
    expect(DEFAULT_REFERENCE_A4).toBe(440);
  });

  it.each([430, 432.5, 440, 450])('accepts %s Hz', (hertz) => {
    expect(isReferenceA4(hertz)).toBe(true);
  });

  it.each([429.9, 450.1, Number.NaN, Number.POSITIVE_INFINITY, 0])('refuses %s Hz', (hertz) => {
    expect(isReferenceA4(hertz)).toBe(false);
  });
});
