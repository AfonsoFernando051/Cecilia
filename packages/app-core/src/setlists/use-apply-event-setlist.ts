'use client';

import type { EventType } from '@missa/domain';
import { useEffect, useRef } from 'react';
import type { SetlistEditorController } from './use-setlist-editor';

/**
 * Aplica uma única vez o repertório do evento de que este é a cópia (BR61), ou do ensaio que o
 * preparou (BR77), assim que o repertório estiver vazio e editável. Um original sem músicas deixa a cópia vazia, sem erro; outra falha
 * fica em `editor.failure`.
 */
export function useApplyEventSetlist(
  editor: SetlistEditorController,
  eventType: EventType,
  sourceEventId: string | undefined,
): void {
  const attempted = useRef(false);
  const { canReuse, reuseFrom } = editor;

  useEffect(() => {
    if (!sourceEventId || !canReuse || attempted.current) return;
    attempted.current = true;
    void reuseFrom(sourceEventId, eventType, { allowEmpty: true });
  }, [sourceEventId, eventType, canReuse, reuseFrom]);
}
