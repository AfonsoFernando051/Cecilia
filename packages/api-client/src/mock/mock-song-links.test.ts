import { beforeEach, describe, expect, it } from 'vitest';
import type { ApiClient } from '../ports';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { songs, users, events } = MOCK_IDS;
const links = {
  youtube: 'https://youtu.be/abcDEF12_-3',
  spotify: 'https://open.spotify.com/track/0123456789abcdefABCDEF',
};
const submission = {
  title: 'Cifra com gravação',
  artists: ['Autor fictício'],
  chordPro: '[G]Letra fictícia',
  originalKey: 'G',
  moments: [],
};

let mock: MockApiClient;
let api: ApiClient;
const signInAs = (userId: string) => mock.controls.signInAs(userId);

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0, now: () => new Date('2026-11-30T12:00:00.000Z') });
  api = mock.client;
  await signInAs(users.ana);
});

describe('links of a song', () => {
  it('keeps the links sent with a new song', async () => {
    const created = await api.songs.submit({ ...submission, links });

    expect((await api.songs.get(created.id)).song.links).toEqual(links);
  });

  it('refuses a submission with a link in the wrong field', async () => {
    const wrong = { youtube: links.spotify, spotify: null };

    await expect(api.songs.submit({ ...submission, links: wrong })).rejects.toMatchObject({
      kind: 'validation',
      message: 'invalid-youtube-link',
    });
  });

  it('lets only a moderator change them, and records it', async () => {
    await expect(api.moderation.setSongLinks(songs.morningLight, links)).rejects.toMatchObject({
      kind: 'forbidden',
    });

    await signInAs(users.carla);
    await api.moderation.setSongLinks(songs.morningLight, links);

    expect((await api.songs.get(songs.morningLight)).song.links).toEqual(links);
    expect((await api.moderation.queue()).history[0]).toMatchObject({
      action: 'links-changed',
      songId: songs.morningLight,
    });
  });

  it('records nothing when the links stay the same', async () => {
    await signInAs(users.carla);

    await api.moderation.setSongLinks(songs.morningLight, { youtube: null, spotify: null });

    expect((await api.moderation.queue()).history).toEqual([]);
  });

  it('delivers the links of each song with the published setlist', async () => {
    await signInAs(users.carla);
    await api.moderation.setSongLinks(songs.morningLight, links);
    await signInAs(users.ana);

    const { manifest } = await api.offline.manifest(events.sundayMass);

    expect(manifest.items[0]?.links).toEqual(links);
    expect(manifest.items[1]?.links).toEqual({ youtube: null, spotify: null });
  });
});
