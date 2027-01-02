'use client';

import {
  useAutoScroll,
  usePreferences,
  type AutoScrollController,
  type AutoScrollTarget,
} from '@missa/app-core';
import { useCallback, useEffect, useRef, type RefObject } from 'react';

export const atPageEnd = () =>
  window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1;

/** No modo músico da web a página inteira rola; os controles ficam presos embaixo. */
const page: AutoScrollTarget = {
  scrollBy: (pixels) => window.scrollBy(0, pixels),
  atEnd: atPageEnd,
};

/** Altura do cabeçalho preso no alto e um respiro: onde a primeira linha da cifra fica. */
const SHEET_TOP = 72;

/** Leva o começo da cifra ao alto da tela, sem voltar quem já está no meio dela. */
function skipToSheet(sheet: Element | null) {
  const above = sheet ? sheet.getBoundingClientRect().top - SHEET_TOP : 0;
  if (above > 0) window.scrollBy(0, above);
}

/** Teclas com que a pessoa rola a página por conta própria. */
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ']);

/**
 * Rolagem automática da página (BR38). A pessoa que rola com a roda, o dedo ou o teclado
 * retoma a leitura: a rolagem para. Com o dedo na tela a rolagem espera, e um toque (no modo
 * foco, por exemplo) a deixa seguir. Teclas sobre um controle acionam o controle. Ligada antes
 * da cifra, começa nela; outra música abre no topo.
 */
export function usePageAutoScroll(
  resetKey: string,
  sheet: RefObject<Element | null>,
): AutoScrollController {
  const { autoScrollSpeed, fontSize } = usePreferences();
  const scroll = useAutoScroll({ target: page, level: autoScrollSpeed, fontSize, resetKey });
  const { active, stop, hold, release, toggle: toggleScroll } = scroll;

  const song = useRef(resetKey);
  useEffect(() => {
    if (song.current === resetKey) return;
    song.current = resetKey;
    if (window.scrollY > 0) window.scrollBy(0, -window.scrollY);
  }, [resetKey]);

  const toggle = useCallback(() => {
    if (!active) skipToSheet(sheet.current);
    toggleScroll();
  }, [active, sheet, toggleScroll]);

  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (!SCROLL_KEYS.has(event.key)) return;
      const on = event.target instanceof Element ? event.target : null;
      if (on?.closest('button, input, select, textarea, a')) return;
      stop();
    };
    // Onde o dedo pousou; a distância até onde ele sai decide entre toque e arrasto.
    let startY: number | null = null;
    let farthest = 0;
    const onTouchStart = (event: TouchEvent) => {
      startY = event.touches[0]?.clientY ?? null;
      farthest = 0;
      hold();
    };
    const onTouchMove = (event: TouchEvent) => {
      const y = event.touches[0]?.clientY;
      if (startY !== null && y !== undefined) farthest = Math.max(farthest, Math.abs(y - startY));
    };
    const onTouchEnd = () => {
      if (startY === null) return;
      startY = null;
      release(farthest);
    };
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('keydown', onKey);
    };
  }, [active, stop, hold, release]);

  return { ...scroll, toggle };
}
