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
      client.liturgy.day('2026-12-06'),
      client.liturgy.month(2027, 1),
      client.moderation.queue(),
      client.plans.mine(),
    ]);

    expect(client.session).toBe(session);
    expect(asked).toEqual([
      '/ministries',
      '/ministries/m1/events',
      '/songs?query=&page=1&pageSize=5',
      '/events/e1/setlist',
      '/events/e1/offline-manifest',
      '/liturgy/suggestions?date=2027-01-10&moment=entrance',
      '/liturgy/days/2026-12-06',
      '/liturgy/months/2027-01',
      '/moderation/queue',
      '/me/entitlements',
    ]);
  });

  it('answers the plan only from the server, never with demo data (ADR-046)', async () => {
    const session = {
      ...fakeSession().session,
      send: async () => ({ status: 503, body: undefined }),
    };
    const client = createRealApiClient(session);

    await expect(client.plans.mine()).rejects.toMatchObject({ kind: 'server' });
  });
});
