import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpModerationApi } from './moderation';

const tags = { moments: ['entrance'], seasons: [], themes: [], celebrations: [] };
const song = {
  id: 's1',
  title: 'Cifra nova',
  artist: 'Autor',
  artists: [],
  status: 'pending',
  tags,
  links: { youtube: null, spotify: null },
};
const pending = {
  id: 'v1',
  songId: 's1',
  revision: 1,
  chordPro: '[G]Luz',
  originalKey: 'G',
  createdAt: '2026-12-01T12:00:00.000Z',
  status: 'pending',
};
const report = {
  id: 'r1',
  songId: 's2',
  reporterId: 'u2',
  reason: 'Letra com erro',
  createdAt: '2026-12-02T12:00:00.000Z',
  status: 'open',
};
const published = { ...song, id: 's2', status: 'published' };
const queue = {
  submissions: [{ kind: 'new-song', song, version: pending, authorName: 'Ana' }],
  reports: [{ report, song: published, reporterName: 'Bruno' }],
  history: [
    {
      id: 'a1',
      at: '2026-12-03T12:00:00.000Z',
      actorName: 'Carla',
      action: 'version-approved',
      songId: 's3',
      songTitle: 'Outra',
      versionId: 'v9',
      note: 'Autorização no arquivo 12',
    },
    {
      id: 'a2',
      at: '2026-12-03T13:00:00.000Z',
      actorName: 'Carla',
      action: 'song-taken-down',
      songId: 's4',
      songTitle: 'Retirada',
      note: 'Direitos',
    },
  ],
};
const recorded = {
  evidence: 'Carta no arquivo 12',
  grantor: 'Autora, titular da obra',
  attribution: 'Letra de Autora fictícia.',
  territory: ['BR', 'PT'],
  expiresOn: '2027-06-30',
  uses: { display: true, transposition: true, offline: false, pdfExport: false },
};
const found = {
  song,
  rights: null,
  authorName: 'Ana',
  ownSubmission: false,
  published: null,
  pending,
  reports: [{ report, song, reporterName: 'Bruno' }],
};

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpModerationApi(send) };
}

