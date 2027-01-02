import { fail, ok, type Result } from '../shared/result';

export type MediaProvider = 'youtube' | 'spotify';

/** As gravações de uma música no catálogo: no máximo uma por serviço (BR19). */
export type SongLinks = Readonly<Record<MediaProvider, string | null>>;

export type SongLinksError = 'invalid-youtube-link' | 'invalid-spotify-link';

export interface MediaReference {
  readonly provider: MediaProvider;
  /** O link oficial como foi colado, sem os espaços em volta. */
  readonly url: string;
}

export const MEDIA_REFERENCE_MAX_LENGTH = 500;

export const mediaProviderLabels: Readonly<Record<MediaProvider, string>> = {
  youtube: 'YouTube',
  spotify: 'Spotify',
};

/** Só caracteres de URL: barra invertida e espaço fariam navegadores lerem outro endereço. */
const URL_CHARACTERS = /^[\w\-.~:/?#[\]@!$&'()*+,;=%]+$/;
/** Sem usuário nem porta: o host é tudo entre `//` e o caminho. */
const HTTPS_URL = /^https:\/\/([a-z0-9.-]+)(\/[^?#]*)(?:\?([^#]*))?(?:#.*)?$/i;

const YOUTUBE_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'];
const VIDEO_ID_LENGTH = 11;
const VIDEO_ID = /^[\w-]{11}$/;
const SHORTENED_PATH = /^\/[\w-]{11}$/;
const SHORTS_OR_LIVE_PATH = /^\/(?:shorts|live)\/[\w-]{11}$/;
const SPOTIFY_TRACK_PATH = /^\/(?:intl-[a-z]{2}\/)?track\/[A-Za-z0-9]{22}$/;

interface Address {
  readonly host: string;
  readonly path: string;
  readonly query: string;
}

const isWatchedVideo = (query: string) =>
  query.split('&').some((pair) => pair.startsWith('v=') && VIDEO_ID.test(pair.slice(2)));

function providerOf({ host, path, query }: Address): MediaProvider | null {
  if (host === 'youtu.be') return SHORTENED_PATH.test(path) ? 'youtube' : null;
  if (YOUTUBE_HOSTS.includes(host)) {
    const video = path === '/watch' ? isWatchedVideo(query) : SHORTS_OR_LIVE_PATH.test(path);
    return video ? 'youtube' : null;
  }
  if (host === 'open.spotify.com') return SPOTIFY_TRACK_PATH.test(path) ? 'spotify' : null;
  return null;
}

/** Vídeo do YouTube ou faixa do Spotify em HTTPS; qualquer outra coisa é `null` (BR19). */
export function parseMediaReference(input: string): MediaReference | null {
  const url = input.trim();
  if (url.length > MEDIA_REFERENCE_MAX_LENGTH || !URL_CHARACTERS.test(url)) return null;
  const [, host, path, query = ''] = HTTPS_URL.exec(url) ?? [];
  if (!host || !path) return null;
  const provider = providerOf({ host: host.toLowerCase(), path, query });
  return provider ? { provider, url } : null;
}

/** O identificador de 11 caracteres do vídeo num link do YouTube; `null` em qualquer outro texto. */
export function youtubeVideoId(input: string): string | null {
  const reference = parseMediaReference(input);
  if (reference?.provider !== 'youtube') return null;
  const [, , path = '', query = ''] = HTTPS_URL.exec(reference.url) ?? [];
  if (path !== '/watch') return path.slice(-VIDEO_ID_LENGTH);
  const watched = query
    .split('&')
    .find((pair) => pair.startsWith('v=') && VIDEO_ID.test(pair.slice(2)));
  return watched?.slice(2) ?? null;
}

export const NO_LINKS: SongLinks = { youtube: null, spotify: null };

const PROVIDERS: readonly MediaProvider[] = ['youtube', 'spotify'];

/** Cada campo aceita só o link do próprio serviço; vazio vale como sem link. */
export function checkSongLinks(input?: Partial<SongLinks>): Result<SongLinks, SongLinksError> {
  const links: Record<MediaProvider, string | null> = { ...NO_LINKS };
  for (const provider of PROVIDERS) {
    const typed = input?.[provider]?.trim();
    if (!typed) continue;
    const reference = parseMediaReference(typed);
    if (reference?.provider !== provider) return fail(`invalid-${provider}-link`);
    links[provider] = reference.url;
  }
  return ok(links);
}

export function availableLinks(links: SongLinks | undefined): MediaReference[] {
  return PROVIDERS.flatMap((provider) => {
    const reference = parseMediaReference(links?.[provider] ?? '');
    return reference?.provider === provider ? [reference] : [];
  });
}
