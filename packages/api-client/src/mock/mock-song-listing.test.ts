/** A busca diz o tom e a revisão publicada, que distinguem cifras de mesmo nome. */
import { describe, expect, it } from 'vitest';
import { createMockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

describe('the published version of each song found', () => {
  it('comes with its original key and revision', async () => {
    const mock = createMockApiClient({ latencyMs: 0 });
    await mock.controls.signInAs(MOCK_IDS.users.ana);

    const found = await mock.client.songs.search({ query: 'vigília', page: 1, pageSize: 5 });
    const [song] = found.items;
    const { latest } = await mock.client.songs.get(song?.id ?? '');

    expect(song?.current).toEqual({ originalKey: latest.originalKey, revision: latest.revision });
  });
});
