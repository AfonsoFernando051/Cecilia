'use client';

import { useSyncExternalStore } from 'react';
import {
  DEFAULT_WARMUP_SETTINGS,
  readWarmupSettings,
  subscribeWarmupSettings,
  writeWarmupSettings,
} from '../../providers/warmup-storage';

/** Preferências do aquecimento neste navegador; no servidor, as padrão. */
export function useWarmupSettings() {
  const settings = useSyncExternalStore(
    subscribeWarmupSettings,
    readWarmupSettings,
    () => DEFAULT_WARMUP_SETTINGS,
  );
  return { ...settings, change: writeWarmupSettings };
}
