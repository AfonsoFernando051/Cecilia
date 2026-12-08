import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { eventData } from './event-data';

/** O que as telas de ministério e moderação mostram e não se traduz. */
export async function ministryData(mock: MockApiClient): Promise<string[]> {
  // Guardado antes: a fila só responde a quem modera.
  const queue = await mock.client.moderation.queue().catch(() => null);
  const cases = await Promise.all(
    Object.values(MOCK_IDS.songs).map((id) => mock.client.moderation.get(id).catch(() => null)),
  );
  const ministries = await mock.client.ministries.listMine();
  const details = await Promise.all(
    ministries.map((summary) => mock.client.ministries.get(summary.ministry.id)),
  );
  return [
    ...(await eventData(mock)),
    ...details.flatMap((detail) => detail.roles.map((role) => role.name)),
    ...(queue?.reports.map((entry) => entry.report.reason) ?? []),
    ...(queue?.history.flatMap((entry) => [entry.note, entry.songTitle]) ?? []),
    ...cases.flatMap((found) =>
      found
        ? [
            found.song.title,
            found.song.artist,
            found.rights?.grantor ?? '',
            found.rights?.evidence ?? '',
            found.rights?.attribution ?? '',
            ...found.reports.map((entry) => entry.report.reason),
          ]
        : [],
    ),
    // Nomes que os testes digitam.
    'Conferido',
    'youtu.be/abcDEF',
    'abc',
  ].filter(Boolean);
}
