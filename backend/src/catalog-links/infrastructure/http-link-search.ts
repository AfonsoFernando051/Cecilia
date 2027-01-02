import { z } from 'zod';
import type { LinkSearchSettings } from '../../config';
import {
  SearchPaused,
  type LinkSearch,
  type VideoDescription,
  type VideoInfo,
} from '../application/ports';
import type {
  Credit,
  LinkProvider,
  SpotifyCandidate,
  YoutubeCandidate,
} from '../application/recording-match';

const TIMEOUT_MS = 20_000;
const YOUTUBE = 'https://www.googleapis.com/youtube/v3/';
const SPOTIFY_TOKEN = 'https://accounts.spotify.com/api/token';
const SPOTIFY_SEARCH = 'https://api.spotify.com/v1/search';
/** O Spotify recusa consultas com mais de 250 caracteres. */
const SPOTIFY_QUERY_LIMIT = 250;
const QUOTA_REASONS = ['quotaExceeded', 'dailyLimitExceeded'];

const youtubeSearch = z.object({
  items: z.array(
    z.object({
      id: z.object({ videoId: z.string() }),
      snippet: z.object({ title: z.string(), channelTitle: z.string() }),
    }),
  ),
});
const youtubeError = z.object({
  error: z.object({
    message: z.string().optional(),
    errors: z.array(z.object({ reason: z.string() })).default([]),
  }),
});
const youtubeVideos = z.object({
  items: z
    .array(
      z.object({
        contentDetails: z.object({
          duration: z.string(),
          regionRestriction: z
            .object({
              allowed: z.array(z.string()).optional(),
              blocked: z.array(z.string()).optional(),
            })
            .optional(),
        }),
        status: z.object({ privacyStatus: z.string() }),
      }),
    )
    .default([]),
});
const youtubeDescriptions = z.object({
  items: z
    .array(
      z.object({
        snippet: z.object({
          title: z.string(),
          channelTitle: z.string(),
          description: z.string(),
        }),
      }),
    )
    .default([]),
});
const spotifyToken = z.object({ access_token: z.string(), expires_in: z.number() });
const spotifySearch = z.object({
  tracks: z.object({
    items: z.array(
      z.object({
        name: z.string(),
        artists: z.array(z.object({ name: z.string() })),
        external_urls: z.object({ spotify: z.string().optional() }),
      }),
    ),
  }),
});

type Fetcher = typeof fetch;

/** Duração ISO 8601 (`PT3M25S`) em segundos. */
function secondsOf(duration: string): number {
  const [, days, hours, minutes, seconds] =
    /P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?/.exec(duration) ?? [];
  return (
    Number(days ?? 0) * 86_400 +
    Number(hours ?? 0) * 3_600 +
    Number(minutes ?? 0) * 60 +
    Number(seconds ?? 0)
  );
}

/**
 * As APIs oficiais do YouTube e do Spotify (ADR-032). As chaves vão em cabeçalhos, nunca no
 * endereço, e nenhuma mensagem de erro leva chave nem corpo de resposta.
 */
export class HttpLinkSearch implements LinkSearch {
  private token = '';
  private tokenExpiresAt = 0;

  constructor(
    private readonly settings: LinkSearchSettings,
    // Resolvido a cada chamada, para os testes poderem trocar o `fetch` global.
    private readonly fetcher: Fetcher = (...args) => fetch(...args),
  ) {}

  available(provider: LinkProvider): boolean {
    return provider === 'youtube' ? !!this.settings.youtubeApiKey : !!this.settings.spotify;
  }

  async youtube(credit: Credit): Promise<YoutubeCandidate[]> {
    const body = await this.youtubeGet('search', {
      part: 'snippet',
      type: 'video',
      maxResults: '10',
      q: credit.title + ' ' + credit.artist,
    });
    if (!body) return [];
    return youtubeSearch.parse(body).items.map(({ id, snippet }) => ({
      videoId: id.videoId,
      title: snippet.title,
      channelTitle: snippet.channelTitle,
    }));
  }

  /** Duração e se o vídeo é público e toca no Brasil; inexistente conta como indisponível. */
  async videoInfo(videoId: string): Promise<VideoInfo> {
    const body = await this.youtubeGet('videos', { part: 'contentDetails,status', id: videoId });
    const [found] = youtubeVideos.parse(body ?? {}).items;
    if (!found) return { seconds: 0, available: false };
    const { duration, regionRestriction: region } = found.contentDetails;
    return {
      seconds: secondsOf(duration),
      available:
        found.status.privacyStatus === 'public' &&
        !region?.blocked?.includes('BR') &&
        (region?.allowed?.includes('BR') ?? true),
    };
  }

