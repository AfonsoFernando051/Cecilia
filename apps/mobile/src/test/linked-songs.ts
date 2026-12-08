import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { EventType, SongLinks } from '@missa/domain';

export const YOUTUBE = 'https://youtu.be/abcDEF12_-3';
export const SPOTIFY = 'https://open.spotify.com/track/0123456789abcdefABCDEF';

const { events, ministries, users } = MOCK_IDS;

/** Só a moderação grava os links; depois a sessão volta à coordenação. */
export async function linkSong(mock: MockApiClient, songId: string, links: Partial<SongLinks>) {
  await mock.controls.signInAs(users.carla);
  await mock.client.moderation.setSongLinks(songId, { youtube: null, spotify: null, ...links });
  await mock.controls.signInAs(users.ana);
}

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
 * Repertório em que a primeira música tem vídeo, a segunda não tem link e a terceira tem
 * faixa. Na missa de exemplo ele já está publicado; nos outros eventos é publicado aqui.
 */
export async function setlistWithLinks(mock: MockApiClient, type: EventType): Promise<string> {
  const source = (await mock.client.setlists.get(events.sundayMass)).published?.items ?? [];
  const [first, second, third] = source;
  if (!first || !second || !third) throw new Error('A missa de exemplo precisa de três músicas');
  await linkSong(mock, first.songId, { youtube: YOUTUBE });
  await linkSong(mock, third.songId, { spotify: SPOTIFY });
  const eventId = await eventOf(mock, type);
  if (type === 'mass') return eventId;
  const place = type === 'retreat' ? { moment: null, momentName: 'Adoração' } : {};
  const items = [first, second, third].map((item, index) => ({
    ...item,
    ...place,
    itemKey: `r-${index}`,
  }));
  const { draftVersion } = await mock.client.setlists.get(eventId);
  await mock.client.setlists.saveDraft(eventId, { items }, draftVersion);
  await mock.client.setlists.publish(eventId, `linked-${type}`);
  return eventId;
}
