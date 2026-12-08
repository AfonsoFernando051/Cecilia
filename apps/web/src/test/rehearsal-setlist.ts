import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { EventType } from '@missa/domain';

export const YOUTUBE = 'https://youtu.be/abcDEF12_-3';
export const SPOTIFY = 'https://open.spotify.com/track/0123456789abcdefABCDEF';

const { events, ministries } = MOCK_IDS;

async function eventOf(mock: MockApiClient, type: EventType): Promise<string> {
  if (type === 'mass') return events.sundayMass;
  if (type === 'rehearsal') return events.rehearsal;
  const created = await mock.client.events.create({
    ministryId: ministries.parish,
    type,
    title: 'Retiro de exemplo',
    startsAt: '2027-01-08T22:00:00.000Z',
    endDate: '2027-01-10',
    endTime: '16:00',
    timezone: 'America/Sao_Paulo',
    location: 'Casa de retiros (fictícia)',
  });
  return created.id;
}

/**
 * Publica três músicas: a primeira com um vídeo, a segunda sem referência e a terceira, uma
 * repetição da primeira, com uma faixa.
 */
export async function publishWithReferences(mock: MockApiClient, type: EventType): Promise<string> {
  const eventId = await eventOf(mock, type);
  const source = (await mock.client.setlists.get(events.sundayMass)).published?.items ?? [];
  const [first, second] = source;
  if (!first || !second) throw new Error('A missa de exemplo precisa de duas músicas');
  const place = type === 'retreat' ? { moment: null, momentName: 'Adoração' } : {};
  const items = [
    { ...first, ...place, itemKey: 'r-1', referenceUrl: YOUTUBE },
    { ...second, ...place, itemKey: 'r-2', referenceUrl: null },
    { ...first, ...place, itemKey: 'r-3', referenceUrl: SPOTIFY },
  ];
  const { draftVersion } = await mock.client.setlists.get(eventId);
  await mock.client.setlists.saveDraft(eventId, { items }, draftVersion);
  await mock.client.setlists.publish(eventId, `rehearsal-${type}`);
  return eventId;
}
