import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { describe, expect, it } from 'vitest';
import { publishedSheet, sheetViews, shownSheet, songSheets, startingSheet } from './song-sheets';

const VIGIL = 'song-vigil-path';

async function detailOf(songId: string) {
  const mock = createMockApiClient();
  mock.controls.signInAs(MOCK_IDS.users.ana);
  return mock.client.songs.get(songId);
}

describe('the sheets of a song (BR58)', () => {
  it('offers each kind in use and the lyrics, the complete one first', async () => {
    expect(sheetViews(await detailOf(VIGIL))).toEqual(['complete', 'simplified', 'riff', 'lyrics']);
    expect(sheetViews(await detailOf(MOCK_IDS.songs.morningLight))).toEqual(['complete', 'lyrics']);
  });

  it('offers no lyrics for a song that has none', async () => {
    const detail = await detailOf(VIGIL);
    const instrumental = { ...detail, latest: { ...detail.latest, chordPro: '[D] [A] [D]' } };

    expect(sheetViews(instrumental)).not.toContain('lyrics');
    expect(shownSheet(instrumental, 'lyrics').view).toBe('complete');
  });

  it('shows the sheet asked for, or the complete one when the song does not have it', async () => {
    const detail = await detailOf(VIGIL);

    expect(shownSheet(detail, 'simplified').version.originalKey).toBe('C');
    expect(shownSheet(detail, 'lyrics')).toEqual({
      view: 'lyrics',
      version: detail.latest,
      lyricsOnly: true,
    });
    for (const unknown of [null, undefined, 'bass']) {
      expect(shownSheet(detail, unknown).view).toBe('complete');
    }
  });

  it('finds the version a setlist keeps, of any kind and even an older one', async () => {
    const vigil = await detailOf(VIGIL);
    const light = await detailOf(MOCK_IDS.songs.morningLight);

    expect(publishedSheet(vigil, `${VIGIL}-simplified`)?.kind).toBe('simplified');
    expect(publishedSheet(light, light.versions[0]?.id ?? '')?.revision).toBe(1);
    expect(publishedSheet(vigil, 'outra')).toBeUndefined();
  });

  it('starts a proposal from the sheet in use of that kind', async () => {
    const detail = await detailOf(VIGIL);

    expect(startingSheet(detail, 'simplified').originalKey).toBe('C');
    expect(startingSheet(detail, 'riff').chordPro).toBe(songSheets(detail)[2]?.chordPro);
  });

  it('starts the first simplified from the complete one, and the first riff blank', async () => {
    const detail = await detailOf(MOCK_IDS.songs.morningLight);

    expect(startingSheet(detail, 'simplified').chordPro).toBe(detail.latest.chordPro);
    expect(startingSheet(detail, 'riff')).toEqual({
      originalKey: 'G',
      chordPro: '',
      melodyLowest: null,
      melodyHighest: null,
    });
  });
});
