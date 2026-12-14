import type { SetlistItem } from '../setlists/types';
import type { PlaylistSong } from './types';

/**
 * A playlist copiada para o rascunho de um evento de lista livre (BR32): na ordem dela, cada
 * música no tom original, sem momento. Depois da cópia, evento e playlist seguem separados.
 */
export function playlistToSetlistItems(
  songs: readonly PlaylistSong[],
  createItemKey: () => string,
): SetlistItem[] {
  return songs.map((song) => ({
    itemKey: createItemKey(),
    songId: song.songId,
    songVersionId: song.songVersionId,
    moment: null,
    momentName: null,
    eventKey: song.originalKey,
  }));
}
