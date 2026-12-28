import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { describe, expect, it } from 'vitest';
import { ptBR } from '@missa/i18n';
import { hasLyrics, sheetView, songVersions, versionOptions } from './song-versions';

async function detailOf(songId: string) {
  const mock = createMockApiClient();
  mock.controls.signInAs(MOCK_IDS.users.ana);
  return mock.client.songs.get(songId);
}
const listed = async (songId: string) =>
  songVersions(await detailOf(songId)).map(({ songId: id, kind, principal }) => [
    id,
    kind,
    principal,
  ]);

describe('the versions of a song (BR58)', () => {
  it('lists the same songs from any of them, the principal first', async () => {
    const [main, ...versions] = await listed('song-gratitude');

    expect(main).toEqual(['song-gratitude', 'complete', true]);
    expect(versions.map(([id]) => id).sort()).toEqual([
      'song-gratitude-choir',
      'song-gratitude-riff',
      'song-gratitude-simplified',
    ]);
    const fromVersion = await listed('song-gratitude-riff');
    expect(fromVersion[0]).toEqual(['song-gratitude', 'complete', true]);
    expect(fromVersion).toContainEqual(['song-gratitude-riff', 'riff', false]);
    expect(fromVersion).toHaveLength(4);
  });

  it('lists only the song itself when it has no other', async () => {
    expect(await listed(MOCK_IDS.songs.morningLight)).toEqual([
      [MOCK_IDS.songs.morningLight, 'complete', true],
    ]);
  });

  it('shows only the lyrics when asked, if the song has any', async () => {
    const song = await detailOf('song-gratitude');
    const riff = await detailOf('song-gratitude-riff');

    expect(hasLyrics(song)).toBe(true);
    expect(sheetView(song, 'lyrics')).toBe('lyrics');
    expect(hasLyrics(riff)).toBe(false);
    expect(sheetView(riff, 'lyrics')).toBe('sheet');
    expect(sheetView(song, null)).toBe('sheet');
  });

  it('names each version by artist, what it brings and key, and offers the lyrics', async () => {
    const options = versionOptions(await detailOf('song-gratitude'), ptBR);

    expect(options[0]?.label).toMatch(/ · Principal · Tom G$/);
    expect(options.map(({ label }) => label)).toContainEqual(
      expect.stringMatching(/ · Simplificada · Tom G$/),
    );
    expect(options.at(-1)).toEqual({ value: 'lyrics', label: 'Só a letra' });
    const riff = versionOptions(await detailOf('song-gratitude-riff'), ptBR);
    expect(riff.map(({ value }) => value)).not.toContain('lyrics');
  });
});
