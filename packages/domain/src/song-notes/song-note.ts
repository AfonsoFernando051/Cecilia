/** Limite do lembrete particular de uma música (BR72). */
export const SONG_NOTE_MAX = 500;

/** Sem espaços nas pontas e dentro do limite; as quebras de linha são da pessoa. */
export const cleanSongNote = (text: string): string =>
  text.trim().slice(0, SONG_NOTE_MAX).trimEnd();

/** O que uma pessoa anotou para si numa música; ninguém mais lê (BR72). */
export interface SongNote {
  readonly songId: string;
  readonly text: string;
}
