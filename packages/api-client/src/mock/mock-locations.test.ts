/** O mock repete o comportamento do servidor para o cadastro de locais (ADR-011). */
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

const api = () => mock.client.events;
const names = async (ministryId: string, search = '') =>
  (await api().suggestLocations(ministryId, search)).map((location) => location.name);

const eventAt = (location: string, ministryId: string = ministries.parish): CreateEventInput => ({
  ministryId,
  type: 'mass',
  title: 'Missa',
  startsAt: '2027-01-10T13:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location,
});

describe('places in the mock', () => {
  it('suggests the places of the demonstration events, ignoring case and accents', async () => {
    expect(await names(ministries.parish, 'SALAO')).toEqual(['Salão paroquial (fictício)']);
  });

  it('records a new place when the event is saved and suggests it next', async () => {
    expect(await names(ministries.parish, 'santa')).toEqual([]);

    await api().create(eventAt('  Capela Santa Luzia '));

    expect(await names(ministries.parish, 'santa')).toEqual(['Capela Santa Luzia']);
  });

  it('reuses a known place with its own name, whatever the typing', async () => {
    const first = await api().create(eventAt('Capela Santa Luzia'));

    const again = await api().create(eventAt('capela   santa luzia'));

    expect(again.location).toBe(first.location);
    expect(await names(ministries.parish, 'santa')).toEqual(['Capela Santa Luzia']);
  });

  it('records nothing when the event is not saved', async () => {
    await expect(api().create({ ...eventAt('Local solto'), title: ' ' })).rejects.toMatchObject({
      kind: 'validation',
    });
    await expect(api().update(events.sundayMass, eventAt('Local solto'), 99)).rejects.toMatchObject(
      { kind: 'conflict' },
    );

    expect(await names(ministries.parish, 'solto')).toEqual([]);
  });

  it('moves only the edited event and drops places no event uses', async () => {
    const first = await api().create(eventAt('Matirz'));

    await api().update(first.id, eventAt('Matriz'), first.version);

    expect(await names(ministries.parish, 'mati')).toEqual([]);
    expect(await names(ministries.parish, 'matr')).toEqual(['Matriz', 'Igreja matriz (fictícia)']);
    expect((await api().get(events.sundayMass)).location).toBe('Igreja matriz (fictícia)');
  });

  it('keeps each ministry’s places to itself', async () => {
    expect(await names(ministries.parish, 'bairro')).toEqual([]);
    // Ana só toca no coral jovem: não consulta os locais dele.
    await expect(names(ministries.youth)).rejects.toMatchObject({ kind: 'forbidden' });

    await mock.controls.signInAs(users.carla);

    expect(await names(ministries.youth)).toEqual(['Capela do bairro (fictícia)']);
  });

  it('offers them only to those who manage events', async () => {
    await mock.controls.signInAs(users.bruno);

    await expect(api().suggestLocations(ministries.parish, '')).rejects.toMatchObject({
      kind: 'forbidden',
    });
  });

  it('returns at most 8 suggestions', async () => {
    for (let number = 1; number <= 9; number += 1) await api().create(eventAt(`Sala ${number}`));

    expect(await names(ministries.parish, 'sala ')).toHaveLength(8);
  });
});
