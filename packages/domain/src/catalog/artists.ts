import { normalizeSearchText, SEARCH_MATCH_ORDER, searchMatch } from './search';

/** Quantos artistas uma música pode ter (ADR-030). */
export const MAX_SONG_ARTISTS = 5;

/** O que o crédito da música comporta, com os nomes já unidos. */
export const MAX_ARTIST_CREDIT_LENGTH = 200;

/** Um artista do catálogo, como a música o cita. */
export interface ArtistRef {
  readonly id: string;
  readonly name: string;
}

/** Um artista do catálogo e quantas músicas publicadas ele tem. */
export interface ArtistSummary extends ArtistRef {
  readonly songCount: number;
}

/** Chave de comparação do nome: sem caixa, acentos nem espaços repetidos. */
export function artistKey(name: string): string {
  return normalizeSearchText(name).replace(/\s+/g, ' ');
}

/**
 * Os nomes digitados, prontos para gravar: sem espaços nas pontas e repetidos, sem vazios e
 * sem repetir o artista que só muda de caixa, acento ou espaço. Fica o primeiro de cada.
 */
export function cleanArtistNames(names: readonly string[]): string[] {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of names) {
    const name = raw.trim().replace(/\s+/g, ' ');
    const key = artistKey(name);
    if (key === '' || seen.has(key)) continue;
    seen.add(key);
    clean.push(name);
  }
  return clean;
}

/** Ausência preserva o crédito atual. A ordem dos nomes faz parte da proposta. */
export function proposedArtistNames(
  current: readonly ArtistRef[],
  names?: readonly string[],
): string[] | null {
  if (!names) return null;
  const cleaned = cleanArtistNames(names);
  return cleaned.length === current.length && cleaned.every((name, i) => name === current[i]?.name)
    ? null
    : cleaned;
}

/** Os artistas de um crédito escrito à mão: separados por "/" ou ";", até o limite da música. */
export function splitArtistCredit(credit: string): string[] {
  return cleanArtistNames(credit.split(/[/;]/)).slice(0, MAX_SONG_ARTISTS);
}

/** O crédito da música, como aparece nas telas e no ChordPro. */
export function artistCredit(names: readonly string[]): string {
  return names.join(' / ');
}

/**
 * Os artistas com uma palavra do nome começando pelo texto buscado, sem caixa nem acentos
 * (RF06): primeiro a palavra inteira, depois o começo de palavra, e em cada grupo pelo nome. "senhor" não acha
 * "Monsenhor". Sem texto, todos.
 */
export function findArtists(artists: readonly ArtistSummary[], query: string): ArtistSummary[] {
  const term = artistKey(query);
  return artists
    .map((artist) => {
      const key = artistKey(artist.name);
      return { artist, key, match: searchMatch(key, term) };
    })
    .filter(({ match }) => match !== null && match !== 'inside')
    .sort(
      (a, b) =>
        SEARCH_MATCH_ORDER[a.match ?? 'inside'] - SEARCH_MATCH_ORDER[b.match ?? 'inside'] ||
        a.key.localeCompare(b.key) ||
        a.artist.name.localeCompare(b.artist.name),
    )
    .map(({ artist }) => artist);
}
