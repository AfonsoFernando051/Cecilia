/** O mock repete as regras do servidor para o retiro (ADR-025). */
import { beforeEach, describe, expect, it } from 'vitest';
import type { CreateEventInput } from '../ports';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { ministries, events, users } = MOCK_IDS;
let mock: MockApiClient;

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0, now: () => new Date('2026-11-30T12:00:00.000Z') });
  await mock.controls.signInAs(users.ana);
});

const retreat: CreateEventInput = {
  ministryId: ministries.parish,
  type: 'retreat',
  title: 'Retiro de exemplo',
  startsAt: '2027-01-08T22:00:00.000Z',
  endDate: '2027-01-10',
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Casa de retiros (fictícia)',
};

/** Duas músicas publicadas do repertório de demonstração, no momento informado. */
async function songsIn(momentName: string) {
  const published = (await mock.client.setlists.get(events.sundayMass)).published;
  return (published?.items ?? []).slice(0, 2).map((item, index) => ({
    ...item,
    itemKey: `r${index}`,
    moment: null,
    momentName,
  }));
}

describe('retreats in the mock', () => {
  it('creates a retreat with its period and changes the end date', async () => {
    const created = await mock.client.events.create(retreat);

    expect(created).toMatchObject({ type: 'retreat', endDate: '2027-01-10' });

    const changed = await mock.client.events.update(
      created.id,
      { ...retreat, endDate: '2027-01-11' },
      created.version,
    );
    expect(changed.endDate).toBe('2027-01-11');
  });

  it.each([null, '2027-01-07'])('refuses a retreat ending on %s', async (endDate) => {
    await expect(mock.client.events.create({ ...retreat, endDate })).rejects.toMatchObject({
      kind: 'validation',
    });
  });

  it('publishes a moment with several songs and keeps its name in the offline copy', async () => {
    const { id } = await mock.client.events.create(retreat);
    const items = await songsIn('Adoração');

    await mock.client.setlists.saveDraft(id, { items }, 1);
    await mock.client.setlists.publish(id, 'key-1');
    const { manifest } = await mock.client.offline.manifest(id);

    expect(manifest.items.map((item) => item.momentName)).toEqual(['Adoração', 'Adoração']);
  });

  it('refuses free moment names outside a retreat', async () => {
    const items = await songsIn('Adoração');
    const { draftVersion } = await mock.client.setlists.get(events.sundayMass);

    await expect(
      mock.client.setlists.saveDraft(events.sundayMass, { items }, draftVersion),
    ).rejects.toMatchObject({ kind: 'validation', message: 'moment-name-not-allowed' });
  });

  it('keeps the moments without songs in the draft, and out of the publication (BR73)', async () => {
    const event = await mock.client.events.create(retreat);
    const moments = ['Acolhida', 'Envio'];

    const saved = await mock.client.setlists.saveDraft(event.id, { items: [], moments }, 1);

    expect(saved.draft).toEqual({ items: [], moments });
    await expect(mock.client.setlists.publish(event.id, 'key')).rejects.toMatchObject({
      message: 'empty-setlist',
    });
    await expect(
      mock.client.setlists.saveDraft(events.sundayMass, { items: [], moments }, 1),
    ).rejects.toMatchObject({ kind: 'validation', message: 'moment-name-not-allowed' });
  });
});
