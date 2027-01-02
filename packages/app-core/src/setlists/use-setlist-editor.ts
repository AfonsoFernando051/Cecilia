'use client';

import { ApiError, queryKeys, type SetlistState } from '@missa/api-client';
import {
  canCopySharedSetlist,
  draftMoments,
  hasUnpublishedChanges,
  playlistToSetlistItems,
  setlistCopyFor,
  setlistDraftReducer,
  tidyMoments,
  type MomentTemplate,
  type SetlistDraft,
  type SetlistDraftAction,
  type EventType,
} from '@missa/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from '../platform/services';
import { useCreateItemKey } from './use-create-item-key';

interface LocalEdit {
  readonly draft: SetlistDraft;
  readonly baseVersion: number;
}

export type EditorNotice = 'saved' | 'published' | 'reused' | 'template-applied' | null;

/**
 * Rascunho local sobre o estado do servidor. O reducer do domínio aplica as edições;
 * salvar usa a versão do rascunho para concorrência otimista.
 */
export function useSetlistEditor(eventId: string) {
  const api = useApi();
  const createItemKey = useCreateItemKey();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.setlist(eventId),
    queryFn: () => api.setlists.get(eventId),
  });
  const [local, setLocal] = useState<LocalEdit | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [notice, setNotice] = useState<EditorNotice>(null);
  const [pending, setPending] = useState(false);

  const server = query.data;
  const draft = local?.draft ?? server?.draft ?? { items: [] };
  // Um rascunho só com momentos já é uma estrutura montada: a cópia a apagaria (BR75).
  const canReuse =
    !!server?.canEdit && !server.published && !local && draftMoments(draft).length === 0;
  const publicationOutdated = server ? hasUnpublishedChanges(draft, server.published) : false;

  const store = (state: SetlistState) =>
    queryClient.setQueryData(queryKeys.setlist(eventId), state);

  const edit = (action: SetlistDraftAction) => {
    if (!server) return;
    // Atualização funcional: callbacks assíncronos (escolha de música) não podem
    // sobrescrever edições feitas depois que foram criados.
    setLocal((current) => ({
      draft: setlistDraftReducer(current?.draft ?? server.draft, action),
      baseVersion: current?.baseVersion ?? server.draftVersion,
    }));
  };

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
    const saved = await api.setlists.saveDraft(eventId, local.draft, local.baseVersion);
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
    canReuse,
    /**
     * Copia o repertório de outro evento para este, de `eventType`: do mesmo tipo (RF29) ou do
     * ensaio que o prepara (BR77). `allowEmpty`: um original sem músicas não é erro, só não há o que
     * copiar.
     */
    reuseFrom: (
      sourceId: string,
      eventType: EventType,
      { allowEmpty = false }: { allowEmpty?: boolean } = {},
    ) =>
      run(async () => {
        if (!server || !canReuse || pending || sourceId === eventId) return null;
        const source = await api.setlists.get(sourceId);
        const { items, moments, momentsType } = setlistCopyFor(eventType, source);
        if (items.length === 0 && !moments?.length) {
          if (allowEmpty) return null;
          throw new ApiError('validation', 'empty-source-setlist');
        }

        const copy = items.map((item) => ({ ...item, itemKey: createItemKey() }));
        setLocal(
          (current) =>
            current ?? {
              draft: tidyMoments({ items: copy, moments, momentsType }),
              baseVersion: server.draftVersion,
            },
        );
        return 'reused';
      }),
    /** Copia a playlist para o rascunho local de um repertório vazio (BR34). */
    reuseFromPlaylist: (playlistId: string) =>
      run(async () => {
        if (!server || !canReuse || pending) return null;
        const playlist = await api.playlists.get(playlistId);
        if (playlist.songs.length === 0) throw new ApiError('validation', 'empty-source-setlist');
        const items = playlistToSetlistItems(playlist.songs, createItemKey);
        setLocal((current) => current ?? { draft: { items }, baseVersion: server.draftVersion });
        return 'reused';
      }),
    /**
     * Copia o repertório que um link abre para o rascunho local de um repertório vazio do mesmo
     * tipo de evento, nos tons e momentos de lá (BR40, como RF29).
     */
    reuseFromShared: (code: string, eventType: EventType) =>
      run(async () => {
        if (!server || !canReuse || pending) return null;
        const shared = await api.sharing.open(code);
        if (!canCopySharedSetlist(shared.event.type, eventType)) {
          throw new ApiError('validation', 'shared-type-mismatch');
        }
        if (shared.items.length === 0) throw new ApiError('validation', 'empty-source-setlist');
        const items = shared.items.map((item) => ({
          itemKey: createItemKey(),
          songId: item.songId,
          songVersionId: item.songVersionId,
          moment: item.moment,
          momentName: item.momentName,
          eventKey: item.eventKey,
          ...(item.capo ? { capo: item.capo } : {}),
        }));
        const draft = tidyMoments({ items, momentsType: shared.momentsType });
        setLocal((current) => current ?? { draft, baseVersion: server.draftVersion });
        return 'reused';
      }),
    failure,
    notice,
    pending,
    dispatch(action: SetlistDraftAction) {
      setNotice(null);
      edit(action);
    },
    /** Copia os momentos de um template para um repertório que ainda não tem nenhum (BR74). */
    applyTemplate(
      { type, moments }: Pick<MomentTemplate, 'type' | 'moments'>,
      eventType: EventType,
    ) {
      // Só o ensaio guarda o tipo dos momentos: nos outros, é o do evento (BR76).
      const momentsType = eventType === 'rehearsal' ? type : null;
      edit({ type: 'apply-moments', momentsType, moments });
      setNotice('template-applied');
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

/** O que basta para mexer nos momentos: o editor do repertório ou o de um template. */
export interface MomentsEditor {
  readonly draft: SetlistDraft;
  dispatch(action: SetlistDraftAction): void;
}

export type SetlistEditorController = ReturnType<typeof useSetlistEditor>;
