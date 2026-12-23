import { cleanArtistNames, normalizeSearchText, parseMediaReference } from '@missa/domain';

/** Título e crédito de uma música da Biblioteca. */
export interface Credit {
  readonly title: string;
  readonly artist: string;
}
export type LinkProvider = 'youtube' | 'spotify';

/** Um vídeo devolvido pelo YouTube, já em texto simples ou com entidades HTML. */
export interface YoutubeCandidate {
  readonly videoId: string;
  readonly title: string;
  readonly channelTitle: string;
}
/** Uma faixa devolvida pelo Spotify. */
export interface SpotifyCandidate {
  readonly name: string;
  readonly artists: readonly string[];
  readonly url: string | null;
}

/** Chave de comparação de títulos e nomes de canal. */
function titleKey(text: string) {
  return normalizeSearchText(text)
    .replace(/\b(?:feat\.?|featuring|part\.)\s+[^)\]]*/g, ' ')
    .replace(/\bao vivo\b/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// Em nome de intérprete, "Pe." é "Padre" e a sigla da congregação não distingue a pessoa.
const normalizePerformer = (name: string) =>
  titleKey(name)
    .replace(/\bpe\b/g, 'padre')
    .replace(/\bscj\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const NOBODY = /^(autor desconhecido|desconhecido|tradicional|dominio publico)$/;
const artistNames = (credit: Credit) =>
  cleanArtistNames(credit.artist.split(/[/;]/))
    .map(normalizePerformer)
    .filter((name) => name && !NOBODY.test(name));

/**
 * Canais de gravadora ou editora aceitos quando o vídeo nomeia intérprete e música: Paulinas-COMEP
 * e Música Canção Nova, na forma de `titleKey`.
 */
const PUBLISHER_CHANNELS = ['paulinas comep', 'musica cancao nova'];
const officialSuffix = /\s+(?:official(?: channel)?|oficial|topic|vevo)$/;
const officialTag = /\s*[([](?:official (?:music )?video|video oficial|clipe oficial)[)\]]/gi;
const unwanted = (text: string) =>
  /\b(?:video\s?aula|aula|karaoke|play\s?back|tutorial|instrumental|cover)\b/.test(
    normalizeSearchText(text),
  );

// O YouTube devolve título e canal com entidades HTML.
const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};
const decodeEntities = (text: string) =>
  text.replace(/&(?:#(\d+)|#x([\da-f]+)|(amp|lt|gt|quot|apos));/gi, (_, dec, hex, name: string) =>
    name ? (ENTITIES[name.toLowerCase()] ?? '') : String.fromCodePoint(Number(dec ?? '0x' + hex)),
  );

/** Sem um intérprete que a regra possa aceitar, a busca só gastaria cota. */
export function canMatch(provider: LinkProvider, credit: Credit) {
  const { length } = artistNames(credit);
  return provider === 'youtube' ? length === 1 : length > 0;
}

export function chooseSpotify(credit: Credit, tracks: readonly SpotifyCandidate[]) {
  const names = artistNames(credit);
  for (const candidate of tracks) {
    const { url } = candidate;
    if (
      url &&
      parseMediaReference(url)?.provider === 'spotify' &&
      !unwanted(candidate.name) &&
      titleKey(credit.title) === titleKey(candidate.name) &&
      names.includes(normalizePerformer(candidate.artists[0] ?? '')) &&
      names.every((name) => candidate.artists.some((artist) => normalizePerformer(artist) === name))
    )
      return url;
  }
  return null;
}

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
  return PUBLISHER_CHANNELS.includes(channel) && namesBoth ? 0 : null;
}

export function chooseYoutube(credit: Credit, videos: readonly YoutubeCandidate[]) {
  const [performer, ...others] = artistNames(credit);
  if (!performer || others.length) return null;
  const matches = videos.flatMap((candidate) => {
    const title = decodeEntities(candidate.title);
    const channel = decodeEntities(candidate.channelTitle);
    if (unwanted(title + ' ' + channel) || !/^[\w-]{11}$/.test(candidate.videoId)) return [];
    const score = rankVideo({ ...credit, performer }, title, channel);
    return score === null
      ? []
      : [{ score, url: 'https://www.youtube.com/watch?v=' + candidate.videoId }];
  });
  return matches.sort((a, b) => b.score - a.score)[0]?.url ?? null;
}
