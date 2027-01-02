import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpModerationApi } from './moderation';

const tags = { moments: ['entrance'], seasons: [], themes: [], genres: [], celebrations: [] };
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
const found = {
  song,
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

  it('makes a song a version of another, and principal again (BR58)', async () => {
    const { api, server } = setup({ 'PUT /moderation/songs/s1/version-of': { status: 204 } });
    const versionOf = { songId: 's0', kind: 'simplified' } as const;

    await api.setVersionOf('s1', versionOf);
    await api.setVersionOf('s1', null);

    expect(server.calls.map(({ body }) => body)).toEqual([{ versionOf }, { versionOf: null }]);
  });

  it('reads the queue with submissions, reports and the record of decisions', async () => {
    const { api } = setup({ 'GET /moderation/queue': { status: 200, body: queue } });

    await expect(api.queue()).resolves.toEqual(queue);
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

  it('approves with only the decision, with no authorization to record', async () => {
    const { api, server } = setup({
      'POST /moderation/submissions/v1/decision': { status: 204 },
    });

    await expect(api.review('s1', 'v1', { kind: 'approve' })).resolves.toBeUndefined();

    expect(server.calls[0]?.body).toEqual({ kind: 'approve' });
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

  it('reads and decides the moment templates, apart from the songs (BR78)', async () => {
    const template = {
      id: 't1',
      type: 'wedding',
      name: 'Casamento',
      description: '',
      moments: ['Entrada'],
    };
    const { id: _id, type: _type, ...content } = template;
    const desk = {
      submissions: [
        {
          template,
          submittedAt: '2027-01-01T12:00:00.000Z',
          authorName: 'Ana',
          ownSubmission: true,
          published: content,
        },
      ],
      published: [{ template, authorName: null }],
      history: [
        {
          id: 'a1',
          at: '2027-01-01T12:00:00.000Z',
          actorName: 'Carla',
          action: 'template-approved',
          templateName: null,
          note: 'Template aprovado.',
        },
      ],
    };
    const { server, api } = setup({
      'GET /moderation/moment-templates': {
        status: 200,
        body: {
          submissions: [
            { ...desk.submissions[0], published: template },
            { ...desk.submissions[0], template: { ...template, type: 'vigil' } },
          ],
          published: desk.published,
          history: [...desk.history, { ...desk.history[0], action: 'template-archived' }],
        },
      },
      'POST /moderation/moment-templates/submissions/t1/review': { status: 204 },
      'POST /moderation/moment-templates/t1/take-down': { status: 204 },
    });

    // Um tipo ou uma decisão que esta versão não conhece fica de fora, sem esconder o resto.
    expect(await api.templates()).toEqual(desk);
    await api.reviewTemplate('t1', { kind: 'reject', reason: 'Repetido' });
    await api.takeDownTemplate('t1', 'Nome de pessoas');

    expect(server.calls.slice(1).map(({ body }) => body)).toEqual([
      { kind: 'reject', reason: 'Repetido' },
      { reason: 'Nome de pessoas' },
    ]);
  });
});
