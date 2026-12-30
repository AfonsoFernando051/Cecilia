import type { SongNote } from '@missa/domain';

export interface SongNoteRepository {
  listOf(userId: string): Promise<SongNote[]>;
  /** Grava ou troca a anotação da pessoa nesta música. */
  save(userId: string, note: SongNote): Promise<void>;
  remove(userId: string, songId: string): Promise<void>;
  /** Apaga as anotações da conta, na eliminação dela (ADR-022). */
  eraseOf(userId: string): Promise<void>;
}

/** O que este módulo precisa do catálogo: se a música está na Biblioteca. */
export interface AvailableSongs {
  has(songId: string): Promise<boolean>;
}
