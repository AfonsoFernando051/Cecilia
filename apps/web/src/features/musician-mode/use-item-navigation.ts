'use client';

import { useEffect, useState } from 'react';

const FORM_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);
const NEXT_KEYS = new Set(['ArrowRight', 'PageDown']);
const PREVIOUS_KEYS = new Set(['ArrowLeft', 'PageUp']);

/** Posição atual no repertório, com atalhos de teclado (setas e PageUp/PageDown). */
export function useItemNavigation(total: number, initialItem: number) {
  const [requested, setRequested] = useState(initialItem - 1);
  const index = Math.min(Math.max(0, requested), Math.max(0, total - 1));

  useEffect(() => {
    const move = (step: number) =>
      setRequested((current) => Math.min(Math.max(0, current + step), Math.max(0, total - 1)));
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && FORM_TAGS.has(target.tagName)) return;
      if (NEXT_KEYS.has(event.key)) move(1);
      else if (PREVIOUS_KEYS.has(event.key)) move(-1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [total]);

  return {
    index,
    isFirst: index === 0,
    isLast: index >= total - 1,
    next: () => setRequested(index + 1),
    previous: () => setRequested(index - 1),
  };
}
