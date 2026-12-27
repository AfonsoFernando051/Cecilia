'use client';

import { queryKeys } from '@missa/api-client';
import type { VersionOf } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { lacksMainSong, versionChoiceOf, type VersionDraft } from '../catalog/version-draft';
import { useApi, useMessages } from '../platform/services';

/** Principal ou versão de outra música, corrigido pela moderação (BR58). */
export function useVersionOfEditor(songId: string, current: VersionOf | undefined) {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<VersionDraft | null>(current ?? null);
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  const change = (next: VersionDraft | null) => {
    setSaved(false);
    setError(null);
    setDraft(next);
  };

  const save = async () => {
    setSaved(false);
    setFailure(null);
    if (lacksMainSong(draft)) {
      setError(t.versions.choice.missing);
      return;
    }
    setPending(true);
    try {
      await api.moderation.setVersionOf(songId, versionChoiceOf(draft));
      // A troca pode mudar a principal do grupo inteiro: todas as músicas abertas são relidas.
      await Promise.all(
        [['song'], ['songs'], queryKeys.moderation].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      setSaved(true);
    } catch (caught) {
      setFailure(caught);
    } finally {
      setPending(false);
    }
  };

  return { draft, error, failure, pending, saved, change, save };
}
