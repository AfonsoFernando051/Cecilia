import { describe, expect, it } from 'vitest';
import type { MinistryEvent } from '../events/types';
import { WARMUP_ROUTINES, isWarmupId, routineSeconds, stepsOf, warmupSuggestion } from './warmup';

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

  it('cools the voice down in 3 minutes, after singing', () => {
    expect(routineSeconds('cool-down')).toBe(180);
    expect(stepsOf('cool-down').map((step) => step.exercise)).toContain('release');
  });

  it('turns a single exercise into a routine of its own', () => {
    expect(stepsOf('siren')).toEqual([{ exercise: 'siren', seconds: 60 }]);
  });

  it('knows which addresses are routines or exercises', () => {
    expect(isWarmupId('quick')).toBe(true);
    expect(isWarmupId('scales')).toBe(true);
    expect(isWarmupId('straight-tone')).toBe(true);
    expect(isWarmupId('range')).toBe(false);
    expect(isWarmupId('toString')).toBe(false);
  });
});
