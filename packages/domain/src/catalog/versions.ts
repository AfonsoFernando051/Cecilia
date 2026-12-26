import { canViewSong } from './visibility';
import { sheetsInUse } from './sheet-kinds';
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
  /** A cifra completa em uso, com o histórico dela. */
  readonly current: readonly SongVersion[];
  /** As publicadas dos outros tipos, como a simplificada (BR58). */
  readonly alternatives: readonly SongVersion[];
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
  if (song.status === 'pending' || song.status === 'rejected') {
    const rejected = song.status === 'rejected' ? (visible.at(-1) ?? null) : null;
    return { current: visible, alternatives: [], proposed: null, rejected };
  }
  const published = visible.filter((version) => version.status === 'published');
  const inUse = new Map(sheetsInUse(published).map(({ kind, revision }) => [kind, revision]));
  // Cada tipo tem o seu histórico: publicar um não supera a proposta nem a recusa de outro.
  const newer = visible.filter(({ kind, revision }) => revision > (inUse.get(kind) ?? 0));
  return {
    current: published.filter(({ kind }) => kind === 'complete'),
    alternatives: published.filter(({ kind }) => kind !== 'complete'),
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
