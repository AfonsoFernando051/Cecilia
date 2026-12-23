/** Espaço pessoal (DEM-038, ADR-028): um ministério de uma só pessoa. */
import type { MinistrySummary } from '@missa/api-client';
import { CAPABILITIES } from '@missa/domain';
import type { Ministry, MinistryEvent } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccountDeletions } from '../src/identity/application/account-deletions';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures, roleNamed } from './ministry-fixtures';

let api: Harness;

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const { account, createMinistry, detail, invite } = ministryFixtures(() => api);

const openSpace = (token: string) => api.request('/me/personal-space', token, { method: 'PUT' });

async function spaceOf(token: string): Promise<Ministry> {
  const response = await openSpace(token);
  expect(response.status).toBe(200);
  return (await response.json()) as Ministry;
}

const mine = async (token: string) =>
  (await (await api.request('/ministries', token)).json()) as MinistrySummary[];

async function createEvent(token: string, ministryId: string): Promise<MinistryEvent> {
  const response = await api.request(`/ministries/${ministryId}/events`, token, {
    body: {
      type: 'mass',
      title: 'Missa de teste',
      startsAt: '2027-01-10T13:00:00.000Z',
      timezone: 'America/Sao_Paulo',
      location: 'Capela de teste',
    },
  });
  expect(response.status).toBe(201);
  return (await response.json()) as MinistryEvent;
}

const rows = async (sql: string, value: string) =>
  Number((await api.database.query<{ total: string }>(sql, [value])).rows[0]?.total);

describe('a new account', () => {
  it('already has its personal space, without asking for it (BR20)', async () => {
    const person = await account();

    const listed = await mine(person.token);

    expect(listed).toEqual([
      {
        ministry: { id: expect.any(String), name: 'Meu espaço', kind: 'personal' },
        roleName: 'Coordenação',
        capabilities: [...CAPABILITIES],
        memberCount: 1,
      },
    ]);
    expect(await spaceOf(person.token)).toEqual(listed[0]?.ministry);
  });

  it('gets only one, even when it is listed many times at once', async () => {
    const person = await account();

    const lists = await Promise.all(Array.from({ length: 5 }, () => mine(person.token)));

    expect(new Set(lists.flat().map((summary) => summary.ministry.id)).size).toBe(1);
  });
});

describe('opening the personal space', () => {
  it('needs a signed-in account', async () => {
    expect((await openSpace('')).status).toBe(401);
  });

  it('gives the person a space of their own, with every capability', async () => {
    const person = await account();

    const space = await spaceOf(person.token);

    expect(space).toMatchObject({ name: 'Meu espaço', kind: 'personal' });
    expect(await mine(person.token)).toEqual([
      {
        ministry: space,
        roleName: 'Coordenação',
        capabilities: [...CAPABILITIES],
        memberCount: 1,
      },
    ]);
    expect((await detail(person.token, space.id)).roles).toHaveLength(1);
  });

  it('returns the same space however many times it is asked, even at once', async () => {
    const person = await account();

    const spaces = await Promise.all(Array.from({ length: 5 }, () => spaceOf(person.token)));
    spaces.push(await spaceOf(person.token));

    expect(new Set(spaces.map((space) => space.id)).size).toBe(1);
    expect(await mine(person.token)).toHaveLength(1);
  });

  it('keeps ministries marked as groups, listed before the personal space', async () => {
    const person = await account();
    const space = await spaceOf(person.token);

    const group = await createMinistry(person.token);

    expect(group.kind).toBe('group');
    expect((await mine(person.token)).map((summary) => summary.ministry.id)).toEqual([
      group.id,
      space.id,
    ]);
  });

  it('is closed to everyone else', async () => {
    const owner = await account();
    const stranger = await account();
    const space = await spaceOf(owner.token);

    expect((await api.request(`/ministries/${space.id}`, stranger.token)).status).toBe(403);
  });
});

