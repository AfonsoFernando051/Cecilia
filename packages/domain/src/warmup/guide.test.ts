import { describe, expect, it } from 'vitest';
import { guideOf, guideSeconds, repetitionAt } from './guide';
import { VOCAL_TEMPOS, VOICE_CEILING, exerciseNotes } from './exercises';
import { stepsOf } from './warmup';

const VOICES = ['low', 'medium', 'high'] as const;
const ROUTINES = ['before-event', 'quick', 'full'] as const;
const SCALES = { exercise: 'scales', voice: 'medium', tempo: 'normal' } as const;

describe('guideOf', () => {
  it('gives the chord of the key and the pattern to listen, then again to sing', () => {
    const guide = guideOf(SCALES, 0);
    const pattern = exerciseNotes('scales', 'medium', 0).map((midi) => [midi]);
    const notesOf = (part: string) =>
      guide.filter((tone) => tone.part === part).map((tone) => tone.notes);

    expect(notesOf('listen')).toEqual([[55, 59, 62], ...pattern]);
    expect(notesOf('ready')).toEqual([[55, 59, 62]]);
    expect(notesOf('sing')).toEqual(pattern);
    expect(guide.at(-1)).toMatchObject({ part: 'rest', notes: [] });
  });

  it('moves the chord along with the key', () => {
    expect(guideOf(SCALES, 1)[0]?.notes).toEqual([56, 60, 63]);
  });

  it('leaves at least one second to breathe before the next key', () => {
    for (const tempo of VOCAL_TEMPOS) {
      expect(guideOf({ ...SCALES, tempo }, 0).at(-1)?.seconds).toBeGreaterThanOrEqual(1);
    }
  });

  it('has nothing for exercises without singing', () => {
    expect(guideOf({ ...SCALES, exercise: 'breathing' }, 0)).toEqual([]);
    expect(guideSeconds({ ...SCALES, exercise: 'breathing' })).toBe(0);
  });
});

describe('an exercise sung without help', () => {
  const ECHO = { exercise: 'echo', voice: 'medium', tempo: 'normal' } as const;

  it('stays silent while the person sings and plays the pattern afterwards, to check', () => {
    const guide = guideOf(ECHO, 0);
    const pattern = exerciseNotes('echo', 'medium', 0);
    const sing = guide.filter((tone) => tone.part === 'sing');
    const check = guide.filter((tone) => tone.part === 'check');

    expect(sing.every((tone) => tone.notes.length === 0)).toBe(true);
    expect(sing.map((tone) => tone.target)).toEqual(pattern);
    expect(check.map((tone) => tone.notes)).toEqual(pattern.map((midi) => [midi]));
  });

  it('lasts as long as its sounds and silences', () => {
    const seconds = guideOf(ECHO, 0).reduce((sum, tone) => sum + tone.seconds, 0);
    expect(guideSeconds(ECHO)).toBeCloseTo(seconds, 6);
  });
});

describe('an exercise the app listens to', () => {
  const LISTENED = { ...SCALES, listening: true } as const;

  it('stays silent while the person sings, so the microphone hears only the voice', () => {
    const sing = guideOf(LISTENED, 0).filter((tone) => tone.part === 'sing');

    expect(sing.map((tone) => tone.target)).toEqual(exerciseNotes('scales', 'medium', 0));
    expect(sing.every((tone) => tone.notes.length === 0)).toBe(true);
  });

  it('does not play the pattern again: the result comes in its place', () => {
    const echo = { ...LISTENED, exercise: 'echo' } as const;

    expect(guideOf(echo, 0).some((tone) => tone.part === 'check')).toBe(false);
    expect(guideSeconds(echo)).toBeLessThan(guideSeconds({ ...echo, listening: false }));
    expect(guideSeconds(LISTENED)).toBe(guideSeconds(SCALES));
  });
});

describe('the length of the notes', () => {
  it('follows the beats of the exercise and the tempo', () => {
    const [sung] = guideOf({ ...SCALES, exercise: 'straight-tone', tempo: 'slow' }, 0).filter(
      (tone) => tone.part === 'sing',
    );
    expect(sung?.seconds).toBeCloseTo(4.8, 6);
  });
});

describe('guideSeconds', () => {
  it('lasts whole seconds, as long as the sounds of the guide', () => {
    for (const tempo of VOCAL_TEMPOS) {
      const seconds = guideOf({ ...SCALES, tempo }, 0).reduce((sum, tone) => sum + tone.seconds, 0);

      expect(guideSeconds({ ...SCALES, tempo })).toBeCloseTo(seconds, 6);
      expect(Number.isInteger(guideSeconds({ ...SCALES, tempo }))).toBe(true);
    }
  });

  it('is longer when slow and shorter when fast', () => {
    const [slow, normal, fast] = (['slow', 'normal', 'fast'] as const).map((tempo) =>
      guideSeconds({ ...SCALES, tempo }),
    );

    expect([slow, normal, fast]).toEqual([18, 15, 12]);
  });
});

describe('repetitionAt', () => {
  it('counts the repetitions of a sung exercise by its elapsed time', () => {
    expect(repetitionAt(0, SCALES)).toBe(0);
    expect(repetitionAt(14, SCALES)).toBe(0);
    expect(repetitionAt(15, SCALES)).toBe(1);
  });

  it('stays at the first one when the exercise has no notes', () => {
    expect(repetitionAt(59, { ...SCALES, exercise: 'breathing' })).toBe(0);
  });
});

describe('the ceiling of each voice', () => {
  it('is never passed, in any routine and tempo', () => {
    for (const voice of VOICES) {
      for (const tempo of VOCAL_TEMPOS) {
        const sung = ROUTINES.flatMap(stepsOf).flatMap(({ exercise, seconds }) =>
          Array.from({ length: seconds }, (_, elapsed) =>
            exerciseNotes(exercise, voice, repetitionAt(elapsed, { exercise, voice, tempo })),
          ).flat(),
        );

        expect(Math.max(...sung)).toBeLessThanOrEqual(VOICE_CEILING[voice]);
      }
    }
  });
});
