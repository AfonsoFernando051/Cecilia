import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReasonPurgeSchedule } from './reason-purge-schedule';

const HOUR_MS = 60 * 60 * 1000;

describe('ReasonPurgeSchedule', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('purges at boot and every hour, until the module goes away', async () => {
    const forgetOldReasons = vi.fn(async () => undefined);
    const schedule = new ReasonPurgeSchedule({ forgetOldReasons });

    schedule.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(0);
    expect(forgetOldReasons).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2 * HOUR_MS);
    expect(forgetOldReasons).toHaveBeenCalledTimes(3);

    await schedule.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(2 * HOUR_MS);
    expect(forgetOldReasons).toHaveBeenCalledTimes(3);
  });

  it('logs only the kind of the failure and tries again in the next round', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const forgetOldReasons = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new TypeError('Viagem'))
      .mockResolvedValue(undefined);
    const schedule = new ReasonPurgeSchedule({ forgetOldReasons });

    schedule.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(HOUR_MS);

    expect(forgetOldReasons).toHaveBeenCalledTimes(2);
    expect(logged).toHaveBeenCalledExactlyOnceWith('Reason purge failed: TypeError');
    await schedule.onModuleDestroy();
  });

  it('waits for the round in progress before letting the database close', async () => {
    let finish = () => {};
    let closed = false;
    const schedule = new ReasonPurgeSchedule({
      forgetOldReasons: () => new Promise<void>((resolve) => (finish = resolve)),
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