describe('nobody else enters a personal space', () => {
  it('refuses invitations, member changes and permission changes', async () => {
    const owner = await account();
    const space = await spaceOf(owner.token);
    const found = await detail(owner.token, space.id);
    const roleId = roleNamed(found, 'Coordenação');
    const member = found.members[0];

    const refusals = [
      await invite(owner.token, space.id, roleId),
      await api.request(`/ministries/${space.id}/members/${member?.id}`, owner.token, {
        method: 'PATCH',
        body: { status: 'revoked' },
      }),
      await api.request(`/ministries/${space.id}/roles/${roleId}/capabilities`, owner.token, {
        method: 'PUT',
        body: { capabilities: [] },
      }),
    ];

    for (const refusal of refusals) {
      expect(refusal.status).toBe(409);
      expect(await errorMessage(refusal)).toBe('personal_space');
    }
    expect((await detail(owner.token, space.id)).myCapabilities).toEqual([...CAPABILITIES]);
  });
});

describe('deleting the account (ADR-022, ADR-028)', () => {
  const askDeletion = (token: string) =>
    api.request('/me/deletion', token, { method: 'POST', body: {} });
  const purge = () => api.get(AccountDeletions).purgeDue();
  const expireGrace = (userId: string) =>
    api.database.query(
      "UPDATE account_deletions SET purge_after = now() - interval '1 second' WHERE user_id = $1",
      [userId],
    );

  const eventsOf = 'SELECT count(*) AS total FROM events WHERE ministry_id = $1';
  const setlistsOf = `SELECT count(*) AS total FROM setlists
    JOIN events ON events.id = setlists.event_id WHERE events.ministry_id = $1`;
  const locationsOf = 'SELECT count(*) AS total FROM locations WHERE ministry_id = $1';
  const ministryRows = 'SELECT count(*) AS total FROM ministries WHERE id = $1';

  /** Espaço com um evento, um local e um repertório já publicado. */
  async function usedSpace() {
    const owner = await account();
    const space = await spaceOf(owner.token);
    const event = await createEvent(owner.token, space.id);
    await api.database.query('INSERT INTO setlists (event_id) VALUES ($1)', [event.id]);
    await api.database.query(
      `INSERT INTO setlist_revisions
         (id, event_id, number, published_by, published_at, idempotency_key)
       VALUES (gen_random_uuid(), $1, 1, $2, now(), 'teste')`,
      [event.id, owner.userId],
    );
    return { owner, space };
  }

  it('keeps the space while the person can still come back', async () => {
    const { owner, space } = await usedSpace();

    expect((await askDeletion(owner.token)).status).toBe(202);
    await purge();

    expect(await rows(eventsOf, space.id)).toBe(1);
  });

  it('erases the space and everything in it once the deadline passes', async () => {
    const { owner, space } = await usedSpace();
    const group = await createMinistry(owner.token);
    await createEvent(owner.token, group.id);
    expect((await askDeletion(owner.token)).status).toBe(202);
    await expireGrace(owner.userId);

    await purge();

    expect(await rows(setlistsOf, space.id)).toBe(0);
    expect(await rows(eventsOf, space.id)).toBe(0);
    expect(await rows(locationsOf, space.id)).toBe(0);
    expect(await rows(ministryRows, space.id)).toBe(0);
    // O ministério comum continua como a ADR-022 diz.
    expect(await rows(eventsOf, group.id)).toBe(1);
    expect(await rows(ministryRows, group.id)).toBe(1);
  });

  it('erases an event with several dates, whichever comes first (BR39)', async () => {
    const { owner, space } = await usedSpace();
    const { rows: events } = await api.database.query<{ id: string }>(
      'SELECT id FROM events WHERE ministry_id = $1',
      [space.id],
    );
    for (const startsAt of ['2026-12-05T22:00:00Z', '2027-02-06T22:00:00Z']) {
      const added = await api.request(`/events/${events[0]?.id}/dates`, owner.token, {
        body: { startsAt },
      });
      expect(added.status).toBe(201);
    }
    expect(await rows(eventsOf, space.id)).toBe(3);
    expect((await askDeletion(owner.token)).status).toBe(202);
    await expireGrace(owner.userId);

    await purge();

    expect(await rows(eventsOf, space.id)).toBe(0);
    expect(await rows(ministryRows, space.id)).toBe(0);
  });
});
