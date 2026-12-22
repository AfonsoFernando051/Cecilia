import { describe, expect, it } from 'vitest';
import { nextSession, startSession, type SessionAction, type WarmupSession } from './session';
import type { WarmupStep } from './warmup';

const STEPS: readonly WarmupStep[] = [
  { exercise: 'breathing', seconds: 3 },
  { exercise: 'scales', seconds: 2 },
];

const after = (...actions: SessionAction[]): WarmupSession =>
  actions.reduce((session, action) => nextSession(session, action, STEPS), startSession());

describe('nextSession', () => {
  it('waits for the person to start', () => {
    expect(startSession()).toEqual({
      index: 0,
      elapsed: 0,
      running: false,
      started: false,
      practiced: 0,
      exercises: 0,
    });
    expect(after('tick', 'tick').elapsed).toBe(0);
  });

  it('counts the time only while it runs', () => {
    expect(after('toggle', 'tick').elapsed).toBe(1);
    expect(after('toggle', 'tick', 'toggle', 'tick')).toMatchObject({ elapsed: 1, running: false });
    expect(after('toggle', 'tick', 'toggle', 'toggle', 'tick').elapsed).toBe(2);
  });

  it('pauses once, whether or not it was running', () => {
    expect(after('toggle', 'tick', 'pause')).toMatchObject({ elapsed: 1, running: false });
    expect(after('pause')).toEqual(startSession());
  });

  it('goes to the next step by itself when the time is over', () => {
    expect(after('toggle', 'tick', 'tick', 'tick')).toEqual({
      index: 1,
      elapsed: 0,
      running: true,
      started: true,
      practiced: 3,
      exercises: 1,
    });
  });

  it('skips a step without starting the time', () => {
    expect(after('skip')).toEqual({
      index: 1,
      elapsed: 0,
      running: false,
      started: false,
      practiced: 0,
      exercises: 0,
    });
  });

  it('adds up the time practiced, without what was skipped', () => {
    expect(after('toggle', 'tick', 'skip', 'tick', 'tick').practiced).toBe(3);
  });

  it('counts the exercises done at least by half', () => {
    expect(after('skip', 'skip').exercises).toBe(0);
    expect(after('toggle', 'tick', 'skip').exercises).toBe(0);
    expect(after('toggle', 'tick', 'tick', 'skip', 'skip').exercises).toBe(1);
  });

  it('ends after the last step, and stays there', () => {
    const done = after('toggle', 'skip', 'skip');

    expect(done).toMatchObject({ index: 2, running: false });
    expect(nextSession(done, 'tick', STEPS)).toBe(done);
    expect(nextSession(done, 'skip', STEPS)).toBe(done);
    expect(nextSession(done, 'toggle', STEPS)).toBe(done);
  });
});
