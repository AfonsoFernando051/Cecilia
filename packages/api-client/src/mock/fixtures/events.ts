import type { MinistryEvent, SetlistItem } from '@missa/domain';
import { MOCK_IDS } from './ids';

const { ministries, events } = MOCK_IDS;
const TIMEZONE = 'America/Sao_Paulo';

export const eventFixtures: readonly MinistryEvent[] = [
  {
    id: events.rehearsal,
    ministryId: ministries.parish,
    type: 'rehearsal',
    title: 'Ensaio geral',
    startsAt: '2026-12-03T22:00:00.000Z',
    endDate: null,
    endTime: null,
    timezone: TIMEZONE,
    location: 'Salão paroquial (fictício)',
    status: 'scheduled',
    version: 1,
  },
  {
    id: events.sundayMass,
    ministryId: ministries.parish,
    type: 'mass',
    title: 'Missa das 10h',
    startsAt: '2026-12-06T13:00:00.000Z',
    endDate: null,
    endTime: null,
    timezone: TIMEZONE,
    location: 'Igreja matriz (fictícia)',
    status: 'scheduled',
    version: 1,
  },
  {
    id: events.cancelledMass,
    ministryId: ministries.parish,
    type: 'mass',
    title: 'Missa da noite',
    startsAt: '2026-12-08T22:00:00.000Z',
    endDate: null,
    endTime: null,
    timezone: TIMEZONE,
    location: 'Capela (fictícia)',
    status: 'cancelled',
    version: 1,
  },
  {
    id: events.nextSundayMass,
    ministryId: ministries.parish,
    type: 'mass',
    title: 'Missa das 10h',
    startsAt: '2026-12-13T13:00:00.000Z',
    endDate: null,
    endTime: null,
    timezone: TIMEZONE,
    location: 'Igreja matriz (fictícia)',
    status: 'scheduled',
    version: 1,
  },
  {
    id: events.youthMass,
    ministryId: ministries.youth,
    type: 'mass',
    title: 'Missa jovem',
    startsAt: '2026-12-12T22:00:00.000Z',
    endDate: null,
    endTime: null,
    timezone: TIMEZONE,
    location: 'Capela do bairro (fictícia)',
    status: 'scheduled',
    version: 1,
  },
];

const item = (
  itemKey: string,
  songId: string,
  moment: SetlistItem['moment'],
  eventKey: string,
  revision = 1,
): SetlistItem => ({
  itemKey,
  songId,
  songVersionId: `${songId}-v${revision}`,
  moment,
  momentName: null,
  eventKey,
  referenceUrl: null,
});

const sundayPublished: readonly SetlistItem[] = [
  item('sm-1', MOCK_IDS.songs.morningLight, 'entrance', 'G', 2),
  item('sm-2', 'song-mercy', 'penitential', 'Am'),
  item('sm-3', 'song-acclamation', 'gospel_acclamation', 'A'),
  item('sm-4', 'song-bread-wine', 'offertory', 'E'),
  item('sm-5', 'song-holy', 'holy', 'C'),
  item('sm-6', 'song-lamb', 'lamb_of_god', 'Am'),
  item('sm-7', 'song-serene-communion', 'communion', 'D'),
  item('sm-8', 'song-sending', 'final', 'A'),
];

export interface SetlistFixture {
  readonly eventId: string;
  readonly draft: readonly SetlistItem[];
  readonly published: readonly SetlistItem[] | null;
}

export const setlistFixtures: readonly SetlistFixture[] = [
  {
    eventId: events.sundayMass,
    published: sundayPublished,
    // Rascunho com uma mudança ainda não publicada: comunhão em E.
    draft: sundayPublished.map((i) => (i.itemKey === 'sm-7' ? { ...i, eventKey: 'E' } : i)),
  },
  {
    eventId: events.nextSundayMass,
    published: null,
    draft: [
      item('ns-1', 'song-vigil-path', 'entrance', 'D'),
      item('ns-2', 'song-presence', 'communion', 'Eb'),
    ],
  },
  {
    eventId: events.youthMass,
    published: [
      item('ym-1', 'song-gathered-table', 'entrance', 'C'),
      item('ym-2', 'song-gratitude', 'thanksgiving', 'G'),
    ],
    draft: [
      item('ym-1', 'song-gathered-table', 'entrance', 'C'),
      item('ym-2', 'song-gratitude', 'thanksgiving', 'G'),
    ],
  },
  { eventId: events.rehearsal, published: null, draft: [] },
];
