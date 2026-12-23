import { artistKey } from './artists';

/**
 * Cifras que se confundem numa lista: o mesmo título, comparado como na busca, e, entre
 * elas, as do mesmo artista. O catálogo pode ter mais de uma cifra assim (em tons diferentes,
 * por exemplo); a lista precisa mostrar o que as diferencia.
 */
export interface Lookalike {
  /** Outra música da lista tem o mesmo título. */
  readonly titleShared: boolean;
  /** As músicas da lista com o mesmo título e artista, na ordem da lista, esta inclusive. */
  readonly twins: readonly string[];
}

interface ListedSong {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
}

/** O título se compara como o nome do artista: sem caixa, acentos nem espaços repetidos. */
const titleKey = (title: string) => artistKey(title);
const pairKey = (song: ListedSong) => `${titleKey(song.title)}\u0000${artistKey(song.artist)}`;

export function findLookalikes(songs: readonly ListedSong[]): ReadonlyMap<string, Lookalike> {
  const byTitle = new Map<string, number>();
  const byTitleAndArtist = new Map<string, string[]>();
  for (const song of songs) {
    const title = titleKey(song.title);
    const pair = pairKey(song);
    byTitle.set(title, (byTitle.get(title) ?? 0) + 1);
    byTitleAndArtist.set(pair, [...(byTitleAndArtist.get(pair) ?? []), song.id]);
  }
  return new Map(
    songs.map((song) => [
      song.id,
      {
        titleShared: (byTitle.get(titleKey(song.title)) ?? 0) > 1,
        twins: byTitleAndArtist.get(pairKey(song)) ?? [song.id],
      },
    ]),
  );
}
