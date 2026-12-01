'use client';

import type { MockControls, MockSettings } from '@missa/api-client/mock';
import { createContext, use, useSyncExternalStore, type ReactNode } from 'react';

const MockControlsContext = createContext<MockControls | null>(null);

/** Controles do servidor simulado, usados apenas pelas ferramentas do protótipo. */
export function MockControlsProvider({
  controls,
  children,
}: {
  controls: MockControls;
  children: ReactNode;
}) {
  return <MockControlsContext value={controls}>{children}</MockControlsContext>;
}

export function useMockControls(): MockControls {
  const controls = use(MockControlsContext);
  if (!controls) throw new Error('MockControlsProvider ausente');
  return controls;
}

export function useMockSettings(): MockSettings {
  const controls = useMockControls();
  return useSyncExternalStore(controls.subscribe, controls.get, controls.get);
}
