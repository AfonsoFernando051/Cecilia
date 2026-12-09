import { normalizeSearchText } from './search';

/** Um artista do catálogo e quantas músicas publicadas ele tem. */
export interface ArtistSummary {
  readonly name: string;
  readonly songCount: number;
}

/**
 * Os artistas cujo nome contém o texto buscado, sem caixa nem acentos (RF06), em ordem de
 * nome. Sem texto, todos.
 */
export function findArtists(artists: readonly ArtistSummary[], query: string): ArtistSummary[] {
  const term = normalizeSearchText(query);
  return artists
    .map((artist) => ({ artist, key: normalizeSearchText(artist.name) }))
    .filter(({ key }) => key.includes(term))
    .sort((a, b) => a.key.localeCompare(b.key) || a.artist.name.localeCompare(b.artist.name))
    .map(({ artist }) => artist);
}
