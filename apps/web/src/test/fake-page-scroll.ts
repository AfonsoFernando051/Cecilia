import type { FrameScheduler } from '@missa/app-core';
import { act } from '@testing-library/react';
import { vi } from 'vitest';

/** Quadros da tela que o teste avança à mão. */
export function fakeFrames() {
  let queue: { id: number; callback: (time: number) => void }[] = [];
  let sequence = 0;
  let now = 0;
  const frames: FrameScheduler = {
    request(callback) {
      sequence += 1;
      queue.push({ id: sequence, callback });
      return sequence;
    },
    cancel(handle) {
      queue = queue.filter((frame) => frame.id !== handle);
    },
  };
  /** Avança `count` quadros de um sexagésimo de segundo. */
  const advance = (count: number) => {
    for (let i = 0; i < count; i += 1) {
      now += 1000 / 60;
      const due = queue;
      queue = [];
      act(() => due.forEach((frame) => frame.callback(now)));
    }
  };
  return { frames, advance };
}

/**
 * Página com `height` pixels, que o jsdom não mede: ela só rola pelo que o app pede com
 * `window.scrollBy`. `restore` devolve as medidas do jsdom.
 */
export function fakePage(height = 5000) {
  let top = 0;
  const root = document.documentElement;
  Object.defineProperty(root, 'scrollHeight', { configurable: true, get: () => height });
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => top });
  vi.spyOn(window, 'scrollBy').mockImplementation(((_left: number, down: number) => {
    top += down;
  }) as unknown as typeof window.scrollBy);
  return {
    scrolled: () => top,
    restore() {
      Reflect.deleteProperty(root, 'scrollHeight');
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 0, writable: true });
    },
  };
}
