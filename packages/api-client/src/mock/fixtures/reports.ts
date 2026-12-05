import type { SongReport } from '@missa/domain';
import { MOCK_IDS } from './ids';

/** Denúncia fictícia para a moderação ter o que analisar na demonstração. */
export const reportFixtures: readonly SongReport[] = [
  {
    id: 'report-example',
    songId: MOCK_IDS.songs.reported,
    reporterId: MOCK_IDS.users.bruno,
    reason: 'Exemplo de denúncia: conferir a autorização desta cifra.',
    createdAt: '2026-11-28T15:00:00.000Z',
    status: 'open',
  },
];
