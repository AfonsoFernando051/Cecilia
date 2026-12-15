import { EVENT_DATES_MAX, seriesIdOf, type SetlistItem } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CreateEventInput } from '../ports';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { ministries, events, users } = MOCK_IDS;
let mock: MockApiClient;

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0, now: () => new Date('2026-12-20T14:00:00.000Z') });
  await mock.controls.signInAs(users.ana);
});

/** A missa de sábado à noite, que é a mesma de domingo de manhã (BR39). */
const sunday = { startsAt: '2026-12-20T13:00:00.000Z', endDate: null, endTime: null };
const saturdayMass: CreateEventInput = {
  ministryId: ministries.parish,
  type: 'mass',
  title: 'Missa do 4º Domingo',
  startsAt: '2026-12-19T22:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Igreja matriz (fictícia)',
};

const api = () => mock.client;
const datesOf = async (seriesId: string, ministryId: string = ministries.parish) =>
  (await api().events.list(ministryId)).filter((event) => seriesIdOf(event) === seriesId);

async function weekend() {
  const first = await api().events.create({ ...saturdayMass, otherDates: [sunday] });
  const second = (await datesOf(first.id)).find(({ id }) => id !== first.id);
  if (!second) throw new Error('Missing date');
  return { first, second };
}

async function someItems(): Promise<readonly SetlistItem[]> {
  return (await api().setlists.get(events.sundayMass)).published?.items ?? [];
}

describe('demo events on several dates', () => {
  it('creates every date at once, or none', async () => {
    const { first, second } = await weekend();

    expect(second).toEqual({ ...first, ...sunday, id: second.id, finishedAt: null });
    const before = (await api().events.list(ministries.parish)).length;
    for (const otherDates of [
      [sunday, sunday],
      [{ ...sunday, endTime: '12:00' }],
      [{ ...sunday, startsAt: 'amanhã' }],
      Array.from({ length: EVENT_DATES_MAX }, (_, day) => ({
        ...sunday,
        startsAt: new Date(Date.UTC(2027, 0, 1 + day)).toISOString(),
      })),
    ]) {
      await expect(api().events.create({ ...saturdayMass, otherDates })).rejects.toMatchObject({
        kind: 'validation',
      });
    }
    expect(await api().events.list(ministries.parish)).toHaveLength(before);
  });

  it('adds a date later, with everything else the event has', async () => {
    const { first, second } = await weekend();
    const july = { ...sunday, startsAt: '2027-07-10T13:00:00.000Z' };

    const added = await api().events.addDate(second.id, july);

    expect(added).toEqual({ ...first, ...july, id: added.id, finishedAt: null });
    await expect(api().events.addDate(first.id, july)).rejects.toMatchObject({
      kind: 'validation',
      message: 'duplicate-event-date',
    });
    await api().events.cancel(added.id);
    await expect(api().events.addDate(first.id, july)).resolves.toMatchObject(july);
    await expect(api().events.addDate(added.id, july)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'event-cancelled',
    });
  });

  it('lets only people who manage events add a date', async () => {
    const { first } = await weekend();
    await mock.controls.signInAs(users.bruno);

    await expect(
      api().events.addDate(first.id, { ...sunday, startsAt: '2027-07-10T13:00:00.000Z' }),
    ).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('shares one setlist: draft, publication and offline package', async () => {
    const { first, second } = await weekend();
    const items = await someItems();

    await api().setlists.saveDraft(second.id, { items }, 1);
    await expect(api().setlists.saveDraft(first.id, { items: [] }, 1)).rejects.toMatchObject({
      message: 'stale-draft',
    });
    await api().setlists.publish(first.id, 'chave');

    expect(await api().setlists.get(second.id)).toMatchObject({
      eventId: second.id,
      published: { number: 1, items },
    });
    expect((await api().offline.manifest(second.id)).manifest).toMatchObject({
      eventId: second.id,
      revision: 1,
    });
  });

  it('renames every date and keeps time, place and status apart', async () => {
    const { first, second } = await weekend();

    await api().events.update(
      first.id,
      { ...saturdayMass, title: 'Missa da Vigília', location: 'Capela' },
      first.version,
    );
    await api().events.finish(first.id);

    expect(await api().events.get(second.id)).toEqual({
      ...second,
      title: 'Missa da Vigília',
      version: 2,
    });
  });

  it('refuses to move a date onto another', async () => {
    const { first } = await weekend();

    await expect(
      api().events.update(first.id, { ...saturdayMass, ...sunday }, first.version),
    ).rejects.toMatchObject({ kind: 'validation', message: 'duplicate-event-date' });
    expect(await api().events.get(first.id)).toEqual(first);
  });

  it('transfers every date with the setlist', async () => {
    const { first, second } = await weekend();
    await api().setlists.saveDraft(first.id, { items: await someItems() }, 1);
    const destination = await api().ministries.create({ name: 'Coro de destino' });

    const moved = await api().events.transfer(second.id, destination.id, second.version);

    expect(moved).toEqual({ ...second, ministryId: destination.id, version: 2 });
    expect(await datesOf(first.id)).toEqual([]);
    expect(await datesOf(first.id, destination.id)).toHaveLength(2);
    expect((await api().setlists.get(second.id)).draft.items).not.toEqual([]);
  });
});
