'use client';

import type { EventType } from '@missa/domain';
import { useEffect, useRef } from 'react';
import type { SetlistEditorController } from '../setlists/use-setlist-editor';

/**
 * Aplica uma única vez o repertório do link com que o evento foi criado (BR40), assim que o
 * repertório estiver vazio e editável. Uma recusa (outro tipo, link que não abre) fica em
 * `editor.failure`.
 */
export function useApplySharedSetlist(
  editor: SetlistEditorController,
  eventType: EventType,
  code: string | undefined,
): void {
  const attempted = useRef(false);
  const { canReuse, reuseFromShared } = editor;

  useEffect(() => {
    if (!code || !canReuse || attempted.current) return;
    attempted.current = true;
    void reuseFromShared(code, eventType);
  }, [code, canReuse, eventType, reuseFromShared]);
}
