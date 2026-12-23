import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { signedInMock } from './weekend-mass';

/**
 * A missa de toda sexta às 17h (BR42), com as ocorrências em ordem. O servidor simulado marca
 * segunda, 30/11/2026: a primeira sexta é 04/12.
 */
export async function fridayMasses(mock?: MockApiClient) {
  const server = mock ?? (await signedInMock());
  const { recurrence } = await server.client.recurrences.create({
    ministryId: MOCK_IDS.ministries.parish,
    type: 'mass',
    title: 'Missa de sexta',
    location: 'Igreja matriz (fictícia)',
    timezone: 'America/Sao_Paulo',
    startTime: '17:00',
    rule: {
      startsOn: '2026-12-04',
      pattern: { frequency: 'weekly', interval: 1, weekdays: [5] },
      end: { kind: 'never' },
    },
  });
  const occurrences = (await server.client.events.list(MOCK_IDS.ministries.parish)).filter(
    (event) => event.recurrenceId === recurrence.id,
  );
  return { mock: server, recurrence, occurrences };
}
