import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountPurgeSchedule } from './account-purge-schedule';

const HOUR_MS = 60 * 60 * 1000;

describe('AccountPurgeSchedule', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('purges at boot and every hour, until the module goes away', async () => {
    const purgeDue = vi.fn(async () => undefined);
    const schedule = new AccountPurgeSchedule({ purgeDue });

    schedule.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(0);
    expect(purgeDue).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2 * HOUR_MS);
    expect(purgeDue).toHaveBeenCalledTimes(3);

    await schedule.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(2 * HOUR_MS);
    expect(purgeDue).toHaveBeenCalledTimes(3);
  });

  it('logs only the kind of the failure and tries again in the next round', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const purgeDue = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new TypeError('ana@x.test'))
      .mockResolvedValue(undefined);
    const schedule = new AccountPurgeSchedule({ purgeDue });

    schedule.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(HOUR_MS);

    expect(purgeDue).toHaveBeenCalledTimes(2);
    expect(logged).toHaveBeenCalledExactlyOnceWith('Account purge failed: TypeError');
    await schedule.onModuleDestroy();
  });

  it('waits for the round in progress before letting the database close', async () => {
    let finish = () => {};
    let closed = false;
    const schedule = new AccountPurgeSchedule({
      purgeDue: () => new Promise<void>((resolve) => (finish = resolve)),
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
