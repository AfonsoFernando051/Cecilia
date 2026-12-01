import { canViewSong } from './visibility';
import type { CatalogSong, SongVersion, Viewer } from './types';

/** Quem enviou a música; músicas do acervo inicial não têm autor registrado. */
export const isSongAuthor = (song: CatalogSong, viewer: Viewer): boolean =>
  song.submittedBy !== undefined && song.submittedBy === viewer.userId;

/** Versão pendente só aparece para quem enviou a música e para moderadores (BR04, RF08). */
export function canViewVersion(song: CatalogSong, version: SongVersion, viewer: Viewer): boolean {
  if (!canViewSong(song, viewer)) return false;
  return version.status === 'published' || viewer.isModerator || isSongAuthor(song, viewer);
}

/**
 * Separa o que está em uso (`current`) da proposta em moderação (`proposed`). Numa música
 * ainda não publicada, as próprias versões pendentes são o conteúdo em uso do autor.
 */
export function splitVersions(
  song: CatalogSong,
  versions: readonly SongVersion[],
  viewer: Viewer,
): { current: readonly SongVersion[]; proposed: SongVersion | null } {
  const visible = versions.filter((version) => canViewVersion(song, version, viewer));
  if (song.status !== 'published') return { current: visible, proposed: null };
  return {
    current: visible.filter((version) => version.status === 'published'),
    proposed: visible.find((version) => version.status === 'pending') ?? null,
  };
}

/** Só quem enviou a música propõe nova versão, e uma por vez (BR06). */
export function canProposeVersion(
  song: CatalogSong,
  versions: readonly SongVersion[],
  viewer: Viewer,
): boolean {
  return (
    song.status === 'published' &&
    isSongAuthor(song, viewer) &&
    !versions.some((version) => version.status === 'pending')
  );
}
