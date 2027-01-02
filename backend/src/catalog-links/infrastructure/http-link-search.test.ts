import { describe, expect, it, vi } from 'vitest';
import { SearchPaused } from '../application/ports';
import { HttpLinkSearch } from './http-link-search';

const credit = { title: 'Canção', artist: 'Coral Azul' };
const settings = {
  youtubeApiKey: 'yt-secret-key',
  spotify: { clientId: 'sp-id', clientSecret: 'sp-secret' },
};
const json = (body: unknown, init?: ResponseInit) => Response.json(body, init);
const urlOf = (fetcher: ReturnType<typeof vi.fn>, call = 0) => fetcher.mock.calls[call]?.[0] as URL;

describe('availability', () => {
  it('follows the configured keys, each service on its own', () => {
    expect(new HttpLinkSearch({}).available('youtube')).toBe(false);
    expect(new HttpLinkSearch({}).available('spotify')).toBe(false);
    expect(new HttpLinkSearch({ youtubeApiKey: 'k' }).available('youtube')).toBe(true);
    expect(new HttpLinkSearch({ youtubeApiKey: 'k' }).available('spotify')).toBe(false);
    expect(new HttpLinkSearch(settings).available('spotify')).toBe(true);
  });
});

describe('YouTube', () => {
  const item = {
    id: { videoId: 'abcDEF12_-3' },
    snippet: { title: 'T &amp; C', channelTitle: 'Canal' },
  };

  it('searches videos with the key in a header, never in the address', async () => {
    const fetcher = vi.fn(async () => json({ items: [item] }));
    const found = await new HttpLinkSearch(settings, fetcher).youtube(credit);

    expect(found).toEqual([{ videoId: 'abcDEF12_-3', title: 'T &amp; C', channelTitle: 'Canal' }]);
    const url = urlOf(fetcher);
    expect(url.hostname + url.pathname).toBe('www.googleapis.com/youtube/v3/search');
    expect(url.searchParams.get('type')).toBe('video');
    expect(url.searchParams.get('q')).toBe('Canção Coral Azul');
    expect(url.toString()).not.toContain('yt-secret-key');
    expect(fetcher).toHaveBeenCalledWith(
      url,
      expect.objectContaining({
        headers: { 'X-Goog-Api-Key': 'yt-secret-key' },
        redirect: 'error',
      }),
    );
  });

  it('asks to wait until the next day when the quota is gone', async () => {
    const fetcher = vi.fn(async () =>
      json({ error: { errors: [{ reason: 'quotaExceeded' }] } }, { status: 403 }),
    );
    await expect(new HttpLinkSearch(settings, fetcher).youtube(credit)).rejects.toMatchObject({
      name: 'SearchPaused',
      reason: 'quota',
    });
  });

  describe('a 429 that says the daily quota is gone', () => {
    const quota429 = (message: string, headers?: Record<string, string>) =>
      json(
        { error: { code: 429, message, errors: [{ message, reason: 'rateLimitExceeded' }] } },
        { status: 429, ...(headers ? { headers } : {}) },
      );
    const paused = (response: Response) =>
      new HttpLinkSearch(
        settings,
        vi.fn(async () => response),
      );

    it('waits for the next day, as the quota refills then, not for a minute', async () => {
      const message =
        "Quota exceeded for quota metric 'Search Queries' and limit 'Search Queries per day' of service 'youtube.googleapis.com'";

      await expect(paused(quota429(message)).youtube(credit)).rejects.toMatchObject({
        name: 'SearchPaused',
        reason: 'quota',
      });
    });

    it('does the same when asking for the details of a video', async () => {
      const message = "Quota exceeded for quota metric 'Queries' and limit 'Queries per day'";

      await expect(paused(quota429(message)).videoInfo('abcDEF12_-3')).rejects.toMatchObject({
        reason: 'quota',
      });
    });

    it('keeps a short wait when the limit is not a daily one, and honours Retry-After', async () => {
      const message = "Quota exceeded for limit 'Queries per minute per user'";

      await expect(
        paused(quota429(message, { 'Retry-After': '45' })).youtube(credit),
      ).rejects.toMatchObject({ reason: 'rate', seconds: 45 });
    });

    it('keeps a short wait when the body is not the usual error', async () => {
      await expect(
        paused(json({ ok: false }, { status: 429 })).youtube(credit),
      ).rejects.toMatchObject({
        reason: 'rate',
        seconds: 60,
      });
    });
  });

  it('asks to wait for the time of Retry-After on 429, at least a second', async () => {
    const wait = (header: string) =>
      new HttpLinkSearch(
        settings,
        vi.fn(async () => new Response(null, { status: 429, headers: { 'Retry-After': header } })),
      ).youtube(credit);
    await expect(wait('35')).rejects.toMatchObject({ reason: 'rate', seconds: 35 });
    await expect(wait('0')).rejects.toBeInstanceOf(SearchPaused);
    await expect(wait('soon')).rejects.toMatchObject({ reason: 'rate', seconds: 60 });
  });

  it('fails without echoing the key or the response body', async () => {
    const fetcher = vi.fn(async () => json({ error: 'sp-secret yt-secret-key' }, { status: 500 }));
    const failure = await new HttpLinkSearch(settings, fetcher)
      .youtube(credit)
      .catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(Error);
    expect(String((failure as Error).message)).not.toMatch(/secret/);
    expect((failure as Error).message).toContain('500');
  });

  describe('video details', () => {
    const details = (over: Record<string, unknown> = {}) =>
      json({
        items: [
          {
            contentDetails: { duration: 'PT3M25S' },
            status: { privacyStatus: 'public' },
            ...over,
          },
        ],
      });
    const info = (response: Response) =>
      new HttpLinkSearch(
        settings,
        vi.fn(async () => response),
      ).videoInfo('abcDEF12_-3');

    it('reads the duration and whether it plays in Brazil', async () => {
      expect(await info(details())).toEqual({ seconds: 205, available: true });
      expect(await info(details({ contentDetails: { duration: 'PT1H2M3S' } }))).toMatchObject({
        seconds: 3723,
      });
      expect(await info(details({ contentDetails: { duration: 'P1DT1S' } }))).toMatchObject({
        seconds: 86401,
      });
    });

    it('is unavailable when private, blocked in Brazil or not allowed there', async () => {
      const blocked = { duration: 'PT3M', regionRestriction: { blocked: ['BR'] } };
      const elsewhere = { duration: 'PT3M', regionRestriction: { allowed: ['US'] } };
      const allowed = { duration: 'PT3M', regionRestriction: { allowed: ['BR'] } };
      expect((await info(details({ status: { privacyStatus: 'private' } }))).available).toBe(false);
      expect((await info(details({ contentDetails: blocked }))).available).toBe(false);
      expect((await info(details({ contentDetails: elsewhere }))).available).toBe(false);
      expect((await info(details({ contentDetails: allowed }))).available).toBe(true);
    });

    it('counts a missing video as unavailable', async () => {
      expect(await info(json({ items: [] }))).toEqual({ seconds: 0, available: false });
      expect(await info(new Response(null, { status: 404 }))).toEqual({
        seconds: 0,
        available: false,
      });
    });
  });
});

