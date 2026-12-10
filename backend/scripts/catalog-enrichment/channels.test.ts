import { describe, expect, it, vi, afterEach } from 'vitest';
import { collectUploads } from './channels';
import { SearchJournal } from './journal';
import { RecordingSearch, SearchPaused } from './providers';

const upload = (videoId: string, title: string, channelTitle: string) => ({
  id: { videoId },
  snippet: { title, channelTitle },
});
const song = { title: 'Canção', artist: 'Coral Azul' };
const priest = { title: 'Outra', artist: 'Pe. Exemplo' };
const duet = { title: 'Parceria', artist: 'Coral Azul / Coral Verde' };
const lonely = { title: 'Sozinha', artist: 'Coral Raro' };
const also = (artist: string, ...titles: string[]) => titles.map((title) => ({ title, artist }));
const catalog = [
  song,
  ...also('Coral Azul', 'Segunda', 'Terceira'),
  priest,
  ...also('Padre Exemplo', 'Mais Uma', 'E Outra', 'Ainda'),
  duet,
  lonely,
];
const official = { subscribers: 5000, music: true };
function fakeApi(profiles: Record<string, { subscribers: number; music: boolean }> = {}) {
  const api = new RecordingSearch({ YOUTUBE_API_KEY: 'fake' });
  const channels = vi.spyOn(api, 'channels').mockImplementation(async (name) =>
    name === 'coral azul'
      ? [
          { id: 'azul', title: 'Coral Azul Oficial' },
          { id: 'fas', title: 'Fãs do Coral Azul' },
        ]
      : name === 'Paulinas-COMEP'
        ? [{ id: 'paulinas', title: 'Paulinas-COMEP' }]
        : [],
  );
  const uploads = vi
    .spyOn(api, 'uploads')
    .mockImplementation(async (id) =>
      id === 'azul'
        ? [
            upload('aaaaaaaaaaa', 'Canção', 'Coral Azul Oficial'),
            upload('bbbbbbbbbbb', 'Segunda', 'Coral Azul Oficial'),
            upload('ddddddddddd', 'Terceira', 'Coral Azul Oficial'),
          ]
        : [upload('ccccccccccc', 'Padre Exemplo - Outra', 'Paulinas-COMEP')],
    );
  vi.spyOn(api, 'profile').mockImplementation(async (id) => profiles[id] ?? official);
  vi.spyOn(api, 'channelByHandle').mockResolvedValue([]);
  return { api, channels, uploads };
}
const idsFor = async (profile: { subscribers: number; music: boolean }, songs = catalog) => {
  const { api } = fakeApi({ azul: profile });
  const found = await collectUploads(songs, new SearchJournal(':memory:'), api);
  return found.videosFor(song).map((v) => v.id.videoId);
};
afterEach(() => vi.unstubAllGlobals());

