'use client';

import { useItemIndex } from '@missa/app-core';
import { useEffect } from 'react';

const FORM_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);
const NEXT_KEYS = new Set(['ArrowRight', 'PageDown']);
const PREVIOUS_KEYS = new Set(['ArrowLeft', 'PageUp']);

/** Posição no repertório com atalhos de teclado (setas e PageUp/PageDown). */
export function useItemNavigation(total: number, initialItem: number) {
  const navigation = useItemIndex(total, initialItem);
  const { move } = navigation;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && FORM_TAGS.has(target.tagName)) return;
      if (NEXT_KEYS.has(event.key)) move(1);
      else if (PREVIOUS_KEYS.has(event.key)) move(-1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [move]);

  return navigation;
}
