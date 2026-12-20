import { describe, expect, it } from 'vitest';
import { createMockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { events, ministries, users } = MOCK_IDS;
const DAY_MS = 24 * 60 * 60 * 1000;

async function serverAt(iso: string) {
  const mock = createMockApiClient({ latencyMs: 0, now: () => new Date(iso) });
  await mock.controls.signInAs(users.ana);
  return mock;
}

describe('demo dates', () => {
  it('keeps the fixtures as written during their own week', async () => {
    const { client } = await serverAt('2026-11-30T12:00:00.000Z');

    expect((await client.events.get(events.sundayMass)).startsAt).toBe('2026-12-06T13:00:00.000Z');
  });

  it.each(['2026-12-05T12:00:00.000Z', '2027-03-10T12:00:00.000Z', '2028-08-01T00:00:00.000Z'])(
    'keeps every demo event ahead of %s, on the same weekday and time',
    async (today) => {
      const { client } = await serverAt(today);

      const parish = await client.events.list(ministries.parish);

      expect(parish.every((event) => event.startsAt > today)).toBe(true);
      const first = new Date(parish[0]?.startsAt ?? 0).getTime();
      expect(first - Date.parse(today)).toBeLessThan(14 * DAY_MS);
      const sunday = new Date((await client.events.get(events.sundayMass)).startsAt);
      expect([sunday.getUTCDay(), sunday.toISOString().slice(11, 16)]).toEqual([0, '13:00']);
    },
  );

  it('keeps one link still valid and an old invitation expired', async () => {
    const mock = await serverAt('2027-03-10T12:00:00.000Z');

    await mock.controls.signInAs(users.bruno);
    await expect(
      mock.client.ministries.acceptInvitation('invitation-expired'),
    ).rejects.toMatchObject({ kind: 'conflict' });
    await mock.controls.signInAs(users.ana);
    const detail = await mock.client.ministries.get(ministries.parish);
    const pending = detail.invitations.find((i) => i.id === 'invitation-pending');
    expect(pending).toMatchObject({ status: 'pending', expiresAt: null });
    expect(pending && pending.createdAt < '2027-03-10T12:00:00.000Z').toBe(true);
  });

  it('shifts again from the current day after a reset', async () => {
    let today = '2026-11-30T12:00:00.000Z';
    const mock = createMockApiClient({ latencyMs: 0, now: () => new Date(today) });

    today = '2027-03-10T12:00:00.000Z';
    mock.controls.reset();
    await mock.controls.signInAs(users.ana);

    expect((await mock.client.events.get(events.sundayMass)).startsAt > today).toBe(true);
  });
});
