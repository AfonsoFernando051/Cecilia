import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpLiturgyApi } from './liturgy';
import { createHttpOfflineApi } from './offline';

const song = {
  id: 's1',
  title: 'Caminho de Vigília',
  artist: 'Autor fictício',
  status: 'published',
  tags: { moments: ['entrance'], seasons: [], celebrations: [] },
};
const manifest = {
  eventId: 'e1',
  eventTitle: 'Missa das 10h',
  revision: 2,
  validUntil: '2026-12-13T15:30:00.000Z',
  items: [
    {
      itemKey: 'k1',
      songVersionId: 'v1',
      hash: 'a'.repeat(64),
      songTitle: 'Caminho de Vigília',
      originalKey: 'G',
      eventKey: 'A',
      moment: 'entrance',
      momentName: null,
      referenceUrl: null,
    },
  ],
};

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, liturgy: createHttpLiturgyApi(send), offline: createHttpOfflineApi(send) };
}

describe('suggestions over HTTP', () => {
  it('asks for the songs of a moment and keeps the reasons', async () => {
    const suggestions = [{ song, reasons: ['moment'] }];
    const { liturgy } = setup({
      'GET /liturgy/suggestions?date=2027-01-10&moment=gospel_acclamation': {
        status: 200,
        body: suggestions,
      },
    });

    await expect(
      liturgy.suggestions({ date: '2027-01-10', moment: 'gospel_acclamation' }),
    ).resolves.toEqual(suggestions);
  });

  const advent = {
    date: '2026-12-13',
    region: 'geral',
    celebration: '3º Domingo do Advento',
    season: 'advent',
    color: 'rose',
    gloria: false,
    source: { name: 'Calendário', version: 'calculo-1', isMock: false, reviewed: false },
  };

  it('asks for a day and for a month of the calendar', async () => {
    const warned = {
      ...advent,
      date: '2027-01-06',
      notice: 'Passa para domingo.',
      evening: {
        celebration: 'Solenidade fictícia',
        season: 'christmas',
        color: 'white',
        gloria: true,
      },
    };
    const { liturgy } = setup({
      'GET /liturgy/days/2026-12-13': { status: 200, body: advent },
      'GET /liturgy/months/2027-01': { status: 200, body: [warned] },
    });

    await expect(liturgy.day('2026-12-13')).resolves.toEqual(advent);
    await expect(liturgy.month(2027, 1)).resolves.toEqual([warned]);
  });

  it.each([
    { color: 'blue' },
    { season: 'summer' },
    { gloria: 'yes' },
    { source: { name: 'x', version: '1', isMock: false } },
  ])('refuses a day with %o', async (broken) => {
    const { liturgy } = setup({
      'GET /liturgy/days/2026-12-13': { status: 200, body: { ...advent, ...broken } },
    });

    await expect(liturgy.day('2026-12-13')).rejects.toMatchObject({
      message: 'unexpected_response',
    });
  });

  it('refuses a reason that does not exist', async () => {
    const { liturgy } = setup({
      'GET /liturgy/suggestions?date=2027-01-10&moment=entrance': {
        status: 200,
        body: [{ song, reasons: ['luck'] }],
      },
    });

    await expect(
      liturgy.suggestions({ date: '2027-01-10', moment: 'entrance' }),
    ).rejects.toMatchObject({ message: 'unexpected_response' });
  });
});

describe('the package of a published revision over HTTP', () => {
  it('reads the reference link of an item, and its absence in old answers', async () => {
    const [first] = manifest.items;
    const answer = (item: object) => ({
      manifest: { ...manifest, items: [item] },
      payloads: { v1: '[G]Luz' },
    });
    const read = (item: object) =>
      setup({ 'GET /events/e1/offline-manifest': { status: 200, body: answer(item) } })
        .offline.manifest('e1')
        .then((found) => found.manifest.items[0]?.referenceUrl);

    await expect(
      read({ ...first, referenceUrl: 'https://open.spotify.com/track/0123456789abcdefABCDEF' }),
    ).resolves.toBe('https://open.spotify.com/track/0123456789abcdefABCDEF');
    await expect(read({ ...first, referenceUrl: undefined })).resolves.toBeNull();
  });

  it('reads the manifest with the sheets of each version', async () => {
    const body = { manifest, payloads: { v1: '[G]Luz' } };
    const { offline } = setup({ 'GET /events/e1/offline-manifest': { status: 200, body } });

    await expect(offline.manifest('e1')).resolves.toEqual(body);
  });

  it('asks only for what may be downloaded when the purpose is to download', async () => {
    const body = { manifest, payloads: { v1: '[G]Luz' } };
    const { offline, server } = setup({
      'GET /events/e1/offline-manifest?purpose=download': { status: 200, body },
      'GET /events/e1/offline-manifest': { status: 200, body },
    });

    await offline.manifest('e1', 'download');
    await offline.manifest('e1', 'read');
    await offline.manifest('e1');

    expect(server.routes()).toEqual([
      'GET /events/e1/offline-manifest?purpose=download',
      'GET /events/e1/offline-manifest',
      'GET /events/e1/offline-manifest',
    ]);
  });

  it('tells apart an event that was never published', async () => {
    const { offline } = setup({
      'GET /events/e1/offline-manifest': { status: 404, body: { message: 'not-published' } },
    });

    await expect(offline.manifest('e1')).rejects.toMatchObject({
      kind: 'not_found',
      message: 'not-published',
    });
  });

  it.each([
    [
      'a hash that is not SHA-256',
      { manifest: { ...manifest, items: [{ ...manifest.items[0], hash: 'x' }] }, payloads: {} },
    ],
    ['a sheet that is not text', { manifest, payloads: { v1: 3 } }],
    ['no payloads', { manifest }],
    ['no validity', { manifest: { ...manifest, validUntil: undefined }, payloads: {} }],
    [
      'a validity that is not a date',
      { manifest: { ...manifest, validUntil: 'amanhã' }, payloads: {} },
    ],
  ])('refuses a package with %s', async (_, body) => {
    const { offline } = setup({ 'GET /events/e1/offline-manifest': { status: 200, body } });

    await expect(offline.manifest('e1')).rejects.toMatchObject({ message: 'unexpected_response' });
  });
});