  /** O texto de um vídeo, para a importação de músicas (BR89); `null` se privado ou inexistente. */
  async describe(videoId: string): Promise<VideoDescription | null> {
    const body = await this.youtubeGet('videos', { part: 'snippet', id: videoId });
    return youtubeDescriptions.parse(body ?? {}).items[0]?.snippet ?? null;
  }

  async spotify(credit: Credit): Promise<SpotifyCandidate[]> {
    const url = new URL(SPOTIFY_SEARCH);
    url.search = new URLSearchParams({
      type: 'track',
      market: 'BR',
      limit: '10',
      // Com todos os compositores a busca volta vazia: só o primeiro nome entra.
      q: (credit.title + ' ' + (credit.artist.split(/[/;]/)[0] ?? '').trim()).slice(
        0,
        SPOTIFY_QUERY_LIMIT,
      ),
    }).toString();
    const response = await this.request(url, {
      headers: { Authorization: 'Bearer ' + (await this.accessToken()) },
    });
    if (!response.ok) throw new Error(`Spotify search failed: HTTP ${response.status}`);
    return spotifySearch.parse(await response.json()).tracks.items.map((track) => ({
      name: track.name,
      artists: track.artists.map(({ name }) => name),
      url: track.external_urls.spotify ?? null,
    }));
  }

  /** `null` é 404: o recurso não existe. */
  private async youtubeGet(resource: string, params: Record<string, string>) {
    const url = new URL(YOUTUBE + resource);
    url.search = new URLSearchParams(params).toString();
    const response = await this.request(
      url,
      { headers: { 'X-Goog-Api-Key': this.settings.youtubeApiKey ?? '' } },
      { keepRateLimit: true },
    );
    if (response.status === 404) return null;
    const body: unknown = await response.json().catch(() => null);
    if (response.status === 403 || response.status === 429) {
      if (isYoutubeDailyQuota(body)) throw new SearchPaused('quota');
      if (response.status === 429) throw new SearchPaused('rate', retryAfterSeconds(response));
    }
    if (!response.ok) throw new Error(`YouTube request failed: HTTP ${response.status}`);
    return body;
  }

  private async accessToken(): Promise<string> {
    if (Date.now() < this.tokenExpiresAt) return this.token;
    const { clientId, clientSecret } = this.settings.spotify ?? { clientId: '', clientSecret: '' };
    const basic = Buffer.from(clientId + ':' + clientSecret).toString('base64');
    const response = await this.request(SPOTIFY_TOKEN, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + basic },
      body: new URLSearchParams({ grant_type: 'client_credentials' }),
    });
    if (!response.ok) throw new Error(`Spotify authentication failed: HTTP ${response.status}`);
    const { access_token, expires_in } = spotifyToken.parse(await response.json());
    this.token = access_token;
    this.tokenExpiresAt = Date.now() + Math.max(0, expires_in - 30) * 1000;
    return this.token;
  }

  /**
   * `keepRateLimit` deixa o 429 para quem chama decidir: o YouTube usa o mesmo código para a
   * cota do dia e para um limite curto, e só o corpo diz qual é.
   */
  private async request(
    url: URL | string,
    init: RequestInit = {},
    { keepRateLimit = false } = {},
  ): Promise<Response> {
    const response = await this.fetcher(url, {
      ...init,
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 429 && !keepRateLimit) {
      throw new SearchPaused('rate', retryAfterSeconds(response));
    }
    return response;
  }
}

/** A cota diária esgotada chega como 403 `quotaExceeded` ou como 429 `... per day`. */
function isYoutubeDailyQuota(body: unknown): boolean {
  const parsed = youtubeError.safeParse(body);
  if (!parsed.success) return false;
  const { message, errors } = parsed.data.error;
  return errors.some((it) => QUOTA_REASONS.includes(it.reason)) || /per day/i.test(message ?? '');
}

function retryAfterSeconds(response: Response): number {
  const raw = response.headers.get('retry-after');
  const seconds =
    raw && /^\d+$/.test(raw) ? Number(raw) : Math.ceil((Date.parse(raw ?? '') - Date.now()) / 1000);
  return Number.isFinite(seconds) ? Math.max(1, seconds) : 60;
}
