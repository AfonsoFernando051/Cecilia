import { afterEach, expect, it, vi } from 'vitest';
import { RecordingSearch } from './providers';
const credit = { title: 'Teste', artist: 'Coral' };
afterEach(() => vi.unstubAllGlobals());
it('recognizes YouTube quota and limits searches to videos', async () => {
  const fetcher = vi.fn(async () =>
    Response.json({ error: { errors: [{ reason: 'quotaExceeded' }] } }, { status: 403 }),
  );
  vi.stubGlobal('fetch', fetcher);
  await expect(
    new RecordingSearch({ YOUTUBE_API_KEY: 'fake' }).youtube(credit),
  ).rejects.toMatchObject({ reason: 'quota' });
  expect(fetcher).toHaveBeenCalledWith(
    expect.objectContaining({ hostname: 'www.googleapis.com', pathname: '/youtube/v3/search' }),
    expect.objectContaining({ headers: { 'X-Goog-Api-Key': 'fake' } }),
  );
});
it('uses Spotify client credentials, reuses the token and observes Retry-After', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ access_token: 'test-token', expires_in: 3600 }))
    .mockResolvedValueOnce(Response.json({ tracks: { items: [] } }))
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '35' } }));
  vi.stubGlobal('fetch', fetcher);
  const api = new RecordingSearch({ SPOTIFY_CLIENT_ID: 'fake', SPOTIFY_CLIENT_SECRET: 'test' });
  expect(await api.spotify(credit)).toEqual([]);
  await expect(api.spotify(credit)).rejects.toMatchObject({ reason: 'rate', seconds: 35 });
  expect(fetcher).toHaveBeenCalledTimes(3);
});
it('searches Spotify by title and first credited name, within the query limit', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ access_token: 'test-token', expires_in: 3600 }))
    .mockImplementation(async () => Response.json({ tracks: { items: [] } }));
  vi.stubGlobal('fetch', fetcher);
  const api = new RecordingSearch({ SPOTIFY_CLIENT_ID: 'fake', SPOTIFY_CLIENT_SECRET: 'test' });
  await api.spotify({ title: 'Teste', artist: 'Autor A / Autor B' });
  await api.spotify({ title: 'T'.repeat(300), artist: 'Autor A' });
  const queries = fetcher.mock.calls.slice(1).map(([url]) => (url as URL).searchParams.get('q'));
  expect(queries[0]).toBe('Teste Autor A');
  expect(queries[1]).toHaveLength(250);
});
