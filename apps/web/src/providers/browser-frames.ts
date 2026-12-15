import type { FrameScheduler } from '@missa/app-core';

/** Quadros do navegador, para a rolagem automática do modo músico (BR38). */
export const browserFrames: FrameScheduler = {
  request: (callback) => window.requestAnimationFrame(callback),
  cancel: (handle) => window.cancelAnimationFrame(handle),
};
