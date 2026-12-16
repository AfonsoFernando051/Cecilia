import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpSetlistsApi } from './setlists';

const item = {
  itemKey: 'k1',
  songId: 's1',
  songVersionId: 'v1',
  moment: 'entrance',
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

    await expect(api.saveDraft('e1', draft as never, 3)).resolves.toEqual(state);

    expect(server.calls[0]?.headers['if-match']).toBe('"3"');
    expect(server.calls[0]?.body).toEqual({ items: [item] });
  });

  it('sends and reads the free moment of a retreat song', async () => {
    const named = { ...item, moment: null, momentName: 'Adoração' };
    const body = { ...state, draft: { items: [named] }, published: null };
    const { api, server } = setup({ 'PUT /events/e1/setlist/draft': { status: 200, body } });

    await expect(api.saveDraft('e1', { items: [named] } as never, 3)).resolves.toEqual(body);

    expect(server.calls[0]?.body).toEqual({ items: [named] });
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
    ['permissions that are not booleans', { ...state, canEdit: 'yes' }],
  ])('refuses a setlist with %s', async (_, body) => {
    const { api } = setup({ 'GET /events/e1/setlist': { status: 200, body } });

    await expect(api.get('e1')).rejects.toMatchObject({ message: 'unexpected_response' });
  });
});

it('downloads a binary PDF and preserves JSON errors', async () => {
  const fetcher = async (input: RequestInfo | URL) =>
    String(input).endsWith('/draft?format=lyrics')
      ? new Response('%PDF-1.3', { headers: { 'content-type': 'application/pdf' } })
      : Response.json({ message: 'setlist-export-empty' }, { status: 404 });
  const api = createHttpSetlistsApi(createSender({ baseUrl: BASE_URL, fetch: fetcher }, 'omit'));
  const pdf = await api.exportPdf('e1', 'draft', 'lyrics');
  expect(new TextDecoder().decode(pdf)).toBe('%PDF-1.3');
  await expect(api.exportPdf('e1', 'published')).rejects.toMatchObject({
    kind: 'not_found',
    message: 'setlist-export-empty',
  });
});
