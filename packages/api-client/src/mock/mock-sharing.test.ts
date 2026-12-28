import { beforeEach, describe, expect, it } from 'vitest';
import type { ApiClient } from '../ports';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const now = () => new Date('2026-11-30T12:00:00.000Z');
const { events, users } = MOCK_IDS;

let mock: MockApiClient;
let api: ApiClient;

beforeEach(() => {
  mock = createMockApiClient({ latencyMs: 0, now });
  api = mock.client;
});

const as = (userId: string) => mock.controls.signInAs(userId);

describe('sharing a repertoire by link in the demonstration (BR40)', () => {
  it('lets whoever publishes create links, each shown once, that open for any account', async () => {
    await as(users.carla);
    expect(await api.sharing.status(events.youthMass)).toEqual({
      canShare: true,
      activeLinks: 0,
      sharedSince: null,
    });

    const first = await api.sharing.create(events.youthMass);
    const second = await api.sharing.create(events.youthMass);

    expect(first.code).not.toBe(second.code);
    // Com o formato dos códigos reais, para que a demonstração monte o mesmo link.
    expect(first.code).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(await api.sharing.status(events.youthMass)).toEqual({
      canShare: true,
      activeLinks: 2,
      sharedSince: now().toISOString(),
    });

    // Bruno não participa do ministério jovem, mas o link abre para ele.
    await as(users.bruno);
    const shared = await api.sharing.open(first.code);
    expect(shared).toMatchObject({
      code: first.code,
      source: { name: expect.any(String), personal: false },
      event: { title: 'Missa jovem', type: 'mass' },
      revision: 1,
    });
    expect(shared.items.map((item) => [item.songId, item.eventKey, item.moment])).toEqual([
      ['song-gathered-table', 'C', 'entrance'],
      ['song-gratitude', 'G', 'thanksgiving'],
    ]);
    expect(Object.keys(shared.payloads)).toEqual(shared.items.map((item) => item.songVersionId));
    // Sem local, sem pessoas.
    expect(JSON.stringify(shared)).not.toContain('Capela');
    await expect(api.events.get(events.youthMass)).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('shares the repertoire from any date of an event on several dates (BR39)', async () => {
    await as(users.carla);
    const second = await api.events.addDate(events.youthMass, {
      startsAt: '2027-01-09T21:00:00.000Z',
      endDate: null,
      endTime: null,
    });

    const { code } = await api.sharing.create(second.id);
    await as(users.bruno);
    const shared = await api.sharing.open(code);

    expect(shared.event.startsAt).toBe('2027-01-09T21:00:00.000Z');
    expect(shared.items.map((item) => item.songId)).toEqual([
      'song-gathered-table',
      'song-gratitude',
    ]);
  });

  it('stops every link at once', async () => {
    await as(users.carla);
    const { code } = await api.sharing.create(events.youthMass);

    await api.sharing.stop(events.youthMass);

    expect((await api.sharing.status(events.youthMass)).activeLinks).toBe(0);
    await as(users.bruno);
    await expect(api.sharing.open(code)).rejects.toMatchObject({
      kind: 'not_found',
      message: 'share-not-found',
    });
  });

  it('refuses whoever cannot publish, a repertoire never published and a cancelled event', async () => {
    await as(users.bruno);
    expect((await api.sharing.status(events.sundayMass)).canShare).toBe(false);
    await expect(api.sharing.create(events.sundayMass)).rejects.toMatchObject({
      kind: 'forbidden',
    });
    await expect(api.sharing.status(events.youthMass)).rejects.toMatchObject({
      kind: 'forbidden',
    });

    await as(users.ana);
    await expect(api.sharing.create(events.nextSundayMass)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'not-published',
    });
    await expect(api.sharing.create(events.cancelledMass)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'event-cancelled',
    });
  });

  it('opens a link without an account (DEM-120)', async () => {
    await as(users.carla);
    const { code } = await api.sharing.create(events.youthMass);
    await api.session.signOut();

    await expect(api.sharing.open(code)).resolves.toMatchObject({
      code,
      event: { title: 'Missa jovem' },
    });
  });
});

describe('the demonstration', () => {
  it('starts with the Sunday Mass shared, so a link opens after the page reloads', async () => {
    await as(users.carla);

    const shared = await api.sharing.open(MOCK_IDS.sharedSetlists.sundayMass);

    expect(shared.event.title).toBe('Missa das 10h');
    expect(shared.source).toEqual({ name: expect.any(String), personal: false });
    await as(users.ana);
    expect((await api.sharing.status(events.sundayMass)).activeLinks).toBe(1);
  });
});
