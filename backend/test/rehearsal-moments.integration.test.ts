/** Ensaio com momentos (BR76), da rota ao banco. */
import type { SetlistState, SharedSetlistDto } from '@missa/api-client';
import type { MinistryEvent } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { ministryWith } = ministryFixtures(() => api);
const { publishedSong, createEvent, publish } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

async function rehearsalOf() {
  const context = await ministryWith('Músicos');
  const response = await api.request(
    `/ministries/${context.ministry.id}/events`,
    context.admin.token,
    {
      body: {
        type: 'rehearsal',
        title: 'Ensaio de exemplo',
        startsAt: '2027-01-07T19:00:00-03:00',
        timezone: 'America/Sao_Paulo',
        location: 'Salão (fictício)',
      },
    },
  );
  expect(response.status).toBe(201);
  return { ...context, event: (await response.json()) as MinistryEvent };
}

const saveDraft = (token: string, eventId: string, version: number, body: object) =>
  api.request(`/events/${eventId}/setlist/draft`, token, {
    method: 'PUT',
    body: { ...body },
    headers: { 'if-match': `"${version}"` },
  });
const stateOf = async (response: Response) => {
  expect(response.status).toBe(200);
  return (await response.json()) as SetlistState;
};

describe('a rehearsal with moments (BR76)', () => {
  it('keeps the moments of the mass in the order of the rite, up to the publication', async () => {
    const { admin, guest, event } = await rehearsalOf();
    const song = await publishedSong();

    const saved = await stateOf(
      await saveDraft(admin.token, event.id, 1, {
        momentsType: 'mass',
        moments: ['final', 'entrance'],
        items: [{ ...item(song, 'a'), moment: 'final' }],
      }),
    );

    expect(saved.draft).toMatchObject({ momentsType: 'mass', moments: ['entrance', 'final'] });
    const state = await stateOf(await publish(admin.token, event.id));
    expect(state.published).toMatchObject({ momentsType: 'mass' });
    expect(JSON.stringify(state.published)).not.toContain('entrance');
    const seen = await stateOf(await api.request(`/events/${event.id}/setlist`, guest.token));
    expect(seen.draft).toEqual({ items: [] });
    expect(seen.published?.momentsType).toBe('mass');
  });

  it('keeps the kind of moments when an older client saves without it', async () => {
    const { admin, event } = await rehearsalOf();
    const song = await publishedSong();
    const named = { ...item(song, 'a'), moment: null, momentName: 'Entrada' };
    await stateOf(
      await saveDraft(admin.token, event.id, 1, {
        momentsType: 'wedding',
        moments: ['Entrada', 'Alianças'],
        items: [named],
      }),
    );

    const before = await stateOf(await saveDraft(admin.token, event.id, 2, { items: [named] }));
    const between = await stateOf(
      await saveDraft(admin.token, event.id, 3, { items: [named], moments: ['Entrada'] }),
    );

    expect(before.draft).toMatchObject({
      momentsType: 'wedding',
      moments: ['Entrada', 'Alianças'],
    });
    expect(between.draft).toMatchObject({ momentsType: 'wedding', moments: ['Entrada'] });
  });

  it('goes back to a free list', async () => {
    const { admin, event } = await rehearsalOf();
    await saveDraft(admin.token, event.id, 1, {
      momentsType: 'retreat',
      moments: ['Partilha'],
      items: [],
    });

    const state = await stateOf(
      await saveDraft(admin.token, event.id, 2, { momentsType: null, moments: [], items: [] }),
    );

    expect(state.draft).toEqual({ items: [] });
  });

  it('refuses what does not fit the kind of moments or the event', async () => {
    const { admin, ministry, event } = await rehearsalOf();
    const unknown = await saveDraft(admin.token, event.id, 1, {
      momentsType: 'mass',
      moments: ['Entrada'],
      items: [],
    });
    expect(unknown.status).toBe(400);
    expect(await errorMessage(unknown)).toBe('unknown-moment');

    const mass = await createEvent(admin.token, ministry.id);
    const misplaced = await saveDraft(admin.token, mass.id, 1, {
      momentsType: 'mass',
      moments: ['entrance'],
      items: [],
    });
    expect(misplaced.status).toBe(400);
    expect(await errorMessage(misplaced)).toBe('moments-type-not-allowed');
  });

  it('tells the kind of moments to who opens the link', async () => {
    const { admin, event } = await rehearsalOf();
    const song = await publishedSong();
    await saveDraft(admin.token, event.id, 1, {
      momentsType: 'retreat',
      moments: ['Partilha'],
      items: [{ ...item(song, 'a'), moment: null, momentName: 'Partilha' }],
    });
    await publish(admin.token, event.id);
    const link = await api.request(`/events/${event.id}/setlist/share`, admin.token, {
      method: 'POST',
    });
    const { code } = (await link.json()) as { code: string };

    const shared = await api.request(`/shared-setlists/${code}`);

    expect(((await shared.json()) as SharedSetlistDto).momentsType).toBe('retreat');
  });
});
