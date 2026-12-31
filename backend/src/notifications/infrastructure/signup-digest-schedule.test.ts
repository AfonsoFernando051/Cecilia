import { describe, expect, it, vi } from 'vitest';
import { SignupDigestSchedule } from './signup-digest-schedule';

async function roundWith(run: () => Promise<{ failed: number }>) {
  const job = vi.fn();
  const schedule = new SignupDigestSchedule({ run }, { job });
  schedule.onApplicationBootstrap();
  await schedule.onModuleDestroy();
  return job;
}

describe('SignupDigestSchedule', () => {
  it('counts a round as failed when an e-mail was refused or the round broke', async () => {
    expect(await roundWith(() => Promise.resolve({ failed: 0 }))).toHaveBeenCalledWith(
      'signup_digest',
      true,
    );
    expect(await roundWith(() => Promise.resolve({ failed: 1 }))).toHaveBeenCalledWith(
      'signup_digest',
      false,
    );
    expect(await roundWith(() => Promise.reject(new Error('banco')))).toHaveBeenCalledWith(
      'signup_digest',
      false,
    );
  });
});
