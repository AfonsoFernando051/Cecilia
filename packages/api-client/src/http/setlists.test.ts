import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpSetlistsApi } from './setlists';

const item = {
  itemKey: 'k1',
  songId: 's1',
  songVersionId: 'v1',
  moment: 'entrance' as const,
  momentName: null,
  eventKey: 'G',
};
const revision = {
  id: 'r1',
  number: 2,
  items: [item],
  publishedAt: '2026-12-01T12:00:00.000Z',
  publishedBy: 'u1',
};
const state = {
  eventId: 'e1',
  draft: { items: [item] },
  draftVersion: 3,
  published: revision,
  canEdit: true,
  canPublish: true,
};

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpSetlistsApi(send) };
}

describe('setlists over HTTP', () => {
  it('reads the draft, the publication and what the account may do', async () => {
    const { api } = setup({ 'GET /events/e1/setlist': { status: 200, body: state } });

    await expect(api.get('e1')).resolves.toEqual(state);
  });

  it('reads a setlist that was never published', async () => {
    const { api } = setup({
      'GET /events/e1/setlist': {
        status: 200,
        body: { ...state, published: null, draft: { items: [] }, canEdit: false },
      },
    });

    await expect(api.get('e1')).resolves.toMatchObject({ published: null, canEdit: false });
  });

  it('saves the draft from the version that was opened, sending only the fields of an item', async () => {
    const { api, server } = setup({ 'PUT /events/e1/setlist/draft': { status: 200, body: state } });
    const draft = { items: [{ ...item, personal: 'sobra' }] };

    await expect(api.saveDraft('e1', draft, 3)).resolves.toEqual(state);

    expect(server.calls[0]?.headers['if-match']).toBe('"3"');
    expect(server.calls[0]?.body).toEqual({ items: [item], moments: [], momentsType: null });
  });

  it('round trips capo independently of the event key', async () => {
    const draft = { items: [{ ...item, capo: 2 }] };
    const body = { ...state, draft };
    const { api, server } = setup({ 'PUT /events/e1/setlist/draft': { status: 200, body } });
    expect(await api.saveDraft('e1', draft, 3)).toEqual(body);
    expect(server.calls[0]?.body).toEqual({ ...draft, moments: [], momentsType: null });
  });

  it('round trips the team notes, and says when all were removed (BR71)', async () => {
    const notes = [{ audience: 'bass' as const, text: 'entra só no refrão' }];
    const draft = { items: [{ ...item, notes }] };
    const body = {
      ...state,
      draft: { items: [{ ...item, notes: [...notes, { audience: 'theremin', text: 'x' }] }] },
    };
    const { server, api } = setup({ 'PUT /events/e1/setlist/draft': { status: 200, body } });

    expect((await api.saveDraft('e1', draft, 3)).draft).toEqual(draft);
    await api.saveDraft('e1', { items: [{ ...item, notes: [] }] }, 3);

    expect(server.calls.map((call) => call.body)).toEqual([
      { items: [{ ...item, notes }], moments: [], momentsType: null },
      { items: [{ ...item, notes: [] }], moments: [], momentsType: null },
    ]);
  });

  it('sends and reads the free moment of a retreat song', async () => {
    const named = { ...item, moment: null, momentName: 'Adoração' };
    const body = { ...state, draft: { items: [named] }, published: null };
    const { api, server } = setup({ 'PUT /events/e1/setlist/draft': { status: 200, body } });

    await expect(api.saveDraft('e1', { items: [named] }, 3)).resolves.toEqual(body);

    expect(server.calls[0]?.body).toEqual({ items: [named], moments: [], momentsType: null });
  });

  it('sends and reads the moments still without a song (BR75)', async () => {
    const draft = { items: [], moments: ['Acolhida', 'Envio'] };
    const body = { ...state, draft, published: null };
    const { api, server } = setup({ 'PUT /events/e1/setlist/draft': { status: 200, body } });

    await expect(api.saveDraft('e1', draft, 3)).resolves.toEqual(body);

    expect(server.calls[0]?.body).toEqual({ ...draft, momentsType: null });
  });

  it('sends and reads the moments of a rehearsal (BR76)', async () => {
    const draft = { items: [], moments: ['entrance'], momentsType: 'mass' as const };
    const published = state.published && { ...state.published, momentsType: 'mass' as const };
    const body = { ...state, draft, published };
    const { api, server } = setup({ 'PUT /events/e1/setlist/draft': { status: 200, body } });

    await expect(api.saveDraft('e1', draft, 3)).resolves.toEqual(body);

    expect(server.calls[0]?.body).toEqual(draft);
  });

  it('reports a draft that changed as a conflict', async () => {
    const { api } = setup({
      'PUT /events/e1/setlist/draft': { status: 412, body: { message: 'stale-draft' } },
    });

    await expect(api.saveDraft('e1', { items: [] }, 1)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'stale-draft',
    });
  });

  it('publishes with the idempotency key', async () => {
    const { api, server } = setup({
      'POST /events/e1/setlist/publish': { status: 200, body: state },
    });

    await expect(api.publish('e1', 'chave-1')).resolves.toEqual(state);

    expect(server.calls[0]?.headers['idempotency-key']).toBe('chave-1');
  });

  it.each([
    ['a draft version that is not a number', { ...state, draftVersion: '3' }],
    ['an item without a key', { ...state, draft: { items: [{ ...item, itemKey: undefined }] } }],
    ['an unknown moment', { ...state, draft: { items: [{ ...item, moment: 'dance' }] } }],
    ['a moment that is not text', { ...state, draft: { items: [], moments: [1] } }],
    ['permissions that are not booleans', { ...state, canEdit: 'yes' }],
  ])('refuses a setlist with %s', async (_, body) => {
    const { api } = setup({ 'GET /events/e1/setlist': { status: 200, body } });

    await expect(api.get('e1')).rejects.toMatchObject({ message: 'unexpected_response' });
  });
});

describe.each([
  { file: 'pdf', type: 'application/pdf', bytes: '%PDF-1.3' },
  {
    file: 'pptx',
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    bytes: 'PK',
  },
] as const)('setlist $file', ({ file, type, bytes }) => {
  const api = (body: () => Response) =>
    createHttpSetlistsApi(
      createSender(
        {
          baseUrl: BASE_URL,
          fetch: async (input) =>
            String(input).endsWith(`/setlist/${file}/draft?format=lyrics`)
              ? body()
              : Response.json({ message: 'setlist-export-empty' }, { status: 404 }),
        },
        'omit',
      ),
    );

  it('downloads the file in bytes and preserves JSON errors', async () => {
    const setlists = api(() => new Response(bytes, { headers: { 'content-type': type } }));

    const exported = await setlists.exportFile('e1', file, 'draft', 'lyrics');

    expect(new TextDecoder().decode(exported)).toBe(bytes);
    await expect(setlists.exportFile('e1', file, 'published')).rejects.toMatchObject({
      kind: 'not_found',
      message: 'setlist-export-empty',
    });
  });

  it('refuses a page of another type that answers in its place', async () => {
    const setlists = api(
      () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } }),
    );

    await expect(setlists.exportFile('e1', file, 'draft', 'lyrics')).rejects.toMatchObject({
      kind: 'server',
    });
  });
});
