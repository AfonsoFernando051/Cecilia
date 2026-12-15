import type { EventType, MinistryEvent } from '../events/types';
import { PLAYLIST_NAME_MAX, PLAYLIST_SONGS_MAX } from '../playlists/playlist-rules';

/** Por que o repertório do evento não pode ser compartilhado por link (BR40). */
export type ShareRefusal = 'not-published' | 'event-cancelled';

/**
 * O link leva sempre a última revisão publicada, nunca o rascunho; o evento pode já ter
 * passado, estar em andamento ou ainda acontecer, mas não pode estar cancelado (BR40).
 */
export function shareRefusal(
  event: Pick<MinistryEvent, 'status'>,
  hasPublishedRevision: boolean,
): ShareRefusal | null {
  if (event.status === 'cancelled') return 'event-cancelled';
  return hasPublishedRevision ? null : 'not-published';
}

/** Como no reaproveitamento (RF29), a cópia vai só para evento do mesmo tipo. */
export const canCopySharedSetlist = (sharedType: EventType, targetType: EventType): boolean =>
  sharedType === targetType;

export interface SharedSetlistSong {
  readonly songId: string;
}

/**
 * A playlist feita do repertório recebido: as músicas na ordem, sem repetir e até o limite
 * da playlist, com o nome do evento (BR33). Sem nome, vale o que a tela der.
 */
export function sharedSetlistPlaylist(
  eventTitle: string,
  songs: readonly SharedSetlistSong[],
  fallbackName: string,
): { readonly name: string; readonly songIds: readonly string[] } {
  const title = eventTitle.trim() || fallbackName;
  const songIds = [...new Set(songs.map((song) => song.songId))].slice(0, PLAYLIST_SONGS_MAX);
  return { name: title.slice(0, PLAYLIST_NAME_MAX).trim(), songIds };
}
