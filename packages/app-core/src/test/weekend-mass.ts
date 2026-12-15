import type { CreateEventInput } from '@missa/api-client';
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { datesOfEvent, type MinistryEvent } from '@missa/domain';

const at = (startsAt: string) => ({ startsAt, endDate: null, endTime: null });

/**
 * A missa de sábado à noite, que é a mesma de domingo de manhã (BR39): cria o evento nas duas
 * datas e as devolve em ordem.
 */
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
