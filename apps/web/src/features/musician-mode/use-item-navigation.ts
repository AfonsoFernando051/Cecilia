'use client';

import { useSetlistNavigation } from '@missa/app-core';
import { useEffect } from 'react';

const FORM_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);
const NEXT_KEYS = new Set(['ArrowRight', 'PageDown']);
const PREVIOUS_KEYS = new Set(['ArrowLeft', 'PageUp']);

/** A navegação do repertório com atalhos de teclado e pedal (setas e PageUp/PageDown). */
export function useItemNavigation(...args: Parameters<typeof useSetlistNavigation>) {
  const navigation = useSetlistNavigation(...args);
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
