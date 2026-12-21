import { describe, expect, it } from 'vitest';
import { TRAINING_EXERCISES, exerciseBeats, exerciseNotes, voiceCheckOf } from './exercises';

describe('exerciseNotes', () => {
  it('sings Do to Sol and back from the start note of the voice', () => {
    // Média começa em Sol 3 (MIDI 55).
    expect(exerciseNotes('scales', 'medium', 0)).toEqual([55, 57, 59, 60, 62, 60, 59, 57, 55]);
  });

  it('rises one semitone at each repetition', () => {
    expect(exerciseNotes('scales', 'low', 2)[0]).toBe(50);
    expect(exerciseNotes('lip-trill', 'high', 1)[0]).toBe(61);
  });

  it('has no notes for exercises without singing', () => {
    expect(exerciseNotes('breathing', 'medium', 0)).toEqual([]);
    expect(exerciseNotes('relaxation', 'medium', 0)).toEqual([]);
  });
});

describe('the ceiling of each voice', () => {
  it('is reached and then the exercise comes back down, semitone by semitone', () => {
    // Voz média: de Sol 3 (55) até a nota mais aguda chegar a Lá sustenido 4 (70).
    const starts = Array.from({ length: 18 }, (_, i) => exerciseNotes('scales', 'medium', i)[0]);

    expect(starts).toEqual([
      55, 56, 57, 58, 59, 60, 61, 62, 63, 62, 61, 60, 59, 58, 57, 56, 55, 56,
    ]);
  });

  it('gives the siren, which spans an octave, fewer keys to climb', () => {
    const starts = Array.from({ length: 8 }, (_, i) => exerciseNotes('siren', 'low', i)[0]);

    expect(starts).toEqual([48, 49, 50, 51, 50, 49, 48, 49]);
  });
});

describe('the exercises that go down', () => {
  it('start at the voice and go down half a tone at a time, to its floor and back', () => {
    // Voz média: a última nota sai de Sol 3 (55) e desce até Mi 3 (52).
    const lowest = Array.from({ length: 7 }, (_, i) =>
      exerciseNotes('release', 'medium', i).at(-1),
    );

    expect(lowest).toEqual([55, 54, 53, 52, 53, 54, 55]);
  });

  it('go lower with the range the person has earned, at half the pace of the high notes', () => {
    const lowest = (stretch: number) =>
      Math.min(
        ...Array.from({ length: 20 }, (_, i) =>
          exerciseNotes('low-descent', 'medium', i, stretch),
        ).flat(),
      );

    expect([lowest(0), lowest(1), lowest(2), lowest(4)]).toEqual([52, 52, 51, 50]);
  });
});

describe('the earned range', () => {
  it('raises the ceiling by the semitones of the stretch', () => {
    const highest = (stretch: number) =>
      Math.max(
        ...Array.from({ length: 30 }, (_, i) =>
          exerciseNotes('light-high', 'medium', i, stretch),
        ).flat(),
      );

    expect([highest(0), highest(1), highest(4)]).toEqual([70, 71, 74]);
  });
});

describe('voiceCheckOf', () => {
  it('says what can be measured in each exercise', () => {
    expect(voiceCheckOf('thirds')).toBe('notes');
    expect(voiceCheckOf('straight-tone')).toBe('steadiness');
    expect(voiceCheckOf('free-vibrato')).toBe('vibrato');
  });

  it('leaves out the ones without a clear pitch: air, lips, glides and tongue twisters', () => {
    for (const exercise of ['breathing', 'lip-trill', 'siren', 'articulation'] as const) {
      expect(voiceCheckOf(exercise)).toBeNull();
    }
  });

  it('covers every exercise that develops the voice', () => {
    expect(TRAINING_EXERCISES.filter((exercise) => voiceCheckOf(exercise) === null)).toEqual([]);
  });
});

describe('exerciseBeats', () => {
  it('lasts one beat per note, unless the exercise asks for something else', () => {
    expect(exerciseBeats('scales')).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(exerciseBeats('straight-tone')).toEqual([6]);
    expect(exerciseBeats('breathing')).toEqual([]);
  });

  it('gives a length to every note of the pattern', () => {
    for (const exercise of ['rising-wave', 'recitation', 'melisma', 'leaps'] as const) {
      expect(exerciseBeats(exercise)).toHaveLength(exerciseNotes(exercise, 'low', 0).length);
    }
  });

  it('makes the vibrato wave quicker and quicker until the last note', () => {
    const wave = exerciseBeats('rising-wave').slice(0, -1);
    expect(wave).toEqual([...wave].sort((a, b) => b - a));
    expect(wave.at(-1)).toBeLessThan(wave[0] ?? 0);
  });
});