describe('Spotify', () => {
  const token = () => json({ access_token: 'tok', expires_in: 3600 });
  const track = {
    name: 'Canção',
    artists: [{ name: 'Coral Azul' }, { name: 'Outro' }],
    external_urls: { spotify: 'https://open.spotify.com/track/1234567890123456789012' },
  };

  it('authenticates with the client credentials, reuses the token and maps the tracks', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(token())
      .mockImplementation(async () =>
        json({ tracks: { items: [track, { ...track, external_urls: {} }] } }),
      );
    const search = new HttpLinkSearch(settings, fetcher);

    const found = await search.spotify(credit);
    await search.spotify(credit);

    expect(found).toEqual([
      { name: 'Canção', artists: ['Coral Azul', 'Outro'], url: track.external_urls.spotify },
      { name: 'Canção', artists: ['Coral Azul', 'Outro'], url: null },
    ]);
    expect(fetcher).toHaveBeenCalledTimes(3);
    const [tokenUrl, tokenInit] = fetcher.mock.calls[0] as [string, RequestInit];
    expect(tokenUrl).toBe('https://accounts.spotify.com/api/token');
    expect(tokenInit.headers).toEqual({
      Authorization: 'Basic ' + Buffer.from('sp-id:sp-secret').toString('base64'),
    });
    expect(fetcher.mock.calls[1]?.[1]).toMatchObject({ headers: { Authorization: 'Bearer tok' } });
  });

  it('asks for a new token shortly before the old one expires', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const fetcher = vi.fn(async (url: string | URL | Request) =>
        String(url).includes('/api/token') ? token() : json({ tracks: { items: [] } }),
      );
      const search = new HttpLinkSearch(settings, fetcher);
      await search.spotify(credit);
      vi.advanceTimersByTime((3600 - 31) * 1000);
      await search.spotify(credit);
      expect(fetcher).toHaveBeenCalledTimes(3);
      vi.advanceTimersByTime(2 * 1000);
      await search.spotify(credit);
      expect(fetcher).toHaveBeenCalledTimes(5);
    } finally {
      vi.useRealTimers();
    }
  });

  it('searches by title and first credited name, within the limit of the service', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(token())
      .mockImplementation(async () => json({ tracks: { items: [] } }));
    const search = new HttpLinkSearch(settings, fetcher);

    await search.spotify({ title: 'Teste', artist: 'Autor A / Autor B' });
    await search.spotify({ title: 'T'.repeat(300), artist: 'Autor A' });

    const query = (call: number) => urlOf(fetcher, call).searchParams.get('q');
    expect(query(1)).toBe('Teste Autor A');
    expect(query(2)).toHaveLength(250);
    expect(urlOf(fetcher, 1).searchParams.get('market')).toBe('BR');
  });

  it('asks to wait on 429 and refuses to guess when authentication fails', async () => {
    const limited = vi
      .fn()
      .mockResolvedValueOnce(token())
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '35' } }));
    await expect(new HttpLinkSearch(settings, limited).spotify(credit)).rejects.toMatchObject({
      reason: 'rate',
      seconds: 35,
    });

    const refused = vi.fn(async () => new Response('sp-secret', { status: 401 }));
    const failure = await new HttpLinkSearch(settings, refused)
      .spotify(credit)
      .catch((e: unknown) => e);
    expect(String((failure as Error).message)).not.toMatch(/secret/);
  });
});

describe('the description of a video', () => {
  const snippet = { title: 'T & C', channelTitle: 'Canal', description: 'LETRA E CIFRA\nG' };

  it('comes from the official API, by the id of the video', async () => {
    const fetcher = vi.fn(async () => json({ items: [{ snippet }] }));

    expect(await new HttpLinkSearch(settings, fetcher).describe('abcDEF12_-3')).toEqual(snippet);
    const url = urlOf(fetcher);
    expect(url.hostname + url.pathname).toBe('www.googleapis.com/youtube/v3/videos');
    expect(url.searchParams.get('part')).toBe('snippet');
    expect(url.searchParams.get('id')).toBe('abcDEF12_-3');
    expect(url.toString()).not.toContain('yt-secret-key');
  });

  it('is null when the video is private or does not exist', async () => {
    const fetcher = vi.fn(async () => json({ items: [] }));
    expect(await new HttpLinkSearch(settings, fetcher).describe('abcDEF12_-3')).toBeNull();
  });
});