describe('moderation over HTTP', () => {
  it('replaces the links of a song and reads that change in the record', async () => {
    const links = { youtube: 'https://youtu.be/abcDEF12_-3', spotify: null };
    const changed = { ...queue.history[1], action: 'links-changed' };
    const { api, server } = setup({
      'PUT /moderation/songs/s1/links': { status: 204 },
      'GET /moderation/queue': { status: 200, body: { ...queue, history: [changed] } },
    });

    await api.setSongLinks('s1', links);

    expect(server.calls[0]?.body).toEqual(links);
    await expect(api.queue()).resolves.toMatchObject({ history: [{ action: 'links-changed' }] });
  });

  it('replaces the moments, seasons and categories of a song and reads that change in the record', async () => {
    const tags = { moments: ['communion'], seasons: ['lent'], themes: ['holy_spirit'] } as const;
    const changed = { ...queue.history[1], action: 'tags-changed' };
    const { api, server } = setup({
      'PUT /moderation/songs/s1/tags': { status: 204 },
      'GET /moderation/queue': { status: 200, body: { ...queue, history: [changed] } },
    });

    await api.setSongTags('s1', tags);

    expect(server.calls[0]?.body).toEqual(tags);
    await expect(api.queue()).resolves.toMatchObject({ history: [{ action: 'tags-changed' }] });
  });

  it('reads the queue with submissions, reports and the record of decisions', async () => {
    const { api } = setup({ 'GET /moderation/queue': { status: 200, body: queue } });

    await expect(api.queue()).resolves.toEqual(queue);
  });

  it('reads the recorded authorization of a published song, with the fields an old record lacks', async () => {
    const published = { ...pending, status: 'published' };
    const old = {
      evidence: 'Registro anterior',
      grantor: null,
      attribution: null,
      territory: null,
      expiresOn: null,
      uses: { display: true, transposition: false, offline: true, pdfExport: false },
    };
    const { api } = setup({
      'GET /moderation/songs/s1': { status: 200, body: { ...found, published, rights: recorded } },
      'GET /moderation/songs/s2': { status: 200, body: { ...found, published, rights: old } },
    });

    await expect(api.get('s1')).resolves.toMatchObject({ rights: recorded });
    await expect(api.get('s2')).resolves.toMatchObject({ rights: old });
  });

  it('reads whether the case was sent by who is looking at it', async () => {
    const { api } = setup({
      'GET /moderation/songs/s1': { status: 200, body: { ...found, ownSubmission: true } },
    });

    await expect(api.get('s1')).resolves.toMatchObject({ ownSubmission: true });
  });

  it('reads a case, with an author that may be gone', async () => {
    const { api } = setup({
      'GET /moderation/songs/s1': { status: 200, body: found },
      'GET /moderation/songs/s2': { status: 200, body: { ...found, authorName: null } },
    });

    await expect(api.get('s1')).resolves.toEqual(found);
    await expect(api.get('s2')).resolves.toMatchObject({ authorName: null });
  });

  it('approves with the whole authorization, sending only its fields', async () => {
    const { api, server } = setup({
      'POST /moderation/submissions/v1/decision': { status: 204 },
    });
    const rights = {
      grantor: 'Autora, titular da obra',
      evidence: 'Carta no arquivo 12',
      attribution: 'Letra de Autora fictícia.',
      territory: ['BR'],
      expiresOn: null,
      uses: { display: true, transposition: true, offline: false, pdfExport: false },
    };

    await expect(
      api.review('s1', 'v1', { kind: 'approve', rights: { ...rights, extra: 'sobra' } } as never),
    ).resolves.toBeUndefined();

    expect(server.calls[0]?.body).toEqual({ kind: 'approve', rights });
  });

  it('rejects with the reason', async () => {
    const { api, server } = setup({
      'POST /moderation/submissions/v1/decision': { status: 204 },
    });

    await api.review('s1', 'v1', { kind: 'reject', reason: 'Sem autorização' });

    expect(server.calls[0]?.body).toEqual({ kind: 'reject', reason: 'Sem autorização' });
  });

  it('takes a song down and dismisses its reports', async () => {
    const { api, server } = setup({
      'POST /moderation/songs/s2/take-down': { status: 204 },
      'POST /moderation/songs/s2/dismiss-reports': { status: 204 },
    });

    await api.takeDown('s2', 'Direitos');
    await api.dismissReports('s2', 'Sem fundamento');

    expect(server.calls.map((call) => call.body)).toEqual([
      { reason: 'Direitos' },
      { reason: 'Sem fundamento' },
    ]);
  });

  it.each([
    [403, 'forbidden', 'Forbidden'],
    [404, 'not_found', 'Not Found'],
    [409, 'conflict', 'not-published'],
  ])('turns status %i into the %s error with the code of the API', async (status, kind, code) => {
    const { api } = setup({
      'POST /moderation/songs/s2/take-down': { status, body: { message: code } },
    });

    await expect(api.takeDown('s2', 'x')).rejects.toMatchObject({ kind, message: code });
  });

  it.each([
    [
      'a kind that does not exist',
      { ...queue, submissions: [{ ...queue.submissions[0], kind: 'x' }] },
    ],
    [
      'an action that does not exist',
      { ...queue, history: [{ ...queue.history[0], action: 'x' }] },
    ],
    [
      'a report without status',
      { ...queue, reports: [{ ...queue.reports[0], report: { ...report, status: undefined } }] },
    ],
    ['no history', { submissions: [], reports: [] }],
  ])('refuses a queue with %s', async (_, body) => {
    const { api } = setup({ 'GET /moderation/queue': { status: 200, body } });

    await expect(api.queue()).rejects.toMatchObject({ message: 'unexpected_response' });
  });
});
