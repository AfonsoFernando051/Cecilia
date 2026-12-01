'use client';

import { queryKeys, type SetlistState } from '@missa/api-client';
import {
  hasUnpublishedChanges,
  setlistDraftReducer,
  type SetlistDraft,
  type SetlistDraftAction,
} from '@missa/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from '../../providers/data-provider';

export type EditorNotice = 'saved' | 'published' | null;

/**
 * Rascunho local sobre o estado do servidor. O reducer do domínio aplica as edições;
 * salvar usa a versão do rascunho para concorrência otimista.
 */
export function useSetlistEditor(eventId: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.setlist(eventId),
    queryFn: () => api.setlists.get(eventId),
  });
  const [local, setLocal] = useState<SetlistDraft | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [notice, setNotice] = useState<EditorNotice>(null);
  const [pending, setPending] = useState(false);

  const server = query.data;
  const draft = local ?? server?.draft ?? { items: [] };
  const publicationOutdated = server ? hasUnpublishedChanges(draft, server.published) : false;

  const store = (state: SetlistState) =>
    queryClient.setQueryData(queryKeys.setlist(eventId), state);

  const run = async (action: () => Promise<EditorNotice>) => {
    setPending(true);
    setFailure(null);
    setNotice(null);
    try {
      setNotice(await action());
    } catch (caught) {
      setFailure(caught);
    } finally {
      setPending(false);
    }
  };

  const persist = async (): Promise<SetlistState> => {
    if (!server) throw new Error('repertório ainda não carregado');
    if (local === null) return server;
    const saved = await api.setlists.saveDraft(eventId, local, server.draftVersion);
    store(saved);
    setLocal(null);
    return saved;
  };

  return {
    query,
    server,
    draft,
    isDirty: local !== null,
    publicationOutdated,
    failure,
    notice,
    pending,
    dispatch(action: SetlistDraftAction) {
      setNotice(null);
      // Atualização funcional: callbacks assíncronos (escolha de música) não podem
      // sobrescrever edições feitas depois que foram criados.
      setLocal((current) => setlistDraftReducer(current ?? server?.draft ?? { items: [] }, action));
    },
    save: () =>
      run(async () => {
        await persist();
        return 'saved';
      }),
    publish: (idempotencyKey: string) =>
      run(async () => {
        await persist();
        store(await api.setlists.publish(eventId, idempotencyKey));
        return 'published';
      }),
    discard: () =>
      run(async () => {
        setLocal(null);
        await query.refetch();
        return null;
      }),
  };
}

export type SetlistEditorController = ReturnType<typeof useSetlistEditor>;
