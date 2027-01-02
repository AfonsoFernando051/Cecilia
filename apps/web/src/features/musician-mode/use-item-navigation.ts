'use client';

import { useSetlistNavigation } from '@missa/app-core';
import { useEffect } from 'react';
import { atPageEnd } from './use-page-auto-scroll';

const FORM_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);
/** O que o cabeçalho e a barra de baixo cobrem, mais um respiro que repete a última linha lida. */
const COVERED = 146;

/** Uma tela de leitura, e ao menos meia tela numa janela muito baixa. */
const readingStep = () => Math.max(window.innerHeight - COVERED, window.innerHeight / 2);

/**
 * A navegação do repertório com atalhos de teclado e pedal. As setas trocam de música. PageDown
 * e PageUp, que muitos pedais enviam, primeiro leem a cifra até o fim ou o começo (BR82).
 */
export function useItemNavigation(...args: Parameters<typeof useSetlistNavigation>) {
  const navigation = useSetlistNavigation(...args);
  const { move } = navigation;

  useEffect(() => {
    const actions: Readonly<Record<string, () => void>> = {
      ArrowRight: () => move(1),
      ArrowLeft: () => move(-1),
      PageDown: () => (atPageEnd() ? move(1) : window.scrollBy(0, readingStep())),
      PageUp: () => (window.scrollY <= 0 ? move(-1) : window.scrollBy(0, -readingStep())),
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && FORM_TAGS.has(target.tagName)) return;
      const action = actions[event.key];
      if (!action) return;
      // A rolagem própria do navegador viria depois, já na música seguinte.
      event.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [move]);

  return navigation;
}
