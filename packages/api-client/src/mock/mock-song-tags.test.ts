import { beforeEach, describe, expect, it } from 'vitest';
import { createMockApiClient, MOCK_IDS, type MockApiClient } from './index';

const { songs, users } = MOCK_IDS;
const tags = { moments: ['communion'], seasons: ['lent'], themes: ['our_lady'] } as const;

describe('moments, seasons and categories in the demonstration', () => {
  let mock: MockApiClient;

  beforeEach(async () => {
    mock = createMockApiClient({
      latencyMs: 0,
      describeTags: ({ moments, seasons, themes }) =>
        `${moments.join()}|${seasons.join()}|${themes.join()}`,
    });
    await mock.controls.signInAs(users.carla);
  });

  it('are replaced by a moderator, and the change is recorded', async () => {
    await mock.client.moderation.setSongTags(songs.morningLight, tags);

    expect((await mock.client.songs.get(songs.morningLight)).song.tags).toMatchObject(tags);
    expect((await mock.client.moderation.queue()).history[0]).toMatchObject({
      action: 'tags-changed',
      note: 'communion|lent|our_lady',
    });
  });

  it('record nothing when they stay the same', async () => {
    await mock.client.moderation.setSongTags(songs.morningLight, {
      moments: ['entrance'],
      seasons: [],
      themes: ['mass', 'animation'],
    });

    expect((await mock.client.moderation.queue()).history).toEqual([]);
  });

  it('cannot be changed by who is not a moderator', async () => {
    await mock.controls.signInAs(users.ana);

    await expect(
      mock.client.moderation.setSongTags(songs.morningLight, tags),
    ).rejects.toMatchObject({ kind: 'forbidden' });
  });
});
