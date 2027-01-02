/** A demonstração segue o servidor ao transformar um ensaio (BR77). */
import type { MinistryEvent, SetlistDraft } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { ministries, events, users } = MOCK_IDS;
const NOW = new Date('2026-12-30T15:00:00.000Z');
const fields = {
  title: 'Ensaio de exemplo',
  startsAt: '2027-01-08T22:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Salão (fictício)',
};
let mock: MockApiClient;

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0, now: () => NOW });
  await mock.controls.signInAs(users.ana);
});

async function rehearsalWith(draft: SetlistDraft, more: object = {}): Promise<MinistryEvent> {
  const { client } = mock;
  const event = await client.events.create({
    ...fields,
    type: 'rehearsal',
    ministryId: ministries.parish,
    ...more,
  });
  await client.setlists.saveDraft(event.id, draft, 1);
  return event;
}

async function massSongs() {
  const { published } = await mock.client.setlists.get(events.sundayMass);
  return published?.items ?? [];
}

describe('a rehearsal of the demonstration that becomes the event it prepares', () => {
  it('becomes the mass, with the songs where they were and the publication', async () => {
    const { client } = mock;
    const items = await massSongs();
    const event = await rehearsalWith({ momentsType: 'mass', moments: ['entrance'], items });
    await client.setlists.publish(event.id, 'key-1');

    const mass = await client.events.convertRehearsal(event.id, fields, event.version);

    expect(mass).toMatchObject({ id: event.id, type: 'mass', version: event.version + 1 });
    const { draft, published } = await client.setlists.get(event.id);
    expect(draft.momentsType).toBeUndefined();
    expect(draft.items.map(({ itemKey }) => itemKey).sort()).toEqual(
      items.map(({ itemKey }) => itemKey).sort(),
    );
    expect(published?.number).toBe(1);
    expect(published).not.toHaveProperty('momentsType');
  });

  it('refuses what the server refuses, without changing anything', async () => {
    const { client } = mock;
    const free = await rehearsalWith({ items: [] });
    const retreat = await rehearsalWith({
      momentsType: 'retreat',
      moments: ['Chegada'],
      items: [],
    });
    const several = await rehearsalWith(
      { momentsType: 'mass', moments: ['entrance'], items: [] },
      { otherDates: [{ startsAt: '2027-01-15T22:00:00.000Z', endDate: null, endTime: null }] },
    );
    const convert = ({ id, version }: MinistryEvent) =>
      client.events.convertRehearsal(id, fields, version);

    await expect(convert(free)).rejects.toMatchObject({ message: 'rehearsal-without-moments' });
    await expect(convert(retreat)).rejects.toMatchObject({ message: 'end-date-required' });
    await expect(convert(several)).rejects.toMatchObject({ message: 'rehearsal-has-dates' });
    await expect(convert({ ...retreat, version: 9 })).rejects.toMatchObject({
      message: 'stale-event',
    });
    expect((await client.setlists.get(retreat.id)).draft.momentsType).toBe('retreat');
  });
});
