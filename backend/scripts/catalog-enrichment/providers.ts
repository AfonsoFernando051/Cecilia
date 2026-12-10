import { normalizeSearchText, parseMediaReference, cleanArtistNames } from '@missa/domain';
import { z } from 'zod';
import { BatchError } from './proposals';

export interface Credit {
  title: string;
  artist: string;
}
export type Provider = 'youtube' | 'spotify';
const artistNames = (s: Credit) =>
  cleanArtistNames(s.artist.split(/[/;]/))
    .map(normalizePerformer)
    .filter((n) => n && !/^(autor desconhecido|desconhecido|tradicional|dominio publico)$/.test(n));
/** Chave de comparação de títulos e nomes de canal. */
export function titleKey(s: string) {
  return normalizeSearchText(s)
    .replace(/\b(?:feat\.?|featuring|part\.)\s+[^)\]]*/g, ' ')
    .replace(/\bao vivo\b/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
// Em nome de intérprete, "Pe." é "Padre" e a sigla da congregação não distingue a pessoa.
const normalizePerformer = (s: string) =>
  titleKey(s)
    .replace(/\bpe\b/g, 'padre')
    .replace(/\bscj\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
/** Canais de gravadora ou editora aceitos quando o vídeo nomeia intérprete e música. */
export const publisherChannels = ['Paulinas-COMEP', 'Música Canção Nova'];
const publishers = publisherChannels.map(titleKey);
const unwanted = (s: string) =>
  /\b(?:video\s?aula|aula|karaoke|play\s?back|tutorial|instrumental|cover)\b/.test(
    normalizeSearchText(s),
  );
const track = z.object({
  name: z.string(),
  artists: z.array(z.object({ name: z.string() })),
  external_urls: z.object({ spotify: z.string().optional() }),
});
const video = z.object({
  id: z.object({ videoId: z.string() }),
  snippet: z.object({ title: z.string(), channelTitle: z.string() }),
});
export type Video = z.infer<typeof video>;
// O YouTube devolve título e canal com entidades HTML.
const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decodeEntities = (s: string) =>
  s.replace(/&(?:#(\d+)|#x([\da-f]+)|(amp|lt|gt|quot|apos));/gi, (_, dec, hex, name: string) =>
    name ? (entities[name.toLowerCase()] ?? '') : String.fromCodePoint(Number(dec ?? '0x' + hex)),
  );
/** Sem um intérprete que a regra possa aceitar, a busca só gastaria cota. */
export function canMatch(provider: Provider, song: Credit) {
  const { length } = artistNames(song);
  return provider === 'youtube' ? length === 1 : length > 0;
}
export function choose(provider: Provider, song: Credit, candidates: unknown) {
  return provider === 'youtube'
    ? chooseYoutube(song, z.array(video).parse(candidates))
    : chooseSpotify(song, z.array(track).parse(candidates));
}
export function chooseSpotify(song: Credit, tracks: z.infer<typeof track>[]) {
  const names = artistNames(song);
  for (const candidate of tracks) {
    const url = candidate.external_urls.spotify;
    if (
      url &&
      parseMediaReference(url)?.provider === 'spotify' &&
      !unwanted(candidate.name) &&
      titleKey(song.title) === titleKey(candidate.name) &&
      names.includes(normalizePerformer(candidate.artists[0]?.name ?? '')) &&
      names.every((name) =>
        candidate.artists.some((artist) => normalizePerformer(artist.name) === name),
      )
    )
      return url;
  }
  return null;
}

const officialSuffix = /\s+(?:official(?: channel)?|oficial|topic|vevo)$/;
/** O canal é do intérprete (ou do publicador) quando o nome, sem o selo de oficial, é o dele. */
export function isChannelOf(name: string, channelTitle: string) {
  const channel = titleKey(decodeEntities(channelTitle)).replace(officialSuffix, '');
  return normalizePerformer(channel) === normalizePerformer(name);
}
/** O intérprete único do crédito, ou `null` quando o YouTube não teria como confirmá-lo. */
export function performerOf(song: Credit) {
  const [performer, ...others] = artistNames(song);
  return performer && !others.length ? performer : null;
}
const officialTag = /\s*[([](?:official (?:music )?video|video oficial|clipe oficial)[)\]]/gi;
/** Quanto maior, mais preferido; `null` quando o canal e o título não identificam a gravação. */
function rankVideo(song: Credit & { performer: string }, videoTitle: string, channelTitle: string) {
  const channel = titleKey(channelTitle);
  const cleaned = videoTitle.replace(officialTag, '');
  const title = titleKey(song.title);
  const whole = titleKey(cleaned);
  const isSong = (part = '') => titleKey(part) === title;
  const isPerformer = (part = '') => normalizePerformer(part) === song.performer;
  const parts = cleaned.split(/\s*\|\s*|\s+[-–—]\s+/);
  const namesBoth =
    [song.performer + ' ' + title, title + ' ' + song.performer].includes(whole) ||
    (parts.length === 2 &&
      ((isPerformer(parts[0]) && isSong(parts[1])) || (isSong(parts[0]) && isPerformer(parts[1]))));
  if (normalizePerformer(channel.replace(officialSuffix, '')) === song.performer) {
    const pieces = cleaned.split('|');
    const withAlbum = pieces.length > 2 && isSong(pieces[0]) && isPerformer(pieces.at(-1));
    if (whole !== title && !namesBoth && !withAlbum) return null;
    if (channel.endsWith(' topic')) return 1;
    return officialSuffix.test(channel) ? 3 : 2;
  }
  return publishers.includes(channel) && namesBoth ? 0 : null;
}

export function chooseYoutube(song: Credit, videos: z.infer<typeof video>[]) {
  const [performer, ...others] = artistNames(song);
  if (!performer || others.length) return null;
  const matches = videos.flatMap(({ id, snippet }) => {
    const title = decodeEntities(snippet.title);
    const channel = decodeEntities(snippet.channelTitle);
    if (unwanted(title + ' ' + channel) || !/^[\w-]{11}$/.test(id.videoId)) return [];
    const score = rankVideo({ ...song, performer }, title, channel);
    return score === null ? [] : [{ score, url: 'https://www.youtube.com/watch?v=' + id.videoId }];
  });
  return matches.sort((a, b) => b.score - a.score)[0]?.url ?? null;
}

export class SearchPaused extends Error {
  constructor(
    readonly reason: 'quota' | 'rate',
    readonly seconds = 0,
  ) {
    super(reason);
  }
}
async function request(url: URL | string, init: RequestInit = {}) {
  const response = await fetch(url, {
    ...init,
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 429) {
    const raw = response.headers.get('retry-after');
    const delay =
      raw && /^\d+$/.test(raw)
        ? Number(raw)
        : Math.ceil((Date.parse(raw ?? '') - Date.now()) / 1000);
    throw new SearchPaused('rate', Number.isFinite(delay) ? Math.max(1, delay) : 60);
  }
  return response;
}
export class RecordingSearch {
  private token = '';
  private expires = 0;
  constructor(private readonly env: NodeJS.ProcessEnv) {}
  available(p: Provider) {
    return Boolean(
      p === 'youtube'
        ? this.env.YOUTUBE_API_KEY
        : this.env.SPOTIFY_CLIENT_ID && this.env.SPOTIFY_CLIENT_SECRET,
    );
  }
  /** `null` é 404: o recurso não existe ou o canal não deixa listar. */
  private async youtubeGet(resource: string, params: Record<string, string>) {
    const url = new URL('https://www.googleapis.com/youtube/v3/' + resource);
    url.search = new URLSearchParams(params).toString();
    const res = await request(url, {
      headers: { 'X-Goog-Api-Key': this.env.YOUTUBE_API_KEY ?? '' },
    });
    if (res.status === 404) return null;
    const body: unknown = await res.json();
    if (res.status === 403) {
      const error = z
        .object({ error: z.object({ errors: z.array(z.object({ reason: z.string() })) }) })
        .safeParse(body);
      if (
        error.success &&
        error.data.error.errors.some((e) =>
          ['quotaExceeded', 'dailyLimitExceeded'].includes(e.reason),
        )
      )
        throw new SearchPaused('quota');
    }
    if (!res.ok) throw new BatchError('YouTube respondeu HTTP ' + res.status);
    return body;
  }
  async youtube(song: Credit) {
    const body = await this.youtubeGet('search', {
      part: 'snippet',
      type: 'video',
      maxResults: '10',
      q: song.title + ' ' + song.artist,
    });
    return z.object({ items: z.array(video) }).parse(body).items;
  }
  async channels(name: string) {
    const body = await this.youtubeGet('search', {
      part: 'snippet',
      type: 'channel',
      maxResults: '10',
      q: name,
    });
    const found = z.object({
      id: z.object({ channelId: z.string() }),
      snippet: z.object({ title: z.string() }),
    });
    return z
      .object({ items: z.array(found) })
      .parse(body)
      .items.map(({ id, snippet }) => ({ id: id.channelId, title: snippet.title }));
  }
  /** Público e rótulo de música do canal, para separar o artista de homônimos e fãs. */
  async profile(channelId: string) {
    const body = await this.youtubeGet('channels', {
      part: 'statistics,topicDetails',
      id: channelId,
    });
    const channel = z.object({
      statistics: z.object({ subscriberCount: z.coerce.number().default(0) }),
      topicDetails: z.object({ topicCategories: z.array(z.string()) }).optional(),
    });
    const [found] = z.object({ items: z.array(channel).default([]) }).parse(body ?? {}).items;
    return {
      subscribers: found?.statistics.subscriberCount ?? 0,
      music: Boolean(found?.topicDetails?.topicCategories.some((topic) => /music/i.test(topic))),
    };
  }
  /** Não é busca: custa 1 unidade e só responde quando o @nome existe. */
  async channelByHandle(handle: string) {
    const body = await this.youtubeGet('channels', { part: 'snippet', forHandle: '@' + handle });
    const channel = z.object({ id: z.string(), snippet: z.object({ title: z.string() }) });
    return z
      .object({ items: z.array(channel).default([]) })
      .parse(body ?? {})
      .items.map(({ id, snippet }) => ({ id, title: snippet.title }));
  }
  /** Duração e se o vídeo é público e toca no Brasil; inexistente conta como indisponível. */
  async video(videoId: string) {
    const body = await this.youtubeGet('videos', { part: 'contentDetails,status', id: videoId });
    const item = z.object({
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
    });
    const [found] = z.object({ items: z.array(item).default([]) }).parse(body ?? {}).items;
    if (!found) return { seconds: 0, available: false };
    const { duration, regionRestriction: region } = found.contentDetails;
    const [, days, hours, minutes, seconds] =
      /P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?/.exec(duration) ?? [];
    return {
      seconds:
        Number(days ?? 0) * 86400 +
        Number(hours ?? 0) * 3600 +
        Number(minutes ?? 0) * 60 +
        Number(seconds ?? 0),
      available:
        found.status.privacyStatus === 'public' &&
        !region?.blocked?.includes('BR') &&
        (region?.allowed?.includes('BR') ?? true),
    };
  }
  /** Até 10 mil vídeos por canal, a 1 unidade de cota por página de 50. */
  async uploads(channelId: string): Promise<Video[]> {
    const owner = await this.youtubeGet('channels', { part: 'contentDetails', id: channelId });
    if (!owner) return [];
    const playlist = z
      .object({
        items: z
          .array(
            z.object({
              contentDetails: z.object({
                relatedPlaylists: z.object({ uploads: z.string().optional() }),
              }),
            }),
          )
          .default([]),
      })
      .parse(owner).items[0]?.contentDetails.relatedPlaylists.uploads;
    if (!playlist) return [];
    const page = z.object({
      nextPageToken: z.string().optional(),
      items: z.array(
        z.object({
          snippet: z.object({
            title: z.string(),
            channelTitle: z.string(),
            resourceId: z.object({ videoId: z.string() }),
          }),
        }),
      ),
    });
    const videos: Video[] = [];
    let pageToken: string | undefined;
    for (let pages = 0; pages < 200; pages++) {
      const body = await this.youtubeGet('playlistItems', {
        part: 'snippet',
        playlistId: playlist,
        maxResults: '50',
        ...(pageToken && { pageToken }),
      });
      if (!body) break;
      const { items, nextPageToken } = page.parse(body);
      for (const { snippet } of items)
        videos.push({
          id: { videoId: snippet.resourceId.videoId },
          snippet: { title: snippet.title, channelTitle: snippet.channelTitle },
        });
      pageToken = nextPageToken;
      if (!pageToken) break;
    }
    return videos;
  }
  private async accessToken() {
    if (Date.now() < this.expires) return this.token;
    const basic = Buffer.from(
      this.env.SPOTIFY_CLIENT_ID + ':' + this.env.SPOTIFY_CLIENT_SECRET,
    ).toString('base64');
    const res = await request('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + basic },
      body: new URLSearchParams({ grant_type: 'client_credentials' }),
    });
    if (!res.ok) throw new BatchError('Autenticação do Spotify respondeu HTTP ' + res.status);
    const body = z
      .object({ access_token: z.string(), expires_in: z.number() })
      .parse(await res.json());
    this.token = body.access_token;
    this.expires = Date.now() + Math.max(0, body.expires_in - 30) * 1000;
    return this.token;
  }
  async spotify(song: Credit) {
    const url = new URL('https://api.spotify.com/v1/search');
    url.search = new URLSearchParams({
      type: 'track',
      market: 'BR',
      limit: '10',
      // Com todos os compositores a busca volta vazia; o Spotify recusa mais de 250 caracteres.
      q: (song.title + ' ' + (song.artist.split(/[/;]/)[0] ?? '').trim()).slice(0, 250),
    }).toString();
    const res = await request(url, {
      headers: { Authorization: 'Bearer ' + (await this.accessToken()) },
    });
    if (!res.ok) throw new BatchError('Spotify respondeu HTTP ' + res.status);
    return z.object({ tracks: z.object({ items: z.array(track) }) }).parse(await res.json()).tracks
      .items;
  }
}
