import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DispatchReport } from '../application/reminder-dispatch';
import { ReminderSchedule } from './reminder-schedule';

const MINUTE_MS = 60 * 1000;
const NOTHING: DispatchReport = { outcomes: [] };

describe('ReminderSchedule', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('runs a round at boot and every minute, until the module goes away', async () => {
    const run = vi.fn(async () => NOTHING);
    const schedule = new ReminderSchedule({ run });

    schedule.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(2 * MINUTE_MS);
    expect(run).toHaveBeenCalledTimes(3);

    await schedule.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(2 * MINUTE_MS);
    expect(run).toHaveBeenCalledTimes(3);
  });

  it('counts each delivery by channel, kind and result, and the round as a job', async () => {
    const pushDelivery = vi.fn();
    const pushSubscriptionExpired = vi.fn();
    const job = vi.fn();
    const run = vi.fn(async () => ({
      outcomes: [
        { platform: 'android', kind: 'setlist', result: 'sent' },
        { platform: 'web', kind: 'start', result: 'gone' },
      ] as const,
    }));
    const schedule = new ReminderSchedule({ run }, { job, pushDelivery, pushSubscriptionExpired });

    schedule.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(0);

    expect(pushDelivery.mock.calls).toEqual([
      ['android', 'setlist', 'sent'],
      ['web', 'start', 'gone'],
    ]);
    // O serviço disse que a inscrição não vale mais, e a rodada a apagou.
    expect(pushSubscriptionExpired.mock.calls).toEqual([['web']]);
    expect(job).toHaveBeenCalledExactlyOnceWith('push_reminders', true);
    await schedule.onModuleDestroy();
  });

  it('logs only the kind of a failed round and tries again in the next minute', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const job = vi.fn();
    const run = vi
      .fn<() => Promise<DispatchReport>>()
      .mockRejectedValueOnce(new TypeError('Missa das 17h'))
      .mockResolvedValue(NOTHING);
    const schedule = new ReminderSchedule(
      { run },
      { job, pushDelivery: vi.fn(), pushSubscriptionExpired: vi.fn() },
    );

    schedule.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(MINUTE_MS);

    expect(run).toHaveBeenCalledTimes(2);
    expect(logged).toHaveBeenCalledExactlyOnceWith('Reminder round failed: TypeError');
    expect(job.mock.calls).toEqual([
      ['push_reminders', false],
      ['push_reminders', true],
    ]);
    await schedule.onModuleDestroy();
  });
});
