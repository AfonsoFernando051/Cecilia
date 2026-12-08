'use client';

import { queryKeys } from '@missa/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi, useMessages } from '../platform/services';

/** Denúncia de uma música publicada (RF09). */
export function useSongReport(songId: string) {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  const send = async (reason: string): Promise<boolean> => {
    setError(reason.trim() ? null : t.moderation.missingReason);
    if (!reason.trim()) return false;
    setPending(true);
    setFailure(null);
    try {
      await api.songs.report(songId, reason);
      await queryClient.invalidateQueries({ queryKey: queryKeys.song(songId) });
      return true;
    } catch (caught) {
      setFailure(caught);
      return false;
    } finally {
      setPending(false);
    }
  };

  return { error, failure, pending, send };
}
