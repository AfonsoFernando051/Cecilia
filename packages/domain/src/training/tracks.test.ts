import { describe, expect, it } from 'vitest';
import { VOCAL_TEMPOS, VOICE_CEILING, VOICE_FLOOR, exerciseNotes } from '../warmup/exercises';
import { guideSeconds } from '../warmup/guide';
import { VOCAL_TRACKS, isVocalTrack, levelOf, levelsOf, trackSeconds } from './tracks';

const VOICES = ['low', 'medium', 'high'] as const;
const everyLevel = VOCAL_TRACKS.flatMap((track) =>
  levelsOf(track).map((level, index) => ({ track, index, ...level })),
);

describe('the training tracks', () => {
  it('cover range, tuning, sustained notes, vibrato, registers and psalm', () => {
    expect(VOCAL_TRACKS).toEqual(['range', 'tuning', 'steady', 'vibrato', 'registers', 'psalm']);
  });

  it('take from 4 to 7 minutes at every level', () => {
    for (const { track, index } of everyLevel) {
      expect(trackSeconds(track, index)).toBeGreaterThanOrEqual(240);
      expect(trackSeconds(track, index)).toBeLessThanOrEqual(420);
    }
  });

  it('start with air or a lip trill, before asking more of the voice', () => {
    for (const { steps } of everyLevel) {
      expect(['breathing', 'lip-trill']).toContain(steps[0]?.exercise);
    }
  });

  it('fit at least three keys of each sung exercise at every tempo', () => {
    for (const { steps } of everyLevel) {
      for (const { exercise, seconds } of steps) {
        for (const tempo of VOCAL_TEMPOS) {
          expect(3 * guideSeconds({ exercise, voice: 'medium', tempo })).toBeLessThanOrEqual(
            seconds,
          );
        }
      }
    }
  });

  it('widen the range by half a tone per level, only in the range track', () => {
    expect(levelsOf('range').map((level) => level.stretch)).toEqual([0, 1, 2, 3, 4]);
    for (const track of VOCAL_TRACKS.filter((other) => other !== 'range')) {
      expect(levelsOf(track).map((level) => level.stretch)).toEqual([0, 0, 0]);
    }
  });

  it('never leave the ceiling and the floor of the level, in any voice', () => {
    for (const { steps, stretch } of everyLevel) {
      for (const { exercise } of steps) {
        for (const voice of VOICES) {
          const notes = Array.from({ length: 60 }, (_, repetition) =>
            exerciseNotes(exercise, voice, repetition, stretch),
          ).flat();
          expect(Math.max(...notes, 0)).toBeLessThanOrEqual(VOICE_CEILING[voice] + stretch);
          expect(Math.min(...notes, 127)).toBeGreaterThanOrEqual(
            VOICE_FLOOR[voice] - Math.floor(stretch / 2),
          );
        }
      }
    }
  });

  it('ask for more precision at each level, except in the range', () => {
    expect(levelsOf('tuning').map((level) => level.tolerance)).toEqual([50, 30, 20]);
    expect(new Set(levelsOf('range').map((level) => level.tolerance))).toEqual(new Set([50]));
  });

  it('know their own names and fall back to the closest level', () => {
    expect(isVocalTrack('range')).toBe(true);
    expect(isVocalTrack('scales')).toBe(false);
    expect(levelOf('tuning', 99)).toBe(levelsOf('tuning')[2]);
    expect(levelOf('tuning', -1)).toBe(levelsOf('tuning')[0]);
  });
});
