import { beforeEach, describe, expect, it } from 'vitest';
import type { ApiClient } from '../ports';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

let now: Date;
const { events, users } = MOCK_IDS;
let mock: MockApiClient;
let api: ApiClient;

beforeEach(() => {
  now = new Date('2026-11-30T12:00:00.000Z');
  mock = createMockApiClient({ latencyMs: 0, now: () => now });
  api = mock.client;
});

const as = (userId: string) => mock.controls.signInAs(userId);

/** Carla coordena o coral jovem; Bruno não participa dele. */
async function invitedBruno() {
  await as(users.carla);
  const { code } = await api.guests.createLink(events.youthMass);
  await as(users.bruno);
  return code;
}

describe('inviting someone to play in an event in the demonstration (BR62)', () => {
  it('opens the event only to who accepts, for reading what was published', async () => {
    const code = await invitedBruno();
    expect(code).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(await api.guests.preview(code)).toMatchObject({
      host: { name: expect.any(String), personal: false },
      event: { title: 'Missa jovem' },
    });
    await expect(api.events.get(events.youthMass)).rejects.toMatchObject({ kind: 'forbidden' });

    expect((await api.guests.accept(code)).id).toBe(events.youthMass);

    expect((await api.events.get(events.youthMass)).title).toBe('Missa jovem');
    const setlist = await api.setlists.get(events.youthMass);
    expect(setlist).toMatchObject({ canEdit: false, canPublish: false, draft: { items: [] } });
    expect((await api.offline.manifest(events.youthMass)).manifest.items).not.toEqual([]);
    expect((await api.guests.mine()).map(({ event }) => event.id)).toEqual([events.youthMass]);
    await expect(
      api.setlists.saveDraft(events.youthMass, { items: [] }, setlist.draftVersion),
    ).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(api.rosters.get(events.youthMass)).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(api.guests.of(events.youthMass)).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('takes a guest out, who only returns with a newer link', async () => {
    const code = await invitedBruno();
    await api.guests.accept(code);
    await as(users.carla);
    expect((await api.guests.of(events.youthMass)).guests.map(({ userId }) => userId)).toEqual([
      users.bruno,
    ]);
    await api.guests.remove(events.youthMass, users.bruno);
    const newer = await api.guests.createLink(events.youthMass);

    await as(users.bruno);
    await expect(api.events.get(events.youthMass)).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(api.guests.accept(code)).rejects.toMatchObject({ message: 'guest-removed' });
    await api.guests.accept(newer.code);
    expect(await api.guests.mine()).toHaveLength(1);
  });

  it('lets the guest leave and stops the links without taking anyone out', async () => {
    const code = await invitedBruno();
    await api.guests.accept(code);
    await api.guests.remove(events.youthMass, users.bruno);
    expect(await api.guests.mine()).toEqual([]);
    await api.guests.accept(code);

    await as(users.carla);
    await api.guests.stopLinks(events.youthMass);
    expect(await api.guests.of(events.youthMass)).toMatchObject({
      activeLinks: 0,
      guests: [{ userId: users.bruno }],
    });
    await expect(api.guests.preview(code)).rejects.toMatchObject({ kind: 'not_found' });
  });

  it('refuses a cancelled event', async () => {
    const code = await invitedBruno();
    await as(users.carla);
    await api.events.cancel(events.youthMass);

    await expect(api.guests.createLink(events.youthMass)).rejects.toMatchObject({
      message: 'event-cancelled',
    });
    await as(users.bruno);
    await expect(api.guests.accept(code)).rejects.toMatchObject({ message: 'event-cancelled' });
  });
});
