import type { CatalogSong, SongVersion } from '../catalog/types';
import { isSongAuthor } from '../catalog/versions';
import { fail, ok, type Result } from '../shared/result';
import { checkRights, type RightsError, type RightsGrant } from './rights';

export interface CatalogEntry {
  readonly song: CatalogSong;
  readonly versions: readonly SongVersion[];
}

export type ReviewDecision =
  /** A autorização registrada ao aprovar (BR05, DEM-004); a evidência não é pública. */
  | { readonly kind: 'approve'; readonly rights: RightsGrant }
  | { readonly kind: 'reject'; readonly reason: string };

export type ReviewError = 'not-pending' | 'own-submission' | 'missing-reason' | RightsError;

export interface Review {
  readonly reviewerId: string;
  /** AAAA-MM-DD, em UTC: a data a que a validade da autorização se refere. */
  readonly today: string;
}

function decided(version: SongVersion, decision: ReviewDecision): SongVersion {
  return decision.kind === 'approve'
    ? { ...version, status: 'published' }
    : { ...version, status: 'rejected', rejectionReason: decision.reason.trim() };
}

/** Aprova ou recusa uma versão pendente; numa música nova, a decisão vale para a música. */
export function reviewVersion(
  { song, versions }: CatalogEntry,
  versionId: string,
  decision: ReviewDecision,
  { reviewerId, today }: Review,
): Result<CatalogEntry, ReviewError> {
  const version = versions.find((candidate) => candidate.id === versionId);
  if (song.status === 'removed' || version?.status !== 'pending') return fail('not-pending');
  if (decision.kind === 'approve') {
    // Quem enviou não aprova o próprio envio, só pode recusá-lo (BR22).
    if (isSongAuthor(song, { userId: reviewerId, isModerator: true })) {
      return fail('own-submission');
    }
    const problem = checkRights(decision.rights, today);
    if (problem) return fail(problem);
  }
  if (decision.kind === 'reject' && !decision.reason.trim()) return fail('missing-reason');

  const outcome = decision.kind === 'approve' ? 'published' : 'rejected';
  return ok({
    song: song.status === 'pending' ? { ...song, status: outcome } : song,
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
