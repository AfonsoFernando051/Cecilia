import type { Arrangement, PlaylistSong } from '@missa/domain';

/** A playlist como está gravada: IDs em ordem e ajustes por música (BR33). */
export interface StoredPlaylist {
  readonly id: string;
  readonly ownerId: string;
  readonly name: string;
  readonly revision: number;
  readonly songIds: readonly string[];
  readonly arrangements?: Readonly<Record<string, Arrangement>>;
  readonly updatedAt: string;
}

export interface PlaylistRepository {
  /** As da conta, da mais recente para a mais antiga. */
  listOf(ownerId: string): Promise<StoredPlaylist[]>;
  /**
   * Serializa as mudanças da conta até o fim da transação: sem isso, duas criações ao mesmo
   * tempo passariam juntas do limite.
   */
  lockOwner(ownerId: string): Promise<void>;
  count(ownerId: string): Promise<number>;
  /** `null` se não existe ou é de outra conta: as duas respostas são iguais para quem pede. */
  find(playlistId: string, ownerId: string, lock?: 'write'): Promise<StoredPlaylist | null>;
  insert(
    playlist: { id: string; ownerId: string; name: string },
    now: Date,
  ): Promise<StoredPlaylist>;
  /** Grava nome e músicas e sobe a revisão em um. */
  replace(
    playlistId: string,
    change: {
      arrangements?: StoredPlaylist['arrangements'];
      name: string;
      songIds: readonly string[];
    },
    now: Date,
  ): Promise<StoredPlaylist>;
  delete(playlistId: string): Promise<void>;
  /** Apaga as playlists da conta, na eliminação dela (ADR-022). */
  deleteAllOf(ownerId: string): Promise<void>;
}

/** O que este módulo precisa do catálogo: a versão publicada vigente de cada música (BR33). */
export interface PublishedSongs {
  /** Só as músicas publicadas; as retiradas ou desconhecidas ficam de fora. */
  current(songIds: readonly string[]): Promise<Map<string, PlaylistSong>>;
}
