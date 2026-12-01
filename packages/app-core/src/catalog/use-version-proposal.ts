'use client';

import type { SongDetail } from '@missa/api-client';
import { useSong } from './use-song';

export type VersionProposalAccess =
  | { readonly state: 'loading' }
  | { readonly state: 'error'; readonly error: unknown; retry(): void }
  /** Já existe uma proposta aguardando moderação. */
  | { readonly state: 'in-moderation'; readonly detail: SongDetail }
  | { readonly state: 'not-allowed'; readonly detail: SongDetail }
  | { readonly state: 'ready'; readonly detail: SongDetail };

/** Se a pessoa pode propor uma nova versão agora; a decisão vem do servidor. */
export function useVersionProposal(songId: string): VersionProposalAccess {
  // Sem prazo de validade: uma proposta recém-enviada fecha a tela na mesma hora.
  const song = useSong(songId, { staleTime: 0 });
  const detail = song.data;
  if (!detail) {
    return song.isError
      ? { state: 'error', error: song.error, retry: () => void song.refetch() }
      : { state: 'loading' };
  }
  if (detail.canPropose) return { state: 'ready', detail };
  return { state: detail.proposed ? 'in-moderation' : 'not-allowed', detail };
}
