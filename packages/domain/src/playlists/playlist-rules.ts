import { fail, ok, type Result } from '../shared/result';

/** Limites da playlist (BR31); o servidor os aplica. */
export const PLAYLIST_NAME_MAX = 80;
export const PLAYLIST_SONGS_MAX = 200;
export const PLAYLISTS_PER_ACCOUNT_MAX = 50;

export function playlistName(raw: string): Result<string, 'empty' | 'too-long'> {
  const name = raw.trim();
  if (name.length === 0) return fail('empty');
  return name.length > PLAYLIST_NAME_MAX ? fail('too-long') : ok(name);
}

/** As músicas na ordem pedida: sem repetir e dentro do limite. */
export function checkPlaylistSongs(
  songIds: readonly string[],
): Result<readonly string[], 'duplicate' | 'too-many'> {
  if (new Set(songIds).size !== songIds.length) return fail('duplicate');
  return songIds.length > PLAYLIST_SONGS_MAX ? fail('too-many') : ok(songIds);
}

/** Põe a música no fim; se já estiver na lista, a lista não muda (acrescentar é idempotente). */
export function appendPlaylistSong(
  songIds: readonly string[],
  songId: string,
): Result<readonly string[], 'too-many'> {
  if (songIds.includes(songId)) return ok(songIds);
  return songIds.length >= PLAYLIST_SONGS_MAX ? fail('too-many') : ok([...songIds, songId]);
}

/** Troca a música de lugar com a vizinha; nas pontas, ou se ela não está na lista, nada muda. */
export function movePlaylistSong(
  songIds: readonly string[],
  songId: string,
  offset: -1 | 1,
): readonly string[] {
  const from = songIds.indexOf(songId);
  const to = from + offset;
  if (from === -1 || to < 0 || to >= songIds.length) return songIds;
  const moved = [...songIds];
  [moved[from], moved[to]] = [moved[to] as string, moved[from] as string];
  return moved;
}

export const removePlaylistSong = (songIds: readonly string[], songId: string): readonly string[] =>
  songIds.filter((id) => id !== songId);

/**
 * Identidade do item da playlist no modo músico e nas cópias do aparelho. É estável: o tom
 * pessoal de cada música da playlist se apoia nela (BR33).
 */
export const playlistItemKey = (playlistId: string, songId: string): string =>
  `${playlistId}:${songId}`;
