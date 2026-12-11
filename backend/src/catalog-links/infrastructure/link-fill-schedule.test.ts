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
    const runRound = vi.fn(async () => undefined);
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
    const runRound = vi.fn(async () => undefined);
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
    const runRound = vi.fn(async () => undefined);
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
      return new Promise<void>((resolve) =>
        finishers.push(() => {
          running -= 1;
          resolve();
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

  it('logs only the kind of the failure and tries again in the next round', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const runRound = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new TypeError('Canção secreta, chave abc'))
      .mockResolvedValue(undefined);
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
      runRound: () => new Promise<void>((resolve) => (finish = resolve)),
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
