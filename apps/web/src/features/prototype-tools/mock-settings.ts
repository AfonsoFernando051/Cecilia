'use client';

import type { MockSettings } from '@missa/api-client/mock';
import { useSyncExternalStore } from 'react';
import { useMockControls } from '../../providers/data-provider';

/** Configurações do servidor simulado, reativas. */
export function useMockSettings(): MockSettings {
  const controls = useMockControls();
  return useSyncExternalStore(controls.subscribe, controls.get, controls.get);
}
