import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkFillSchedule } from './link-fill-schedule';

const HOUR_MS = 60 * 60 * 1000;

describe('LinkFillSchedule', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('runs a round at boot and every hour, until the module goes away', async () => {
    const runRound = vi.fn(async () => null);
    const schedule = new LinkFillSchedule({ runRound });

    schedule.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(0);
    expect(runRound).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2 * HOUR_MS);
    expect(runRound).toHaveBeenCalledTimes(3);

    await schedule.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(2 * HOUR_MS);
    expect(runRound).toHaveBeenCalledTimes(3);
  });

  it('does nothing until the use case is bound, then runs it', async () => {
    const runRound = vi.fn(async () => null);
    const schedule = new LinkFillSchedule();

    schedule.soon();
    await vi.advanceTimersByTimeAsync(0);
    expect(runRound).not.toHaveBeenCalled();

    schedule.bind({ runRound });
    schedule.soon();
    await vi.advanceTimersByTimeAsync(0);
    expect(runRound).toHaveBeenCalledTimes(1);
    await schedule.onModuleDestroy();
  });

  it('runs a round as soon as one is asked for, without waiting for the hour', async () => {
    const runRound = vi.fn(async () => null);
    const schedule = new LinkFillSchedule({ runRound });

    schedule.soon();
    await vi.advanceTimersByTimeAsync(0);

    expect(runRound).toHaveBeenCalledTimes(1);
    await schedule.onModuleDestroy();
  });

  it('never runs two rounds at the same time', async () => {
    let running = 0;
    let most = 0;
    const finishers: (() => void)[] = [];
    const runRound = vi.fn(() => {
      running += 1;
      most = Math.max(most, running);
      return new Promise<null>((resolve) =>
        finishers.push(() => {
          running -= 1;
          resolve(null);
        }),
      );
    });
    const schedule = new LinkFillSchedule({ runRound });

    schedule.soon();
    schedule.soon();
    await vi.advanceTimersByTimeAsync(0);
    expect(runRound).toHaveBeenCalledTimes(1);
    finishers[0]?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(runRound).toHaveBeenCalledTimes(2);
    finishers[1]?.();
    await schedule.onModuleDestroy();
    expect(most).toBe(1);
  });

  describe('waking when a paused service is back', () => {
    const SECOND_MS = 1000;
    const returning = (...answers: (Date | null)[]) => {
      const runRound = vi.fn<() => Promise<Date | null>>().mockResolvedValue(null);
      for (const answer of answers) runRound.mockResolvedValueOnce(answer);
      return runRound;
    };

    it('runs another round when the wait ends, not an hour later', async () => {
      const runRound = returning(new Date(Date.now() + 90 * SECOND_MS));
      const schedule = new LinkFillSchedule({ runRound });

      schedule.soon();
      await vi.advanceTimersByTimeAsync(80 * SECOND_MS);
      expect(runRound).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(15 * SECOND_MS);

      expect(runRound).toHaveBeenCalledTimes(2);
      await schedule.onModuleDestroy();
    });

    it('wakes a moment after the wait ends, never before it', async () => {
      const runRound = returning(new Date(Date.now() + 90 * SECOND_MS));
      const schedule = new LinkFillSchedule({ runRound });

      schedule.soon();
      await vi.advanceTimersByTimeAsync(90 * SECOND_MS);
      expect(runRound).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(SECOND_MS);

      expect(runRound).toHaveBeenCalledTimes(2);
      await schedule.onModuleDestroy();
    });

    it('does not wake again when the round has no wait to report', async () => {
      const runRound = returning(null);
      const schedule = new LinkFillSchedule({ runRound });

      schedule.soon();
      await vi.advanceTimersByTimeAsync(30 * 60 * SECOND_MS);

      expect(runRound).toHaveBeenCalledTimes(1);
      await schedule.onModuleDestroy();
    });

    it('wakes at once when the wait has already ended', async () => {
      const runRound = returning(new Date(Date.now() - 5 * SECOND_MS));
      const schedule = new LinkFillSchedule({ runRound });

      schedule.soon();
      await vi.advanceTimersByTimeAsync(2 * SECOND_MS);

      expect(runRound).toHaveBeenCalledTimes(2);
      await schedule.onModuleDestroy();
    });

    it('keeps only the latest wake when a later round reports another one', async () => {
      const runRound = returning(
        new Date(Date.now() + 600 * SECOND_MS),
        new Date(Date.now() + 1200 * SECOND_MS),
      );
      const schedule = new LinkFillSchedule({ runRound });

      schedule.soon();
      await vi.advanceTimersByTimeAsync(0);
      schedule.soon();
      await vi.advanceTimersByTimeAsync(0);
      expect(runRound).toHaveBeenCalledTimes(2);

      await vi.advanceTimersByTimeAsync(700 * SECOND_MS);
      expect(runRound).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(600 * SECOND_MS);
      expect(runRound).toHaveBeenCalledTimes(3);
      await schedule.onModuleDestroy();
    });

    it('never arms a timer too long for the platform, which would fire at once and loop', async () => {
      const runRound = returning(new Date(Date.now() + 40 * 24 * 60 * 60 * 1000));
      const schedule = new LinkFillSchedule({ runRound });

      schedule.soon();
      await vi.advanceTimersByTimeAsync(10 * SECOND_MS);

      expect(runRound).toHaveBeenCalledTimes(1);
      await schedule.onModuleDestroy();
    });

    it('drops the pending wake when the module goes away', async () => {
      const runRound = returning(new Date(Date.now() + 90 * SECOND_MS));
      const schedule = new LinkFillSchedule({ runRound });

      schedule.soon();
      await vi.advanceTimersByTimeAsync(0);
      await schedule.onModuleDestroy();
      await vi.advanceTimersByTimeAsync(5 * 60 * SECOND_MS);

      expect(runRound).toHaveBeenCalledTimes(1);
    });
  });

  it('logs only the kind of the failure and tries again in the next round', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const runRound = vi
      .fn<() => Promise<Date | null>>()
      .mockRejectedValueOnce(new TypeError('Canção secreta, chave abc'))
      .mockResolvedValue(null);
    const schedule = new LinkFillSchedule({ runRound });

    schedule.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(HOUR_MS);

    expect(runRound).toHaveBeenCalledTimes(2);
    expect(logged).toHaveBeenCalledExactlyOnceWith('Link fill round failed: TypeError');
    await schedule.onModuleDestroy();
  });

  it('waits for the round in progress before letting the database close', async () => {
    let finish = () => {};
    let closed = false;
    const schedule = new LinkFillSchedule({
      runRound: () => new Promise<null>((resolve) => (finish = () => resolve(null))),
    });
    schedule.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(0);

    const closing = schedule.onModuleDestroy().then(() => (closed = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(closed).toBe(false);
    finish();

    await closing;
    expect(closed).toBe(true);
  });
});
