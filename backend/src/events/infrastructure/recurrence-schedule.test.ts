import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RecurrenceSchedule } from './recurrence-schedule';

const HOUR_MS = 60 * 60 * 1000;

describe('RecurrenceSchedule', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('creates the due occurrences at boot and every hour, until the module goes away', async () => {
    const generateDue = vi.fn(async () => undefined);
    const schedule = new RecurrenceSchedule({ generateDue });

    schedule.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(0);
    expect(generateDue).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2 * HOUR_MS);
    expect(generateDue).toHaveBeenCalledTimes(3);

    await schedule.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(2 * HOUR_MS);
    expect(generateDue).toHaveBeenCalledTimes(3);
  });

  it('logs only the kind of the failure and tries again in the next round', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const generateDue = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new TypeError('Missa de sexta'))
      .mockResolvedValue(undefined);
    const schedule = new RecurrenceSchedule({ generateDue });

    schedule.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(HOUR_MS);

    expect(generateDue).toHaveBeenCalledTimes(2);
    expect(logged).toHaveBeenCalledExactlyOnceWith('Recurrence generation failed: TypeError');
    await schedule.onModuleDestroy();
  });

  it('counts each round in the job metrics', async () => {
    const job = vi.fn();
    const generateDue = vi
      .fn<() => Promise<void>>()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('down'));
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const schedule = new RecurrenceSchedule({ generateDue }, { job });

    schedule.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(HOUR_MS);

    expect(job.mock.calls).toEqual([
      ['event_recurrences', true],
      ['event_recurrences', false],
    ]);
    await schedule.onModuleDestroy();
  });

  it('waits for the round in progress before letting the database close', async () => {
    let finish = () => {};
    let closed = false;
    const schedule = new RecurrenceSchedule({
      generateDue: () => new Promise<void>((resolve) => (finish = resolve)),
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
