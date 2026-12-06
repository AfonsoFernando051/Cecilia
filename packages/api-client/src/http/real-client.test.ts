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

    // Só as rotas importam aqui: o corpo `[]` não tem o formato de algumas respostas.
    await Promise.allSettled([
      client.ministries.listMine(),
      client.events.list('m1'),
      client.songs.search({ query: '', page: 1, pageSize: 5 }),
      client.setlists.get('e1'),
      client.offline.manifest('e1'),
      client.liturgy.suggestions({ date: '2027-01-10', moment: 'entrance' }),
      client.moderation.queue(),
    ]);

    expect(client.session).toBe(session);
    expect(asked).toEqual([
      '/ministries',
      '/ministries/m1/events',
      '/songs?query=&page=1&pageSize=5',
      '/events/e1/setlist',
      '/events/e1/offline-manifest',
      '/liturgy/suggestions?date=2027-01-10&moment=entrance',
      '/moderation/queue',
    ]);
  });

  it('refuses the areas not yet connected, instead of answering with demo data', async () => {
    const client = createRealApiClient(fakeSession().session);

    for (const call of [
      () => client.liturgy.day('2026-12-06'),
      () => client.liturgy.month(2026, 12),
      () => client.plans.list(),
    ]) {
      await expect(call()).rejects.toMatchObject({ kind: 'unavailable' });
    }
  });
});
