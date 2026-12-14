'use client';

import { eventAcceptsPlaylist, type EventType } from '@missa/domain';
import { useEffect, useRef } from 'react';
import type { SetlistEditorController } from './use-setlist-editor';

/**
 * Aplica uma única vez a playlist com que o evento foi criado (BR32): copia as músicas para o
 * rascunho local assim que o repertório estiver vazio e editável. Missa e retiro não aceitam
 * playlist; nesse caso `refused` avisa e nada é copiado.
 */
export function useApplyPlaylist(
  editor: SetlistEditorController,
  eventType: EventType,
  playlistId: string | undefined,
): { readonly refused: boolean } {
  const attempted = useRef(false);
  const accepts = eventAcceptsPlaylist(eventType);
  const { canReuse, reuseFromPlaylist } = editor;

  useEffect(() => {
    if (!playlistId || !accepts || !canReuse || attempted.current) return;
    attempted.current = true;
    void reuseFromPlaylist(playlistId);
  }, [playlistId, accepts, canReuse, reuseFromPlaylist]);

  return { refused: playlistId !== undefined && !accepts };
}
