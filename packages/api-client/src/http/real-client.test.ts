import { describe, expect, it } from 'vitest';
import type { SessionApi } from '../ports';
import type { AuthorizedRequests } from './http';
import { createRealApiClient } from './real-client';

function fakeSession() {
  const asked: string[] = [];
  const session = {
    me: async () => null,
    send: async (path: string) => {
      asked.push(path);
      return { status: 200, body: [] };
    },
    onEnded: () => () => undefined,
  } as unknown as SessionApi & AuthorizedRequests;
  return { session, asked };
}

describe('real client', () => {
  it('serves the session it was given and asks ministries and events with it', async () => {
    const { session, asked } = fakeSession();
    const client = createRealApiClient(session);

    await client.ministries.listMine();
    await client.events.list('m1');

    expect(client.session).toBe(session);
    expect(asked).toEqual(['/ministries', '/ministries/m1/events']);
  });

  it('refuses the areas not yet connected, instead of answering with demo data', async () => {
    const client = createRealApiClient(fakeSession().session);

    for (const call of [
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
