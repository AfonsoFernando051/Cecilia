import type { FrameScheduler } from '@missa/app-core';

/** Quadros do React Native, para a rolagem automática do modo músico (BR38). */
export const nativeFrames: FrameScheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};
