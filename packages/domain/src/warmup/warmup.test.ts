import { describe, expect, it } from 'vitest';
import type { MinistryEvent } from '../events/types';
import {
  DEFAULT_VOCAL_SETTINGS,
  VOICE_CEILING,
  WARMUP_ROUTINES,
  exerciseNotes,
  isWarmupId,
  routineSeconds,
  readVocalSettings,
  repetitionAt,
  stepsOf,
  warmupSuggestion,
} from './warmup';

const event = (id: string, startsAt: string, status: MinistryEvent['status'] = 'scheduled') =>
  ({ id, startsAt, status }) as MinistryEvent;

const at = (iso: string) => new Date(iso);
const MASS = event('mass', '2026-12-19T22:30:00.000Z'); // 19:30 em Brasília

describe('warmupSuggestion', () => {
  const options = { enabled: true, dismissed: [] as string[] };

  it('suggests warming up from one hour before the event', () => {
    expect(warmupSuggestion([MASS], at('2026-12-19T21:30:00.000Z'), options)).toBe(MASS);
    expect(warmupSuggestion([MASS], at('2026-12-19T22:12:00.000Z'), options)).toBe(MASS);
  });

  it('does not suggest it earlier than one hour before', () => {
    expect(warmupSuggestion([MASS], at('2026-12-19T21:29:59.000Z'), options)).toBeNull();
  });

  it('stops suggesting it once the event starts', () => {
    expect(warmupSuggestion([MASS], at('2026-12-19T22:30:00.000Z'), options)).toBeNull();
    expect(warmupSuggestion([MASS], at('2026-12-19T23:00:00.000Z'), options)).toBeNull();
  });

  it('ignores cancelled events and the ones the person dismissed', () => {
    const cancelled = event('cancelled', MASS.startsAt, 'cancelled');
    const now = at('2026-12-19T22:00:00.000Z');
    expect(warmupSuggestion([cancelled], now, options)).toBeNull();
    expect(warmupSuggestion([MASS], now, { enabled: true, dismissed: ['mass'] })).toBeNull();
  });

  it('suggests nothing to who turned the suggestion off', () => {
    expect(
      warmupSuggestion([MASS], at('2026-12-19T22:00:00.000Z'), { enabled: false, dismissed: [] }),
    ).toBeNull();
  });

  it('picks the event that starts first when two are close', () => {
    const later = event('later', '2026-12-19T22:50:00.000Z');
    expect(warmupSuggestion([later, MASS], at('2026-12-19T22:00:00.000Z'), options)).toBe(MASS);
  });
});

describe('routines', () => {
  it('lasts about 8 minutes before the event, 3 when quick and 15 when full', () => {
    expect(routineSeconds('before-event')).toBe(480);
    expect(routineSeconds('quick')).toBe(180);
    expect(routineSeconds('full')).toBe(900);
  });

  it('starts every routine by breathing and relaxing, before using the voice', () => {
    for (const routine of Object.keys(WARMUP_ROUTINES) as Array<keyof typeof WARMUP_ROUTINES>) {
      expect(stepsOf(routine)[0]?.exercise).toBe('breathing');
    }
  });

  it('turns a single exercise into a routine of its own', () => {
    expect(stepsOf('siren')).toEqual([{ exercise: 'siren', seconds: 60 }]);
  });

  it('knows which addresses are routines or exercises', () => {
    expect(isWarmupId('quick')).toBe(true);
    expect(isWarmupId('scales')).toBe(true);
    expect(isWarmupId('toString')).toBe(false);
  });
});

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
  const VOICES = ['low', 'medium', 'high'] as const;
  const ROUTINES = ['before-event', 'quick', 'full'] as const;

  /** Todas as notas que uma rotina pede, repetição por repetição. */
  const notesOf = (routine: (typeof ROUTINES)[number], voice: (typeof VOICES)[number]) =>
    stepsOf(routine).flatMap(({ exercise, seconds }) =>
      Array.from({ length: seconds }, (_, elapsed) =>
        exerciseNotes(exercise, voice, repetitionAt(elapsed)),
      ).flat(),
    );

  it('is never passed, in any routine', () => {
    for (const voice of VOICES) {
      for (const routine of ROUTINES) {
        expect(Math.max(...notesOf(routine, voice))).toBeLessThanOrEqual(VOICE_CEILING[voice]);
      }
    }
  });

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

describe('repetitionAt', () => {
  it('counts the repetitions of a sung exercise by its elapsed time', () => {
    expect(repetitionAt(0)).toBe(0);
    expect(repetitionAt(14)).toBe(0);
    expect(repetitionAt(15)).toBe(1);
    expect(repetitionAt(239)).toBe(15);
  });
});

describe('readVocalSettings', () => {
  it('starts suggesting, with the medium voice and nothing dismissed', () => {
    expect(readVocalSettings(undefined)).toEqual(DEFAULT_VOCAL_SETTINGS);
    expect(DEFAULT_VOCAL_SETTINGS).toEqual({ suggest: true, voice: 'medium', dismissed: [] });
  });

  it('keeps the valid choices of a stored value and drops the rest', () => {
    expect(readVocalSettings({ suggest: false, voice: 'low', dismissed: ['a', 3] })).toEqual({
      suggest: false,
      voice: 'low',
      dismissed: ['a'],
    });
    expect(readVocalSettings({ suggest: 'yes', voice: 'bass' })).toEqual(DEFAULT_VOCAL_SETTINGS);
    expect(readVocalSettings('grave')).toEqual(DEFAULT_VOCAL_SETTINGS);
  });

  it('remembers only the most recent dismissed events', () => {
    const many = Array.from({ length: 40 }, (_, i) => `event-${i}`);
    const read = readVocalSettings({ dismissed: many });
    expect(read.dismissed).toHaveLength(30);
    expect(read.dismissed.at(-1)).toBe('event-39');
  });
});
