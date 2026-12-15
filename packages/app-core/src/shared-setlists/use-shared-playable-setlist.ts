'use client';

import type { SharedSetlistDto } from '@missa/api-client';
import type { PlayableRevision, PlayableSetlist } from '../musician/use-playable-setlist';
import { isNotOpening, useSharedSetlist } from './use-shared-setlist';

/**
 * O repertório compartilhado no modo músico, lido do servidor a cada abertura: não há cópia
 * no aparelho (BR40). `not-published` quer dizer que o link não abre mais.
 */
export function useSharedPlayableSetlist(code: string): PlayableSetlist {
  const query = useSharedSetlist(code);
  if (query.data) {
    return {
      status: 'ready',
      revision: playableOf(query.data),
      source: 'online',
      updateAvailable: false,
      copyExpired: false,
    };
  }
  if (query.isPending) return { status: 'loading' };
  if (isNotOpening(query.error)) return { status: 'not-published' };
  return { status: 'error', error: query.error, retry: () => void query.refetch() };
}

function playableOf(shared: SharedSetlistDto): PlayableRevision {
  return {
    manifest: {
      eventTitle: shared.event.title,
      revision: shared.revision,
      items: shared.items,
    },
    payloads: shared.payloads,
  };
}
