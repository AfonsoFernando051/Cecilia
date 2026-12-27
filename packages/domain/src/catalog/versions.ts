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

export interface SplitVersions {
  /** O que está em uso. */
  readonly current: readonly SongVersion[];
  readonly proposed: SongVersion | null;
  /** Recusa ainda não superada por uma versão publicada. */
  readonly rejected: SongVersion | null;
}

/**
 * Separa o que está em uso da proposta em moderação e da última recusa. Numa música ainda
 * não publicada, as próprias versões enviadas são o conteúdo que o autor vê.
 */
export function splitVersions(
  song: CatalogSong,
  versions: readonly SongVersion[],
  viewer: Viewer,
): SplitVersions {
  const visible = versions.filter((version) => canViewVersion(song, version, viewer));
  if (song.status === 'pending') return { current: visible, proposed: null, rejected: null };
  if (song.status === 'rejected') {
    return { current: visible, proposed: null, rejected: visible.at(-1) ?? null };
  }
  const current = visible.filter((version) => version.status === 'published');
  const latestPublished = current[current.length - 1]?.revision ?? 0;
  const newer = visible.filter((version) => version.revision > latestPublished);
  return {
    current,
    proposed: newer.find((version) => version.status === 'pending') ?? null,
    rejected: newer.filter((version) => version.status === 'rejected').at(-1) ?? null,
  };
}

/**
 * Quem enviou a música ou a moderação propõe versões; a moderação, também das músicas do
 * acervo inicial, que não têm autor registrado (BR06, decisão de 15/12/2026).
 */
export const mayProposeVersion = (song: CatalogSong, viewer: Viewer): boolean =>
  viewer.isModerator || isSongAuthor(song, viewer);

/** Nova versão só de música publicada, e uma por vez (BR06). */
export function canProposeVersion(
  song: CatalogSong,
  versions: readonly SongVersion[],
  viewer: Viewer,
): boolean {
  return (
    song.status === 'published' &&
    mayProposeVersion(song, viewer) &&
    !versions.some((version) => version.status === 'pending')
  );
}
