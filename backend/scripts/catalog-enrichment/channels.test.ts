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
const catalog = [song, priest, { title: 'Mais Uma', artist: 'Padre Exemplo' }, duet];
function fakeApi() {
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
            upload('bbbbbbbbbbb', 'Nada', 'x'),
          ]
        : [upload('ccccccccccc', 'Padre Exemplo - Outra', 'Paulinas-COMEP')],
    );
  return { api, channels, uploads };
}
afterEach(() => vi.unstubAllGlobals());

describe('official channel uploads', () => {
  it('looks up publishers first, then performers by number of songs, and lists matching channels', async () => {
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
