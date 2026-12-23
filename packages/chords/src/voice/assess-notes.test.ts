import { describe, expect, it } from 'vitest';
import { assessNotes, type TargetNote } from './assess-notes';
import { syntheticVoice, vibratoAt } from '../test/synthetic-voice';
import { createVoiceReader, type VoiceReading } from './voice-reader';

const NOTE = 0.6;
const targetsOf = (notes: readonly number[], seconds = NOTE): TargetNote[] =>
  notes.map((midi, index) => ({ midi, start: index * seconds, end: (index + 1) * seconds }));

/** Alguém que canta as notas com o desvio de cada uma, em cents, e atrasa a entrada. */
function sung(
  notes: readonly (number | null)[],
  { delay = 0, seconds = NOTE, signalToNoise = 15 } = {},
): VoiceReading[] {
  const reader = createVoiceReader();
  return syntheticVoice({
    pitchAt: (second) => {
      const midi = notes[Math.floor((second - delay) / seconds)];
      return second < delay || midi === undefined || midi === null
        ? null
        : vibratoAt(midi, 25)(second);
    },
    seconds: notes.length * seconds + delay + 0.2,
    signalToNoise,
  }).flatMap((block) => reader.push(block));
}

const centsOf = (readings: readonly VoiceReading[], targets: readonly TargetNote[]) =>
  assessNotes(readings, targets).map(({ cents }) => cents);

describe('assessNotes', () => {
  const SCALE = [60, 62, 64, 62, 60];

  it('measures how far each note was from its target, within 10 cents', () => {
    const off = [0, 40, -30, 0, 15];
    const readings = sung(SCALE.map((midi, index) => midi + (off[index] ?? 0) / 100));

    centsOf(readings, targetsOf(SCALE)).forEach((cents, index) => {
      expect(Math.abs((cents ?? 999) - (off[index] ?? 0))).toBeLessThan(10);
    });
  });

  it('forgives a late start: reaction time and the delay of the device', () => {
    for (const delay of [0.15, 0.3]) {
      const cents = centsOf(sung(SCALE, { delay }), targetsOf(SCALE));
      expect(cents.every((value) => value !== null && Math.abs(value) < 15)).toBe(true);
    }
  });

  it('says it did not hear a note, instead of calling it wrong', () => {
    const [first, second, third] = assessNotes(sung([60, null, 64]), targetsOf([60, 62, 64]));

    expect(first?.cents).not.toBeNull();
    expect(second).toEqual({ midi: 62, cents: null, octaves: 0 });
    expect(third?.cents).not.toBeNull();
    expect(centsOf([], targetsOf([60]))).toEqual([null]);
  });

  it('accepts the note in another octave, and says which', () => {
    const [low] = assessNotes(sung([48]), targetsOf([60]));

    expect(Math.abs(low?.cents ?? 999)).toBeLessThan(10);
    expect(low?.octaves).toBe(-1);
  });

  it('measures the quick notes of a melisma, even when they start late', () => {
    const melody = [67, 65, 64, 65, 64, 62, 64, 62, 60];
    for (const delay of [0, 0.12, 0.27]) {
      const cents = centsOf(sung(melody, { seconds: 0.3, delay }), targetsOf(melody, 0.3));
      expect(cents).toHaveLength(9);
      expect(cents.every((value) => value !== null && Math.abs(value) < 30)).toBe(true);
    }
  });

  it.each([
    ['a melisma', [67, 65, 64, 65, 64, 62, 64, 62, 60], 0.3],
    ['a scale', [60, 62, 64, 65, 67, 65, 64, 62, 60], 0.6],
    ['a descent', [67, 65, 64, 62, 60], 0.45],
    ['a slow wave', [60, 61, 60, 61, 60, 61, 60, 61, 60], 0.6],
  ] as const)('does not take %s sung out of tune for a late one', (_, melody, seconds) => {
    for (const off of [80, -80]) {
      for (const delay of [0.05, 0.15, 0.25]) {
        const readings = sung(
          melody.map((midi) => midi + off / 100),
          { seconds, delay },
        );
        for (const cents of centsOf(readings, targetsOf(melody, seconds))) {
          expect(Math.abs((cents ?? 999) - off)).toBeLessThan(30);
        }
      }
    }
  });

  it('leaves out the notes too short to be judged', () => {
    expect(assessNotes(sung([60, 62], { seconds: 0.2 }), targetsOf([60, 62], 0.2))).toEqual([]);
  });
});
