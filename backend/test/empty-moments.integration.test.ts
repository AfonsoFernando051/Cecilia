import type { OfflineManifestDto, SetlistState } from '@missa/api-client';
import type { MinistryEvent } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { ministryWith } = ministryFixtures(() => api);
const { publishedSong, createEvent, save, publish } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

async function weddingOf() {
  const context = await ministryWith('Músicos');
  const response = await api.request(
    `/ministries/${context.ministry.id}/events`,
    context.admin.token,
    {
      body: {
        type: 'wedding',
        title: 'Casamento de exemplo',
        startsAt: '2027-01-09T19:00:00-03:00',
        timezone: 'America/Sao_Paulo',
        location: 'Igreja (fictícia)',
      },
    },
  );
  expect(response.status).toBe(201);
  return { ...context, event: (await response.json()) as MinistryEvent };
}

const saveDraft = (
  token: string,
  eventId: string,
  version: number,
  body: Record<string, unknown>,
) =>
  api.request(`/events/${eventId}/setlist/draft`, token, {
    method: 'PUT',
    body,
    headers: { 'if-match': `"${version}"` },
  });

const read = async <T>(token: string, path: string) =>
  (await (await api.request(path, token)).json()) as T;

describe('moments without songs (BR75)', () => {
  it('reopens a wedding saved only with moments, in the same order', async () => {
    const { admin, event } = await weddingOf();

    const saved = await saveDraft(admin.token, event.id, 1, {
      items: [],
      moments: ['  Momento   dois ', 'Momento um'],
    });

    expect(saved.status).toBe(200);
    const { draft } = await read<SetlistState>(admin.token, `/events/${event.id}/setlist`);
    expect(draft).toEqual({ items: [], moments: ['Momento dois', 'Momento um'] });
    const refused = await publish(admin.token, event.id);
    expect(refused.status).toBe(400);
    expect(await errorMessage(refused)).toBe('empty-setlist');
  });

  it('leaves them out of the publication and of the offline copy', async () => {
    const { admin, event } = await weddingOf();
    const song = await publishedSong();
    await saveDraft(admin.token, event.id, 1, {
      items: [{ ...item(song, 'a'), moment: null, momentName: 'Momento um' }],
      moments: ['Momento vazio', 'Momento um'],
    });

    const published = await publish(admin.token, event.id);

    expect(published.status).toBe(200);
    const state = (await published.json()) as SetlistState;
    expect(state.draft.moments).toEqual(['Momento vazio', 'Momento um']);
    expect(JSON.stringify(state.published)).not.toContain('Momento vazio');
    const copy = await read<{ manifest: OfflineManifestDto }>(
      admin.token,
      `/events/${event.id}/offline-manifest`,
    );
    expect(copy.manifest.items).toHaveLength(1);
    expect(JSON.stringify(copy)).not.toContain('Momento vazio');
  });

  it('keeps them when an older client saves without the list', async () => {
    const { admin, event } = await weddingOf();
    const song = await publishedSong();
    await saveDraft(admin.token, event.id, 1, { items: [], moments: ['Momento vazio'] });

    const response = await save(admin.token, event.id, 2, [
      { ...item(song, 'a'), moment: null, momentName: 'Momento um' },
    ]);

    expect(((await response.json()) as SetlistState).draft.moments).toEqual([
      'Momento vazio',
      'Momento um',
    ]);
  });

  it.each([
    ['a blank name', { moments: ['  '] }],
    ['a name that is too long', { moments: ['a'.repeat(61)] }],
    ['a repeated name', { moments: ['Momento', 'momento'] }],
    ['too many moments', { moments: Array.from({ length: 101 }, (_, n) => `Momento ${n}`) }],
  ])('refuses %s', async (_, body) => {
    const { admin, event } = await weddingOf();

    expect((await saveDraft(admin.token, event.id, 1, { items: [], ...body })).status).toBe(400);
  });

  it('refuses them in a mass', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const mass = await createEvent(admin.token, ministry.id);

    const response = await saveDraft(admin.token, mass.id, 1, { items: [], moments: ['Momento'] });

    expect(response.status).toBe(400);
    expect(await errorMessage(response)).toBe('moment-name-not-allowed');
  });
});