describe('official channel uploads', () => {
  it('looks up publishers, then performers with three songs or more, by number of songs', async () => {
    const { api, channels, uploads } = fakeApi();
    const found = await collectUploads(catalog, new SearchJournal(':memory:'), api);
    expect(channels.mock.calls.map(([name]) => name)).toEqual([
      'Paulinas-COMEP',
      'Música Canção Nova',
      'padre exemplo',
      'coral azul',
    ]);
    expect(uploads.mock.calls.map(([id]) => id)).toEqual(['paulinas', 'azul']);
    expect(found.videosFor(song).map((v) => v.id.videoId)).toEqual(['aaaaaaaaaaa']);
    expect(found.videosFor(priest).map((v) => v.id.videoId)).toEqual(['ccccccccccc']);
    expect(found.videosFor(duet)).toEqual([]);
    expect(found.hasChannel(song)).toBe(true);
    expect(found.hasChannel(priest)).toBe(false);
  });
  it('ignores homonym and fan channels: a small audience, or no sign of this music', async () => {
    expect(await idsFor({ subscribers: 999, music: true })).toEqual([]);
    expect(
      await idsFor({ subscribers: 5000, music: false }, [song, duet, ...catalog.slice(3)]),
    ).toEqual([]);
    expect(await idsFor({ subscribers: 5000, music: true })).toEqual(['aaaaaaaaaaa']);
  });
  it('trusts a large channel without a music label when it holds three of the songs', async () => {
    expect(await idsFor({ subscribers: 5000, music: false })).toEqual(['aaaaaaaaaaa']);
  });
  it('tries the handle first and searches only when it does not lead to the artist', async () => {
    const { api, channels } = fakeApi();
    const handles = vi
      .spyOn(api, 'channelByHandle')
      .mockImplementation(async (handle) =>
        handle === 'coralazuloficial'
          ? [{ id: 'azul', title: 'Coral Azul Oficial' }]
          : handle === 'padreexemplo'
            ? [{ id: 'outro', title: 'Outra Pessoa' }]
            : [],
      );
    const found = await collectUploads(catalog, new SearchJournal(':memory:'), api);
    expect(handles.mock.calls.map(([handle]) => handle)).toEqual([
      'padreexemplo',
      'padreexemplooficial',
      'coralazul',
      'coralazuloficial',
    ]);
    expect(channels.mock.calls.map(([name]) => name)).not.toContain('coral azul');
    expect(channels.mock.calls.map(([name]) => name)).toContain('padre exemplo');
    expect(found.videosFor(song)).toHaveLength(1);
  });
  it('keeps the channels an earlier search found when the handle leads elsewhere', async () => {
    const { api } = fakeApi();
    vi.spyOn(api, 'channelByHandle').mockImplementation(async (handle) =>
      handle === 'coralazul' ? [{ id: 'segundo', title: 'Coral Azul' }] : [],
    );
    const journal = new SearchJournal(':memory:');
    await journal.lookup('youtube-channel', { title: '', artist: 'coral azul' }, async () => [
      { id: 'azul', title: 'Coral Azul Oficial' },
    ]);
    const found = await collectUploads(catalog, journal, api);
    expect(found.videosFor(song).map((v) => v.id.videoId)).toContain('aaaaaaaaaaa');
  });
  it('reads what it has already listed without any API', async () => {
    const { api } = fakeApi();
    const journal = new SearchJournal(':memory:');
    await collectUploads(catalog, journal, api);
    const cached = await collectUploads(catalog, journal);
    expect(cached.videosFor(song)).toHaveLength(1);
  });
  it('counts channel lookups against the daily search budget', async () => {
    const { api, channels } = fakeApi();
    const found = await collectUploads(catalog, new SearchJournal(':memory:', Date.now, 1), api);
    expect(channels).toHaveBeenCalledTimes(1);
    expect(found.pending).toBe(3);
  });
});

describe('YouTube channel API', () => {
  it('reads the audience and whether YouTube labels the channel as music', async () => {
    const fetcher = vi.fn(async () =>
      Response.json({
        items: [
          {
            statistics: { subscriberCount: '1200' },
            topicDetails: { topicCategories: ['https://en.wikipedia.org/wiki/Christian_music'] },
          },
        ],
      }),
    );
    vi.stubGlobal('fetch', fetcher);
    expect(await new RecordingSearch({ YOUTUBE_API_KEY: 'fake' }).profile('UC1')).toEqual({
      subscribers: 1200,
      music: true,
    });
  });
  it('searches channels and keeps their ids and titles', async () => {
    const fetcher = vi.fn(async () =>
      Response.json({ items: [{ id: { channelId: 'UC1' }, snippet: { title: 'Coral' } }] }),
    );
    vi.stubGlobal('fetch', fetcher);
    expect(await new RecordingSearch({ YOUTUBE_API_KEY: 'fake' }).channels('coral')).toEqual([
      { id: 'UC1', title: 'Coral' },
    ]);
  });
  it('follows every page of the uploads playlist', async () => {
    const page = (videoId: string, nextPageToken?: string) =>
      Response.json({
        nextPageToken,
        items: [{ snippet: { title: 'T', channelTitle: 'C', resourceId: { videoId } } }],
      });
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ items: [{ contentDetails: { relatedPlaylists: { uploads: 'UU1' } } }] }),
      )
      .mockResolvedValueOnce(page('aaaaaaaaaaa', 'next'))
      .mockResolvedValueOnce(page('bbbbbbbbbbb'));
    vi.stubGlobal('fetch', fetcher);
    expect(await new RecordingSearch({ YOUTUBE_API_KEY: 'fake' }).uploads('UC1')).toEqual([
      upload('aaaaaaaaaaa', 'T', 'C'),
      upload('bbbbbbbbbbb', 'T', 'C'),
    ]);
  });
  it('treats a channel without a listable playlist as empty and recognizes the quota', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ items: [{ contentDetails: { relatedPlaylists: { uploads: 'UU1' } } }] }),
      )
      .mockResolvedValueOnce(Response.json({ error: { errors: [] } }, { status: 404 }))
      .mockResolvedValueOnce(
        Response.json({ error: { errors: [{ reason: 'quotaExceeded' }] } }, { status: 403 }),
      );
    vi.stubGlobal('fetch', fetcher);
    const api = new RecordingSearch({ YOUTUBE_API_KEY: 'fake' });
    expect(await api.uploads('UC1')).toEqual([]);
    await expect(api.channels('coral')).rejects.toBeInstanceOf(SearchPaused);
  });
});
