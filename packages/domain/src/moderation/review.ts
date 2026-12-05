import type { CatalogSong, SongVersion } from '../catalog/types';
import { fail, ok, type Result } from '../shared/result';

export interface CatalogEntry {
  readonly song: CatalogSong;
  readonly versions: readonly SongVersion[];
}

export type ReviewDecision =
  /**
   * `evidence` aponta a autorização registrada, não exposta ao público; `coversUse` confirma
   * que ela vale para exibição, distribuição e uso offline (BR05).
   */
  | { readonly kind: 'approve'; readonly evidence: string; readonly coversUse: boolean }
  | { readonly kind: 'reject'; readonly reason: string };

export type ReviewError =
  'not-pending' | 'missing-evidence' | 'missing-coverage' | 'missing-reason';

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
): Result<CatalogEntry, ReviewError> {
  const version = versions.find((candidate) => candidate.id === versionId);
  if (song.status === 'removed' || version?.status !== 'pending') return fail('not-pending');
  if (decision.kind === 'approve' && !decision.evidence.trim()) return fail('missing-evidence');
  if (decision.kind === 'approve' && !decision.coversUse) return fail('missing-coverage');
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
