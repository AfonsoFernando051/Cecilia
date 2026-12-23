import type { CreateEventInput } from '@missa/api-client';
import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { datesOfEvent, type MinistryEvent } from '@missa/domain';
import { TEST_NOW } from './render-app';

const at = (startsAt: string) => ({ startsAt, endDate: null, endTime: null });

/** Um servidor simulado com a Ana dentro, para preparar eventos antes de abrir a tela. */
export async function signedInMock(): Promise<MockApiClient> {
  const mock = createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
  await mock.controls.signInAs(MOCK_IDS.users.ana);
  return mock;
}

/** A missa de sábado à noite, que é a mesma de domingo de manhã (BR39): as duas datas, em ordem. */
export async function weekendMass(
  mock: MockApiClient,
  overrides: Partial<CreateEventInput> = {},
): Promise<readonly [MinistryEvent, MinistryEvent]> {
  const created = await mock.client.events.create({
    ministryId: MOCK_IDS.ministries.parish,
    type: 'mass',
    title: 'Missa do 4º Domingo',
    ...at('2026-12-19T22:00:00.000Z'),
    timezone: 'America/Sao_Paulo',
    location: 'Igreja matriz (fictícia)',
    otherDates: [at('2026-12-20T13:00:00.000Z')],
    ...overrides,
  });
  const [saturday, sunday] = datesOfEvent(
    await mock.client.events.list(created.ministryId),
    created,
  );
  if (!saturday || !sunday) throw new Error('A missa deveria ter duas datas.');
  return [saturday, sunday];
}

/** Publica, pela data indicada, as músicas da missa de domingo da demonstração. */
export async function publishSongsIn(mock: MockApiClient, event: MinistryEvent): Promise<void> {
  const { items } = (await mock.client.setlists.get(MOCK_IDS.events.sundayMass)).draft;
  const { draftVersion } = await mock.client.setlists.get(event.id);
  await mock.client.setlists.saveDraft(event.id, { items }, draftVersion);
  await mock.client.setlists.publish(event.id, `publicar-${event.id}`);
}
