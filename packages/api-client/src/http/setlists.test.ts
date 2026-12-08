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
  referenceUrl: null,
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

  it('sends and reads the reference link of an item', async () => {
    const linked = { ...item, referenceUrl: 'https://youtu.be/abcDEF12_-3' };
    const body = { ...state, draft: { items: [linked] }, published: null };
    const { api, server } = setup({ 'PUT /events/e1/setlist/draft': { status: 200, body } });

    await expect(api.saveDraft('e1', { items: [linked] } as never, 3)).resolves.toEqual(body);

    expect(server.calls[0]?.body).toEqual({ items: [linked] });
  });

  it('reads a setlist kept before reference links as having none', async () => {
    const old = { ...item, referenceUrl: undefined };
    const body = { ...state, draft: { items: [old] }, published: { ...revision, items: [old] } };
    const { api } = setup({ 'GET /events/e1/setlist': { status: 200, body } });

    await expect(api.get('e1')).resolves.toEqual(state);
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
