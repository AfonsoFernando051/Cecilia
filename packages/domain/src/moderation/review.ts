import type { SongLinks } from '../catalog/media-links';
import type { CatalogSong, SongTagging, SongTags, SongVersion } from '../catalog/types';
import { fail, ok, type Result } from '../shared/result';

export interface CatalogEntry {
  readonly song: CatalogSong;
  readonly versions: readonly SongVersion[];
}

export type ReviewDecision =
  { readonly kind: 'approve' } | { readonly kind: 'reject'; readonly reason: string };

export type ReviewError = 'not-pending' | 'missing-reason';

function decided(version: SongVersion, decision: ReviewDecision): SongVersion {
  return decision.kind === 'approve'
    ? { ...version, status: 'published' }
    : { ...version, status: 'rejected', rejectionReason: decision.reason.trim() };
}

/** Aprovada a versão, os links que ela propôs substituem os da música, serviço a serviço (BR19). */
function approvedLinks(current: SongLinks, proposed: SongLinks | undefined): SongLinks {
  return {
    youtube: proposed?.youtube ?? current.youtube,
    spotify: proposed?.spotify ?? current.spotify,
  };
}

/** Aprovada a versão, as marcas que ela propôs substituem as da música (BR21). */
function approvedTags(current: SongTags, proposed: SongTagging | undefined): SongTags {
  if (!proposed) return current;
  const { genres = current.genres, ...marks } = proposed;
  return { ...marks, genres, celebrations: current.celebrations };
}

function songAfterReview(
  song: CatalogSong,
  version: SongVersion,
  decision: ReviewDecision,
): CatalogSong {
  if (song.status === 'pending') {
    return { ...song, status: decision.kind === 'approve' ? 'published' : 'rejected' };
  }
  if (decision.kind === 'reject') return song;
  return {
    ...song,
    links: approvedLinks(song.links, version.proposedLinks),
    tags: approvedTags(song.tags, version.proposedTags),
  };
}

/** Aprova ou recusa uma versão pendente; numa música nova, a decisão vale para a música. */
export function reviewVersion(
  { song, versions }: CatalogEntry,
  versionId: string,
  decision: ReviewDecision,
): Result<CatalogEntry, ReviewError> {
  const version = versions.find((candidate) => candidate.id === versionId);
  if (song.status === 'removed' || version?.status !== 'pending') return fail('not-pending');
  if (decision.kind === 'reject' && !decision.reason.trim()) return fail('missing-reason');

  return ok({
    song: songAfterReview(song, version, decision),
    versions: versions.map((other) => (other === version ? decided(other, decision) : other)),
  });
}

/** Retirada do catálogo: some das buscas e impede novos downloads (RF09, BR12). */
export function takeDownSong({
  song,
  versions,
}: CatalogEntry): Result<CatalogEntry, 'not-published'> {
  if (song.status !== 'published') return fail('not-published');
  return ok({ song: { ...song, status: 'removed' }, versions });
}
