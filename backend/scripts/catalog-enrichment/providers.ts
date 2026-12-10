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
function normalizeName(s: string) {
  return normalizeSearchText(s)
    .replace(/\b(?:feat\.?|featuring|part\.)\s+[^)\]]*/g, ' ')
    .replace(/\bao vivo\b/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
// Em nome de intérprete, "Pe." é "Padre" e a sigla da congregação não distingue a pessoa.
const normalizePerformer = (s: string) =>
  normalizeName(s)
    .replace(/\bpe\b/g, 'padre')
    .replace(/\bscj\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
/** Canais de gravadora ou editora aceitos quando o vídeo nomeia intérprete e música. */
const publishers = ['Paulinas-COMEP', 'Música Canção Nova'].map(normalizeName);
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
      normalizeName(song.title) === normalizeName(candidate.name) &&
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
const officialTag = /\s*[([](?:official (?:music )?video|video oficial|clipe oficial)[)\]]/gi;
/** Quanto maior, mais preferido; `null` quando o canal e o título não identificam a gravação. */
function rankVideo(song: Credit & { performer: string }, videoTitle: string, channelTitle: string) {
  const channel = normalizeName(channelTitle);
  const cleaned = videoTitle.replace(officialTag, '');
  const title = normalizeName(song.title);
  const whole = normalizeName(cleaned);
  const isSong = (part = '') => normalizeName(part) === title;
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
  async youtube(song: Credit) {
    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.search = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      maxResults: '10',
      q: song.title + ' ' + song.artist,
    }).toString();
    const res = await request(url, {
      headers: { 'X-Goog-Api-Key': this.env.YOUTUBE_API_KEY ?? '' },
    });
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
    return z.object({ items: z.array(video) }).parse(body).items;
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
