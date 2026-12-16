import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PeriodicRounds } from './periodic-rounds';

const MINUTE_MS = 60 * 1000;

describe('PeriodicRounds', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('runs at start and at each interval, until stopped', async () => {
    const round = vi.fn(async () => undefined);
    const rounds = new PeriodicRounds(MINUTE_MS, round);

    rounds.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(round).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2 * MINUTE_MS);
    expect(round).toHaveBeenCalledTimes(3);

    await rounds.stop();
    await vi.advanceTimersByTimeAsync(2 * MINUTE_MS);
    expect(round).toHaveBeenCalledTimes(3);
  });

  it('skips the ticks while a round is still running', async () => {
    let finish = () => {};
    const round = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const rounds = new PeriodicRounds(MINUTE_MS, round);

    rounds.start();
    await vi.advanceTimersByTimeAsync(3 * MINUTE_MS);
    expect(round).toHaveBeenCalledTimes(1);
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(round).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(MINUTE_MS);
    expect(round).toHaveBeenCalledTimes(2);
    finish();
    await rounds.stop();
  });

  it('waits for the round in progress when stopped', async () => {
    let finish = () => {};
    let stopped = false;
    const rounds = new PeriodicRounds(
      MINUTE_MS,
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    rounds.start();
    await vi.advanceTimersByTimeAsync(0);

    const stopping = rounds.stop().then(() => (stopped = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(stopped).toBe(false);
    finish();

    await stopping;
    expect(stopped).toBe(true);
  });

  it('keeps going after a round that failed', async () => {
    const round = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue(undefined);
    const rounds = new PeriodicRounds(MINUTE_MS, round);

    rounds.start();
    await vi.advanceTimersByTimeAsync(MINUTE_MS);

    expect(round).toHaveBeenCalledTimes(2);
    await rounds.stop();
  });
});
