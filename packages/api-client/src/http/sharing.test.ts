import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpSharingApi } from './sharing';

const HASH = 'a'.repeat(64);
const shared = {
  code: 'c0de',
  source: { name: 'Ministério Exemplo', personal: false },
  event: {
    title: 'Missa das 10h',
    type: 'mass',
    startsAt: '2026-12-06T13:00:00.000Z',
    endDate: null,
    timezone: 'America/Sao_Paulo',
  },
  revision: 2,
  publishedAt: '2026-12-05T12:00:00.000Z',
  items: [
    {
      itemKey: 'i1',
      songId: 's1',
      songVersionId: 'v1',
      hash: HASH,
      songTitle: 'Canto (fictício)',
      originalKey: 'G',
      eventKey: 'A',
      moment: 'entrance',
      momentName: null,
      links: { youtube: null, spotify: null },
    },
  ],
  payloads: { v1: '{title: Canto}\n[G]Letra' },
};

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpSharingApi(send, send) };
}

describe('setlist sharing over HTTP (BR40)', () => {
  it('reads how the repertoire of an event is shared', async () => {
    const status = { canShare: true, activeLinks: 2, sharedSince: '2026-12-05T12:00:00.000Z' };
    const { api } = setup({ 'GET /events/e1/setlist/share': { status: 200, body: status } });

    await expect(api.status('e1')).resolves.toEqual(status);
  });

  it('creates a link and gets its code once', async () => {
    const { api, server } = setup({
      'POST /events/e1/setlist/share': { status: 201, body: { code: 'c0de' } },
    });

    await expect(api.create('e1')).resolves.toEqual({ code: 'c0de' });
    expect(server.routes()).toEqual(['POST /events/e1/setlist/share']);
  });

  it('stops sharing every link of the event', async () => {
    const { api, server } = setup({ 'DELETE /events/e1/setlist/share': { status: 204 } });

    await expect(api.stop('e1')).resolves.toBeUndefined();
    expect(server.routes()).toEqual(['DELETE /events/e1/setlist/share']);
  });

  it('opens a shared repertoire by its code', async () => {
    const { api } = setup({ 'GET /shared-setlists/c0de': { status: 200, body: shared } });

    await expect(api.open('c0de')).resolves.toEqual(shared);
  });

  it('refuses a repertoire with a broken hash', async () => {
    const broken = { ...shared, items: [{ ...shared.items[0], hash: 'nope' }] };
    const { api } = setup({ 'GET /shared-setlists/c0de': { status: 200, body: broken } });

    await expect(api.open('c0de')).rejects.toMatchObject({ kind: 'server' });
  });

  it('says when the link no longer opens', async () => {
    const { api } = setup({
      'GET /shared-setlists/gone': { status: 404, body: { code: 'share-not-found' } },
    });

    await expect(api.open('gone')).rejects.toMatchObject({ kind: 'not_found' });
  });

  it('opens a link without asking the session, which a visitor does not have (DEM-120)', async () => {
    const { server } = setup({ 'GET /shared-setlists/c0de': { status: 200, body: shared } });
    const sendPublic = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
    const api = createHttpSharingApi(() => Promise.reject(new Error('sem sessão')), sendPublic);

    await expect(api.open('c0de')).resolves.toMatchObject({ code: 'c0de' });
  });
});
