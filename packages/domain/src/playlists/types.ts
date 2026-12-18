export interface Arrangement {
  readonly key: string;
  readonly capo: number;
}

export const MAX_CAPO = 12;

export function isArrangement(value: Arrangement): boolean {
  return (
    /^[A-G][#b]?m?$/.test(value.key) &&
    Number.isInteger(value.capo) &&
    value.capo >= 0 &&
    value.capo <= MAX_CAPO
  );
}

/** Uma música na playlist, na versão publicada de hoje (BR33). */
export interface PlaylistSong {
  readonly songId: string;
  /** A versão publicada mais recente; muda quando a moderação aprova uma nova. */
  readonly songVersionId: string;
  readonly title: string;
  readonly artist: string;
  readonly originalKey: string;
  readonly arrangement?: Arrangement;
}

/** Lista pessoal e ordenada de músicas da Biblioteca (BR33). */
export interface Playlist {
  readonly id: string;
  readonly name: string;
  /** Sobe uma unidade a cada mudança de nome ou de músicas (ADR-037). */
  readonly revision: number;
  readonly songs: readonly PlaylistSong[];
}

/** A playlist sem as músicas, para a lista de playlists. */
export interface PlaylistSummary {
  readonly id: string;
  readonly name: string;
  readonly revision: number;
  readonly songCount: number;
  readonly updatedAt: string;
}
