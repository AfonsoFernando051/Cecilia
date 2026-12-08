import { demoUsers, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { formatKey, listKeys } from '@missa/chords';

/** O que as telas de músicas mostram e não se traduz: o acervo, as pessoas e os tons. */
export async function songData(mock: MockApiClient): Promise<string[]> {
  const { items } = await mock.client.songs.search({ query: '', page: 1, pageSize: 100 });
  const attributions = await Promise.all(
    Object.values(MOCK_IDS.songs).map((id) =>
      mock.client.songs.get(id).then(
        (detail) => [detail.latest.attribution ?? '', detail.song.title, detail.song.artist],
        () => [],
      ),
    ),
  );
  return [
    ...items.flatMap((song) => [song.title, song.artist]),
    ...attributions.flat(),
    ...demoUsers.map((user) => user.displayName),
    ...[...listKeys('major'), ...listKeys('minor')].map(formatKey),
    'YouTube',
    'Spotify',
  ].filter(Boolean);
}
