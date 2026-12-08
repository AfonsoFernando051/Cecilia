import {
  checkSongLinks,
  mediaProviderLabels,
  type SongLinks,
  type SongLinksError,
} from '../catalog/media-links';
import type { CatalogSong } from '../catalog/types';
import { fail, ok, type Result } from '../shared/result';

export interface SongLinksChange {
  readonly links: SongLinks;
  /** O que fica no registro da moderação (RF25). */
  readonly note: string;
}

/** Mesmo limite das outras anotações da moderação. */
const NOTE_MAX_LENGTH = 1000;

const describe = ({ youtube, spotify }: SongLinks) =>
  [
    `${mediaProviderLabels.youtube}: ${youtube ?? 'sem link'}`,
    `${mediaProviderLabels.spotify}: ${spotify ?? 'sem link'}`,
  ]
    .join(' · ')
    .slice(0, NOTE_MAX_LENGTH);

/** `null` quando não há o que gravar. */
export function changeSongLinks(
  song: CatalogSong,
  input: Partial<SongLinks>,
): Result<SongLinksChange | null, SongLinksError | 'song-removed'> {
  if (song.status === 'removed') return fail('song-removed');
  const checked = checkSongLinks(input);
  if (!checked.ok) return checked;
  const links = checked.value;
  if (links.youtube === song.links.youtube && links.spotify === song.links.spotify) return ok(null);
  return ok({ links, note: describe(links) });
}
