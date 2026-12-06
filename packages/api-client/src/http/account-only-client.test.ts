import { describe, expect, it } from 'vitest';
import type { SessionApi } from '../ports';
import { createAccountOnlyApiClient } from './account-only-client';

const session = { me: async () => null } as SessionApi;

describe('account-only client', () => {
  it('serves the session it was given', () => {
    expect(createAccountOnlyApiClient(session).session).toBe(session);
  });

  it('refuses every other area explicitly, instead of answering with demo data', async () => {
    const client = createAccountOnlyApiClient(session);

    for (const call of [
      () => client.ministries.listMine(),
      () => client.events.list('m'),
      () => client.songs.search({} as never),
      () => client.liturgy.day('2026-12-06'),
      () => client.setlists.get('e'),
      () => client.offline.manifest('e'),
      () => client.plans.list(),
      () => client.moderation.queue(),
    ]) {
      await expect(call()).rejects.toMatchObject({ kind: 'unavailable' });
    }
  });
});
