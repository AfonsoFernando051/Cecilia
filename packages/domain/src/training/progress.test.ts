import { describe, expect, it } from 'vitest';
import {
  NEW_TRACK,
  SESSIONS_PER_LEVEL,
  chooseLevel,
  readTrackProgress,
  recordSession,
  selectableLevels,
  type TrackProgress,
} from './progress';

const day = (date: number) => new Date(2026, 11, date, 20, 0);
const comfortable = (now: Date) =>
  ({ feeling: 'comfortable', practiced: 300, total: 360, now }) as const;

describe('recordSession', () => {
  it('counts one comfortable session a day', () => {
    const first = recordSession('range', NEW_TRACK, comfortable(day(21)));
    expect(first).toEqual({
      outcome: 'counted',
      progress: { level: 0, comfortable: 1, countedOn: '2026-12-21' },
    });

    expect(recordSession('range', first.progress, comfortable(day(21)))).toEqual({
      outcome: 'already-today',
      progress: first.progress,
    });
  });

  it('goes up a level after enough comfortable sessions, on different days', () => {
    let progress: TrackProgress = NEW_TRACK;
    const outcomes = Array.from({ length: SESSIONS_PER_LEVEL }, (_, index) => {
      const recorded = recordSession('range', progress, comfortable(day(21 + index)));
      progress = recorded.progress;
      return recorded.outcome;
    });

    expect(outcomes).toEqual(['counted', 'counted', 'level-up']);
    expect(progress).toEqual({ level: 1, comfortable: 0, countedOn: '2026-12-23' });
  });

  it('stays at the last level', () => {
    const last = { level: 2, comfortable: 2, countedOn: '2026-12-20' };
    expect(recordSession('tuning', last, comfortable(day(21)))).toMatchObject({
      outcome: 'top-level',
      progress: { level: 2, comfortable: SESSIONS_PER_LEVEL },
    });
  });

  it('does not count a session mostly skipped', () => {
    const skipped = { ...comfortable(day(21)), practiced: 179 };
    expect(recordSession('range', NEW_TRACK, skipped)).toEqual({
      outcome: 'too-short',
      progress: NEW_TRACK,
    });
  });

  it('keeps the level when the session was demanding', () => {
    const current = { level: 1, comfortable: 2, countedOn: '2026-12-20' };
    expect(recordSession('range', current, { ...comfortable(day(21)), feeling: 'hard' })).toEqual({
      outcome: 'kept',
      progress: current,
    });
  });

  it('goes back a level when it bothered the voice, even in a short session', () => {
    const current = { level: 2, comfortable: 2, countedOn: '2026-12-21' };
    const session = { feeling: 'discomfort', practiced: 5, total: 360, now: day(21) } as const;
    expect(recordSession('range', current, session)).toEqual({
      outcome: 'eased',
      progress: { level: 1, comfortable: 0, countedOn: '2026-12-21' },
    });
    expect(recordSession('range', NEW_TRACK, session).progress.level).toBe(0);
  });
});

describe('choosing the level', () => {
  it('is free, except that the range only widens by practicing', () => {
    expect(selectableLevels('tuning', NEW_TRACK)).toEqual([0, 1, 2]);
    expect(selectableLevels('range', { ...NEW_TRACK, level: 2 })).toEqual([0, 1, 2]);
  });

  it('starts the count of the chosen level again, but not of the day', () => {
    const current = { level: 1, comfortable: 2, countedOn: '2026-12-21' };
    expect(chooseLevel('tuning', current, 2)).toEqual({
      level: 2,
      comfortable: 0,
      countedOn: '2026-12-21',
    });
    expect(chooseLevel('tuning', current, 1)).toBe(current);
    expect(chooseLevel('range', current, 4)).toBe(current);
  });
});

describe('readTrackProgress', () => {
  it('keeps the known tracks and drops what it does not recognize', () => {
    expect(
      readTrackProgress({
        range: { level: 1, comfortable: 2, countedOn: '2026-12-21' },
        tuning: { level: 9, comfortable: 1 },
        steady: { level: 'x' },
        vibrato: { level: 1, comfortable: -4, countedOn: 'ontem' },
        opera: { level: 1, comfortable: 0, countedOn: null },
      }),
    ).toEqual({
      range: { level: 1, comfortable: 2, countedOn: '2026-12-21' },
      vibrato: { level: 1, comfortable: 0, countedOn: null },
    });
    expect(readTrackProgress('nada')).toEqual({});
  });
});
